/**
 * Topic title: put what the session is about in the terminal title.
 *
 * Pi's own title is the folder (plus a session name when one is set), which
 * says nothing about the work. This extension runs a small model over the last
 * few messages after a run settles and stores a short topic as the session
 * name. The terminal title is then `{topic} · {folder}`; the session name also
 * shows in the session selector.
 *
 * It also owns the title outright, so pi-ghostty is not needed for the folder
 * or model segment and there is no spinner.
 *
 * The refresh is fire-and-forget and runs when a turn starts, so a topic shift
 * shows up as soon as the message is sent, not when the answer finishes. A
 * settle pass retries when the prompt-time run was skipped or failed. Resuming
 * a session with history refreshes the label from the tail of that history. A name
 * that does not match the last title this extension set was written by the
 * user, so /name wins and auto-naming stops. /topic forces a new topic.
 *
 * Set PI_TOPIC_TITLE_MODEL=provider/model to change the model.
 */

import path from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AssistantMessage, UserMessage } from "@earendil-works/pi-ai";

const DEFAULT_MODEL = { provider: "fireworks", id: "accounts/fireworks/models/minimax-m3p1-flash" };

const ENTRY_TYPE = "topic-title";
const MIN_INTERVAL_MS = 10_000;
// Pi writes its own `π - name - folder` title after binding extensions, later
// than a setTimeout(0) can land, so re-assert once the startup settles.
const STARTUP_TITLE_DELAY_MS = 1_000;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_MESSAGES = 10;
const MAX_USER_MESSAGES = 3;
const MAX_CONTEXT_CHARS = 5_000;
const MAX_USER_CHARS = 700;
const MAX_ASSISTANT_CHARS = 400;
const MAX_TITLE_CHARS = 40;

export const SYSTEM_PROMPT = [
  "You label a coding session for a terminal tab.",
  "Reply with one line of 2 to 5 lowercase words, at most 32 characters.",
  "Name the work, not the tools, the model, or the folder.",
  "Use a concrete subject such as a file, feature, bug, or component when the transcript has one.",
  "If the previous label describes the same work, reply with exactly that label.",
  "No quotes, no prefix, no trailing punctuation.",
].join(" ");

function modelFromEnv(): { provider: string; id: string } | undefined {
  const spec = process.env.PI_TOPIC_TITLE_MODEL?.trim();
  if (!spec) return undefined;
  const slash = spec.indexOf("/");
  if (slash <= 0 || slash === spec.length - 1) return undefined;
  return { provider: spec.slice(0, slash), id: spec.slice(slash + 1) };
}

function squash(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function userText(message: UserMessage): string {
  if (typeof message.content === "string") return message.content;
  return message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ");
}

function assistantText(message: AssistantMessage): string {
  const text = message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ");
  const tools = message.content.flatMap((part) => (part.type === "toolCall" ? [part.name] : []));
  const suffix = tools.length > 0 ? ` [tools: ${[...new Set(tools)].join(", ")}]` : "";
  return `${text}${suffix}`;
}

export function cleanTitle(raw: string): string | undefined {
  const line = raw
    .split("\n")
    .map((value) => value.trim())
    .find((value) => value.length > 0);
  if (!line) return undefined;

  let title = line
    .replace(/^(?:title|topic|label)\s*[:=-]\s*/i, "")
    .replace(/^["'`*_]+/, "")
    .replace(/["'`*_]+$/, "")
    .replace(/[.;:,!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!title) return undefined;

  if (title.length > MAX_TITLE_CHARS) {
    const cut = title.slice(0, MAX_TITLE_CHARS);
    const space = cut.lastIndexOf(" ");
    title = (space > 12 ? cut.slice(0, space) : cut).trim();
  }

  return title.toLowerCase() || undefined;
}

export function transcriptFromEntries(
  entries: readonly { type: string; message?: unknown }[],
  pendingUser?: UserMessage,
): string {
  const lines: string[] = [];
  // An agentic tail can be all assistant tool turns, so keep walking until the
  // nearest user messages are found instead of stopping after N messages.
  let users = 0;
  const floor = Math.max(0, entries.length - 400);

  for (let i = entries.length - 1; i >= floor && users < MAX_USER_MESSAGES; i--) {
    const entry = entries[i];
    if (!entry || entry.type !== "message" || !entry.message) continue;

    const message = entry.message as UserMessage | AssistantMessage;
    if (message.role === "user") {
      const text = squash(userText(message)).slice(0, MAX_USER_CHARS);
      if (text) {
        lines.push(`USER: ${text}`);
        users++;
      }
    } else if (message.role === "assistant" && lines.length < MAX_MESSAGES) {
      const text = squash(assistantText(message)).slice(0, MAX_ASSISTANT_CHARS);
      if (text) lines.push(`ASSISTANT: ${text}`);
    }
  }

  lines.reverse();
  while (lines.length > 1 && lines.join("\n").length > MAX_CONTEXT_CHARS) lines.shift();

  let transcript = lines.join("\n");
  if (pendingUser) {
    // The message that started this turn may not be in the branch yet.
    const text = squash(userText(pendingUser)).slice(0, MAX_USER_CHARS);
    const line = text ? `USER: ${text}` : "";
    if (line && !transcript.endsWith(line))
      transcript = transcript ? `${transcript}\n${line}` : line;
  }
  return transcript;
}

export function buildPrompt(
  folder: string,
  previous: string | undefined,
  transcript: string,
): string {
  return [`cwd: ${folder}`, `previous label: ${previous ?? "(none)"}`, "", transcript].join("\n");
}

/** Text of the newest persisted user message, in the same shape as transcript lines. */
function lastUserText(ctx: ExtensionContext): string | undefined {
  const entries = ctx.sessionManager.getBranch();
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry?.type !== "message" || entry.message.role !== "user") continue;
    const text = squash(userText(entry.message)).slice(0, MAX_USER_CHARS);
    if (text) return text;
  }
  return undefined;
}

/** Last title this extension wrote, from a session entry after a reload. */
function persistedTitle(ctx: ExtensionContext): string | undefined {
  let title: string | undefined;
  for (const entry of ctx.sessionManager.getEntries()) {
    if (entry.type !== "custom" || entry.customType !== ENTRY_TYPE) continue;
    const data = entry.data as { title?: unknown } | undefined;
    if (typeof data?.title === "string") title = data.title;
  }
  return title;
}

function findModel(ctx: ExtensionContext) {
  const spec = modelFromEnv() ?? DEFAULT_MODEL;
  return ctx.modelRegistry.find(spec.provider, spec.id) ?? ctx.model;
}

export default function (pi: ExtensionAPI) {
  let lastTitle: string | undefined;
  let coveredUser: string | undefined;
  let lastRunAt = 0;
  let inFlight = false;
  let userNamed = false;

  function titleFor(ctx: ExtensionContext): string {
    const topic = pi.getSessionName()?.trim();
    const folder = path.basename(ctx.sessionManager.getCwd());
    return topic ? `${topic} · ${folder}` : folder;
  }

  function applyTitle(ctx: ExtensionContext): void {
    if (!ctx.hasUI) return;
    // Always write: pi sets its own title on the same terminal at moments we
    // cannot observe, and a stale local cache would leave its format on screen.
    ctx.ui.setTitle(titleFor(ctx));
  }

  /** Pi writes its own title on these events; land after it, not before. */
  function applyTitleAfterHost(ctx: ExtensionContext): void {
    applyTitle(ctx);
    setTimeout(() => applyTitle(ctx), 0);
  }

  async function generate(
    ctx: ExtensionContext,
    pendingUser?: UserMessage,
  ): Promise<string | undefined> {
    const transcript = transcriptFromEntries(ctx.sessionManager.getBranch(), pendingUser);
    if (!transcript.includes("USER:")) return undefined;

    const model = findModel(ctx);
    if (!model) return undefined;

    const stream = ctx.modelRegistry.streamSimple(
      model,
      {
        systemPrompt: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: buildPrompt(ctx.sessionManager.getCwd(), pi.getSessionName(), transcript),
              },
            ],
            timestamp: Date.now(),
          },
        ],
      },
      {
        maxTokens: 512,
        reasoning: "low",
        temperature: 0,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    const response = await stream.result();
    if (response.stopReason !== "stop") return undefined;

    const text = response.content
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("");
    return cleanTitle(text);
  }

  async function refresh(
    ctx: ExtensionContext,
    force: boolean,
    pendingUser?: UserMessage,
  ): Promise<string | undefined> {
    if (!ctx.hasUI || userNamed || inFlight) return undefined;

    const now = Date.now();
    if (!force && now - lastRunAt < MIN_INTERVAL_MS) return undefined;

    inFlight = true;
    lastRunAt = now;
    try {
      const title = await generate(ctx, pendingUser);
      if (!title) return undefined;
      // The message that started this turn is not in the branch yet.
      coveredUser =
        pendingUser === undefined
          ? lastUserText(ctx)
          : squash(userText(pendingUser)).slice(0, MAX_USER_CHARS);
      if (title === lastTitle) return undefined;

      lastTitle = title;
      pi.setSessionName(title);
      pi.appendEntry(ENTRY_TYPE, { title });
      return title;
    } catch {
      // A failed title is not worth interrupting the session for.
      return undefined;
    } finally {
      inFlight = false;
    }
  }

  pi.on("session_start", async (_event, ctx) => {
    if (!ctx.hasUI) return;
    const generated = persistedTitle(ctx);
    lastTitle = generated;
    coveredUser = lastUserText(ctx);

    const name = pi.getSessionName()?.trim();
    userNamed = Boolean(name && name !== generated);
    applyTitleAfterHost(ctx);
    setTimeout(() => applyTitle(ctx), STARTUP_TITLE_DELAY_MS);

    // A resumed session has no turn to hang the first refresh on, and an older
    // session may have no stored label at all. Name it from the history now.
    if (!userNamed && lastUserText(ctx)) void refresh(ctx, false);
  });

  pi.on("model_select", async (_event, ctx) => {
    applyTitleAfterHost(ctx);
  });

  pi.on("session_info_changed", async (event, ctx) => {
    if (event.name === lastTitle) {
      applyTitleAfterHost(ctx);
      return;
    }
    if (!event.name) {
      // A cleared name is an invitation to name the session again.
      userNamed = false;
    } else {
      // Someone else named the session: leave it alone from here on.
      userNamed = true;
    }
    applyTitleAfterHost(ctx);
  });

  pi.on("message_start", async (event, ctx) => {
    if (event.message.role !== "user") return;
    void refresh(ctx, false, event.message);
  });

  pi.on("agent_settled", async (_event, ctx) => {
    // Retry only when the prompt-time pass did not cover the latest message.
    // Force past the interval: a short turn can settle before the throttle opens.
    if (!lastTitle || lastUserText(ctx) !== coveredUser) await refresh(ctx, true);
    applyTitle(ctx);
  });

  pi.registerCommand("topic", {
    description: "Regenerate the session topic title",
    handler: async (_args, ctx) => {
      // Asking for a topic overrides a manual name for this refresh.
      userNamed = false;
      const title = await refresh(ctx, true);
      applyTitle(ctx);
      if (title) {
        ctx.ui.notify(`Session topic: ${title}`, "info");
        return;
      }
      ctx.ui.notify("No topic generated. Check the conversation and the title model.", "warning");
    },
  });
}
