/**
 * Keep-going mode: the agent works until it explicitly says it is finished.
 *
 * `/keepgoing` turns the mode on, or `keepgoing_start` lets the agent turn it
 * on itself. Every time a run settles without a `keepgoing_done` call, the
 * extension wakes the agent after a short idle delay with the whole lens:
 * everyone of the steering questions at once, for the agent to judge. The tool
 * call is the only exit, and it carries the final summary.
 *
 * The lens is a nudge, not a gate: none of the questions force a turn by
 * itself, and the agent decides whether any of them is worth acting on.
 *
 * Escape aborts the current run and stops the mode.
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Type } from "@mattrobenolt/pi-core/schema";

const ENTRY_TYPE = "keepgoing";
const STATUS_KEY = "keepgoing";
const DEFAULT_WAKE_MS = 5_000;
const MIN_WAKE_MS = 0;
const MAX_QUESTIONS = 12;
const MAX_QUESTION_LENGTH = 300;

/** The standard lens, ordered from "do the work" to "critique the work". */
const DEFAULT_LENS = [
  "What is the next concrete step toward the goal? Do it now instead of planning it.",
  "Did you verify the last thing you claimed? Run the check, read the diff, look at the real output.",
  "Is anything in flight that you delegated or started? Check subagents, background jobs, and long commands, and act on what came back.",
  "Anything you could do to improve the project while you are here? Pick the most valuable one you can actually finish now.",
  "Can this be simpler? What can you delete from what you just did?",
  'What did you defer, skip, or call "later"? Do the smallest deferred thing that matters.',
  "What are the two or three most critical questions for this specific piece of work, and what are the answers?",
  "Would Matt wince at this? Find the thing that is technically fine but wrong.",
];

type DoneDetails = { ended: boolean; turns?: number; summary?: string };
type StartDetails = { started: boolean; goal?: string; turns?: number };

type KeepgoingState = {
  active: boolean;
  goal: string;
  startedAt: number;
  /** Wakes sent since start. Display only, no cap. */
  turns: number;
  /** Idle delay before waking the agent again. */
  wakeMs: number;
  /** Steering questions shown on every wake. */
  questions: string[];
};

const normalizeQuestions = (input: readonly string[] | undefined): string[] => {
  const cleaned = (input ?? [])
    .map((question) => question.trim())
    .filter((question) => question.length > 0)
    .map((question) =>
      question.length > MAX_QUESTION_LENGTH
        ? `${question.slice(0, MAX_QUESTION_LENGTH - 1)}…`
        : question,
    )
    .slice(0, MAX_QUESTIONS);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_LENS];
};

const freshState = (
  goal: string,
  wakeMs: number,
  questions?: readonly string[],
): KeepgoingState => ({
  active: true,
  goal,
  startedAt: Date.now(),
  turns: 0,
  wakeMs,
  questions: normalizeQuestions(questions),
});

const goalLine = (state: KeepgoingState): string =>
  state.goal ? `Goal: ${state.goal}` : "Goal: the task already under way in this session.";

/** Shown whole on every wake: the agent decides which of these, if any, are worth acting on. */
const lensBlock = (state: KeepgoingState): string[] => [
  "Check each of these against the work before you stop:",
  ...state.questions.map((question) => `- ${question}`),
];

const kickoffPrompt = (state: KeepgoingState): string =>
  [
    "keepgoing is ON. Work autonomously until the job is finished.",
    goalLine(state),
    "",
    ...lensBlock(state),
    "",
    "Rules:",
    "- If any of those turns up work, do it. Use your judgment; this is a nudge, not a checklist to satisfy.",
    "- Keep going on your own. Do not stop to ask permission, ask whether to continue, or report progress and wait.",
    "- If you need a decision, make the reasonable call and say what you assumed.",
    "- Ending a turn does not end the mode. You get woken again a few seconds later with the same questions.",
    "- The only way to end keepgoing is keepgoing_done with a summary: call it once the goal is complete and verified and none of the questions turn up anything left worth doing.",
    "- Verify before you claim: run the tests, read the diff, check the output.",
  ].join("\n");

const continuationPrompt = (state: KeepgoingState): string =>
  [
    `keepgoing: still on (wake ${state.turns}). ${goalLine(state)}`,
    "",
    ...lensBlock(state),
    "",
    "If any of them turns up something worth doing, do it now. If the goal is complete and verified and none of them turn up anything left, call keepgoing_done({ summary }). Use your judgment. Do not end the turn with a status report.",
  ].join("\n");

function parseDuration(input: string): number | undefined {
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m)?$/i.exec(input.trim());
  if (!match) return undefined;
  const value = Number(match[1]);
  const unit = (match[2] ?? "s").toLowerCase();
  const ms = unit === "ms" ? value : unit === "m" ? value * 60_000 : value * 1_000;
  return Math.max(MIN_WAKE_MS, Math.round(ms));
}

function restoreState(ctx: ExtensionContext): KeepgoingState | undefined {
  const entries = ctx.sessionManager.getEntries();
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index];
    if (entry.type === "custom" && entry.customType === ENTRY_TYPE) {
      const data = entry.data as Partial<KeepgoingState> | undefined;
      if (!data) return undefined;
      return {
        active: data.active === true,
        goal: typeof data.goal === "string" ? data.goal : "",
        startedAt: typeof data.startedAt === "number" ? data.startedAt : Date.now(),
        turns: typeof data.turns === "number" ? data.turns : 0,
        wakeMs: typeof data.wakeMs === "number" ? data.wakeMs : DEFAULT_WAKE_MS,
        questions: normalizeQuestions(Array.isArray(data.questions) ? data.questions : undefined),
      };
    }
  }
  return undefined;
}

export default function (pi: ExtensionAPI) {
  let state: KeepgoingState | undefined;
  let wakeTimer: ReturnType<typeof setTimeout> | undefined;
  // Latest context, so timer callbacks see the current session rather than a
  // context captured when the wake was armed.
  let latest: ExtensionContext | undefined;

  const status = (ctx: ExtensionContext): void => {
    ctx.ui.setStatus(
      STATUS_KEY,
      state?.active
        ? state.turns === 0
          ? "keepgoing · on"
          : `keepgoing · ${state.turns} wake${state.turns === 1 ? "" : "s"}`
        : undefined,
    );
  };

  const persist = (): void => {
    pi.appendEntry(ENTRY_TYPE, state);
  };

  const inject = (content: string, ctx: ExtensionContext): void => {
    pi.sendMessage(
      { customType: ENTRY_TYPE, content, display: true },
      ctx.isIdle() ? { triggerTurn: true } : { triggerTurn: true, deliverAs: "followUp" },
    );
  };

  const disarm = (): void => {
    if (wakeTimer !== undefined) {
      clearTimeout(wakeTimer);
      wakeTimer = undefined;
    }
  };

  const stop = (reason: string, ctx: ExtensionContext): void => {
    disarm();
    // Keep the record (inactive) so the wake delay and lens survive the next start.
    if (state) state = { ...state, active: false };
    persist();
    status(ctx);
    ctx.ui.notify(`keepgoing stopped: ${reason}`, "info");
  };

  const arm = (ctx: ExtensionContext): void => {
    disarm();
    if (!state?.active) return;
    wakeTimer = setTimeout(() => {
      wakeTimer = undefined;
      const live = latest ?? ctx;
      // A turn started in the meantime: its own settle re-arms the wake.
      if (!state?.active || !live.isIdle() || live.hasPendingMessages()) return;
      state.turns += 1;
      const content = continuationPrompt(state);
      persist();
      status(live);
      try {
        inject(content, live);
      } catch (error) {
        live.ui.notify(`keepgoing: wake failed: ${(error as Error).message}`, "error");
      }
    }, state.wakeMs);
  };

  pi.on("session_start", (_event, ctx) => {
    latest = ctx;
    disarm();
    state = restoreState(ctx);
    status(ctx);
  });

  pi.on("agent_start", (_event, ctx) => {
    latest = ctx;
    disarm();
  });

  pi.on("agent_settled", (event, ctx) => {
    latest = ctx;
    if (!state?.active) return;
    if (event.aborted) {
      stop("run aborted", ctx);
      return;
    }
    arm(ctx);
  });

  pi.on("session_shutdown", () => {
    disarm();
  });

  pi.on("turn_start", (_event, ctx) => {
    latest = ctx;
  });

  pi.registerTool({
    name: "keepgoing_done",
    label: "Keepgoing Done",
    description:
      "End keepgoing mode. Call this when the goal is fully complete and verified and nothing in the lens seems worth doing next. The summary is the final report to the user.",
    parameters: Type.Object({
      summary: Type.String({
        description:
          "What you completed, how you verified it, what the wake questions surfaced, and anything the user still needs to know. Markdown is fine.",
      }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const notActive: DoneDetails = { ended: false };
      if (!state?.active) {
        return {
          content: [{ type: "text" as const, text: "keepgoing is not active. Nothing to end." }],
          details: notActive,
        };
      }
      const turns = state.turns;
      disarm();
      state = { ...state, active: false };
      persist();
      status(ctx);
      ctx.ui.notify("keepgoing finished", "info");
      const done: DoneDetails = { ended: true, turns, summary: params.summary };
      return {
        content: [
          {
            type: "text" as const,
            text: `keepgoing ended after ${turns} wake${turns === 1 ? "" : "s"}.\n\n${params.summary}`,
          },
        ],
        details: done,
      };
    },
  });

  pi.registerTool({
    name: "keepgoing_start",
    label: "Keepgoing Start",
    description:
      "Start a keepgoing loop on yourself. The mode wakes you after every idle moment with a short list of steering questions until you call keepgoing_done. Use it when work needs sustained multi-turn effort, such as driving a long implementation or coordinating subagents to completion.",
    parameters: Type.Object({
      goal: Type.String({
        description: "What you are driving toward. Be specific; it is repeated in every wake.",
      }),
      questions: Type.Optional(
        Type.Array(Type.String(), {
          description:
            "Optional steering questions shown on every wake. They are a nudge toward directions worth checking, not a checklist. Defaults to the standard keep-going lens.",
        }),
      ),
      wake_seconds: Type.Optional(
        Type.Number({
          description: "Idle delay before each wake. Defaults to the current setting (5).",
        }),
      ),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const alreadyOn: StartDetails = { started: false };
      if (state?.active) {
        return {
          content: [
            {
              type: "text" as const,
              text: `keepgoing is already on (${state.turns} wakes in). Use keepgoing_done to end it.`,
            },
          ],
          details: alreadyOn,
        };
      }
      const wakeMs =
        typeof params.wake_seconds === "number"
          ? Math.max(MIN_WAKE_MS, Math.round(params.wake_seconds * 1_000))
          : (state?.wakeMs ?? DEFAULT_WAKE_MS);
      disarm();
      state = freshState(params.goal.trim(), wakeMs, params.questions);
      persist();
      status(ctx);
      ctx.ui.notify("keepgoing started by the agent", "info");
      const started: StartDetails = { started: true, goal: state.goal, turns: 0 };
      return {
        content: [
          {
            type: "text" as const,
            text: [
              "keepgoing is on.",
              goalLine(state),
              `Wakes every ${wakeMs}ms after you go idle, with ${state.questions.length} steering questions each time.`,
              "Keep working. Call keepgoing_done with a summary when the goal is complete and verified and none of the questions seem worth acting on.",
            ].join("\n"),
          },
        ],
        details: started,
      };
    },
  });

  pi.registerCommand("keepgoing", {
    description: "Keep working until keepgoing_done is called",
    handler: async (args, ctx) => {
      latest = ctx;
      const raw = args.trim();
      const [head, ...rest] = raw.split(/\s+/);

      if (head === "stop" || head === "off" || head === "clear") {
        if (!state?.active) {
          ctx.ui.notify("keepgoing is not active.", "info");
          return;
        }
        stop("requested", ctx);
        return;
      }

      if (head === "status") {
        if (!state?.active) {
          ctx.ui.notify("keepgoing is not active. Run /keepgoing to start.", "info");
          return;
        }
        ctx.ui.notify(
          [
            `keepgoing · ${state.turns} wake${state.turns === 1 ? "" : "s"} · wake delay ${state.wakeMs}ms`,
            goalLine(state),
            `Lens: ${state.questions.length} questions shown on each wake`,
          ].join("\n"),
          "info",
        );
        return;
      }

      if (head === "wake") {
        const ms = parseDuration(rest.join(""));
        if (ms === undefined) {
          ctx.ui.notify("Usage: /keepgoing wake <seconds|20s|1m|500ms|0>", "warning");
          return;
        }
        state = {
          ...(state ?? {
            active: false,
            goal: "",
            startedAt: Date.now(),
            turns: 0,
            wakeMs: ms,
            questions: [...DEFAULT_LENS],
          }),
          wakeMs: ms,
        };
        persist();
        status(ctx);
        ctx.ui.notify(`keepgoing wake delay: ${ms}ms`, "info");
        return;
      }

      if (head === "ask") {
        const question = raw.slice(head.length).trim();
        if (!state?.active) {
          ctx.ui.notify("keepgoing is not active. Start it with /keepgoing first.", "info");
          return;
        }
        if (!question) {
          ctx.ui.notify(
            [
              "Lens questions:",
              ...state.questions.map((item, index) => `${index + 1}. ${item}`),
            ].join("\n"),
            "info",
          );
          return;
        }
        if (state.questions.length >= MAX_QUESTIONS) {
          ctx.ui.notify(`The lens is full (${MAX_QUESTIONS} questions).`, "warning");
          return;
        }
        state = { ...state, questions: normalizeQuestions([...state.questions, question]) };
        persist();
        ctx.ui.notify(`Added lens question (${state.questions.length} total).`, "info");
        return;
      }

      // Bare /keepgoing while active is a status check; with text it replaces
      // the goal and restarts the run.
      if (!raw && state?.active) {
        ctx.ui.notify(
          `keepgoing is already on · ${state.turns} wake${state.turns === 1 ? "" : "s"}. Use /keepgoing stop to end it.`,
          "info",
        );
        return;
      }

      const wakeMs = state?.wakeMs ?? DEFAULT_WAKE_MS;
      disarm();
      state = freshState(raw, wakeMs);
      persist();
      status(ctx);
      ctx.ui.notify(`keepgoing on · wake ${wakeMs}ms`, "info");
      inject(kickoffPrompt(state), ctx);
    },
  });
}
