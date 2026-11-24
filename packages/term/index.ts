import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
  DEFAULT_MAX_BYTES,
  DEFAULT_MAX_LINES,
  truncateTail,
} from "@earendil-works/pi-coding-agent";
import { StringEnum, Type, type Static } from "@mattrobenolt/pi-core/schema";
import { Text } from "@earendil-works/pi-tui";
import { spawn } from "node:child_process";
import { constants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { cursorAt, launchCommand, linesOf, outputMatcher, unread, type Cursor } from "./core.ts";
import { createExitWatcher, type ExitInfo, type ExitWatcher } from "./events.ts";

const Actions = ["start", "read", "send", "wait", "stop", "list"] as const;
const Views = ["new", "tail", "screen"] as const;

const TermParams = Type.Object({
  action: StringEnum(Actions, { description: "Action." }),
  name: Type.Optional(
    Type.String({
      minLength: 1,
      maxLength: 128,
      description:
        "Terminal name. Also accepts the label or ID of any pane in this Rex session. Required except for list.",
    }),
  ),
  command: Type.Optional(
    Type.String({
      description:
        "For start: shell command to run, such as 'pnpm dev'. Omit for an interactive shell.",
    }),
  ),
  cwd: Type.Optional(Type.String({ description: "For start: working directory." })),
  view: Type.Optional(
    StringEnum(Views, {
      description:
        "For read. new: output since the last read or wait. tail: last lines. screen: the visible screen. Default: screen for full-screen programs, otherwise new.",
    }),
  ),
  lines: Type.Optional(
    Type.Integer({ minimum: 1, description: "For read view=tail: line count. Default: 100." }),
  ),
  text: Type.Optional(Type.String({ description: "For send: text to type, sent exactly." })),
  enter: Type.Optional(Type.Boolean({ description: "For send: press Enter after text." })),
  keys: Type.Optional(
    Type.Array(Type.String(), {
      minItems: 1,
      description: "For send: keys to press after text, such as ['ctrl+c'], ['up', 'enter'].",
    }),
  ),
  pattern: Type.Optional(
    Type.String({
      minLength: 1,
      description:
        "For wait: text to wait for in new output. Without a pattern, wait waits for the program to exit.",
    }),
  ),
  regex: Type.Optional(
    Type.Boolean({ description: "For wait: treat pattern as a JavaScript regex (multiline)." }),
  ),
  timeoutMs: Type.Optional(
    Type.Integer({
      minimum: 1,
      description: "For wait: timeout. Default: 30000. A timeout leaves the program running.",
    }),
  ),
});

type Params = Static<typeof TermParams>;

type Terminal = { name: string; blockId: string; owned: boolean; cursor: Cursor };
type Status = { running: boolean; exitCode: number | null };

const FLAVOR = "com.superlogical.terminal.shell";
const WINDOW_LABEL = "pi: term";
const SHELLS = /^(zsh|bash|sh|dash|fish|ksh|mksh|tcsh|nu|elvish)$/;

class Missing extends Error {}

async function onPath(name: string): Promise<boolean> {
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!dir) continue;
    const ok = await fs.access(path.join(dir, name), constants.X_OK).then(
      () => true,
      () => false,
    );
    if (ok) return true;
  }
  return false;
}

export default function (pi: ExtensionAPI) {
  const terminals = new Map<string, Terminal>();
  const eventStreams = new Map<string, ExitWatcher>();
  let sessionId: string | undefined;
  let windowId: string | undefined;

  // A wait subscribes to child exits instead of polling for them.
  function events(id: string) {
    let stream = eventStreams.get(id);
    if (!stream) {
      stream = createExitWatcher(() =>
        spawn("rex", ["events", "-s", id, "--json"], { stdio: ["ignore", "pipe", "ignore"] }),
      );
      eventStreams.set(id, stream);
    }
    return stream;
  }

  async function rex(args: string[], signal?: AbortSignal): Promise<string> {
    const result = await pi.exec("rex", args, { signal, timeout: 15_000 });
    if (result.code === 0) return result.stdout;
    const message = (result.stderr || result.stdout).trim();
    if (/code=(not_found|session_not_found)/.test(message)) throw new Missing(message);
    throw new Error(`rex ${args.slice(0, 3).join(" ")} failed: ${message}`);
  }

  async function session(signal?: AbortSignal): Promise<string> {
    if (sessionId) return sessionId;
    if (process.env.REX_SESSION) return (sessionId = process.env.REX_SESSION);
    // Rex no longer sets REX_SESSION. whoami resolves the session from REX_BLOCK
    // and works on both sides of that change, unlike passing a block to -s.
    if (process.env.REX_BLOCK) {
      const own = JSON.parse(await rex(["whoami", "--json"], signal)) as { session_id?: string };
      if (own.session_id) return (sessionId = own.session_id);
    }
    // pi is not running inside Rex. Put terminals in a session the user can attach to.
    const created = JSON.parse(
      await rex(["api", "call", "session.create", JSON.stringify({ label: "pi-term" })], signal),
    );
    return (sessionId = created.session_id as string);
  }

  async function api(method: string, body: object, signal?: AbortSignal) {
    const out = await rex(
      ["api", "call", "-s", await session(signal), method, JSON.stringify(body)],
      signal,
    );
    return out.trim() ? JSON.parse(out) : null;
  }

  function call(blockId: string, method: string, args: object = {}, signal?: AbortSignal) {
    return api("block.method", { block_id: blockId, method, args }, signal);
  }

  async function processInfo(t: Terminal, signal?: AbortSignal) {
    return (await call(t.blockId, "process", {}, signal)) ?? {};
  }

  async function status(t: Terminal, signal?: AbortSignal): Promise<Status> {
    const exit = (await processInfo(t, signal)).last_exit;
    return exit ? { running: false, exitCode: exit.exit_code } : { running: true, exitCode: null };
  }

  async function content(t: Terminal, signal?: AbortSignal): Promise<string[]> {
    const out = await call(t.blockId, "format", { unwrap: true }, signal);
    return linesOf(out?.content ?? "");
  }

  async function sessionBlocks(signal?: AbortSignal) {
    const out = await api("session.list_blocks", {}, signal);
    return (out?.blocks ?? []) as { block_id: string; label?: string; window_id?: string }[];
  }

  async function resolve(name: string, signal?: AbortSignal): Promise<Terminal> {
    const known = terminals.get(name);
    if (known) return known;
    const blocks = await sessionBlocks(signal);
    const matches = blocks.filter(
      (b) => b.block_id === name || b.label === name || b.block_id.endsWith(name),
    );
    if (matches.length !== 1)
      throw new Error(
        matches.length
          ? `${name} matches ${matches.length} panes. Use a block ID from list.`
          : `No terminal named ${name}. Use start to create one, or list to see panes.`,
      );
    const t = { name, blockId: matches[0].block_id, owned: false, cursor: cursorAt([]) };
    terminals.set(name, t);
    return t;
  }

  async function place(name: string, options: object, signal?: AbortSignal): Promise<string> {
    const block = { flavor: FLAVOR, label: name, options };
    const blocks = await sessionBlocks(signal);
    const ours = [...terminals.values()].filter((t) => t.owned).map((t) => t.blockId);
    const anchor = blocks
      .filter((b) => b.window_id && b.window_id === windowId && ours.includes(b.block_id))
      .at(-1);
    if (anchor) {
      const count = blocks.filter((b) => b.window_id === windowId).length;
      const out = await api(
        "session.new_split",
        {
          anchor_id: anchor.block_id,
          direction: count % 2 ? "horizontal" : "vertical",
          side: "after",
          focus: false,
          layout: { block },
        },
        signal,
      );
      return out.block_ids[0];
    }
    const out = await api(
      "session.new_window",
      { focus: false, window_label: WINDOW_LABEL, layout: { block } },
      signal,
    );
    windowId = out.window_id;
    return out.block_ids[0];
  }

  async function close(t: Terminal) {
    terminals.delete(t.name);
    await api("block.close", { block_id: t.blockId }).catch(() => {});
  }

  async function cleanup() {
    for (const stream of eventStreams.values()) stream.stop();
    eventStreams.clear();
    const owned = [...terminals.values()].filter((t) => t.owned);
    await Promise.allSettled(owned.map(close));
    terminals.clear();
    windowId = undefined;
    sessionId = undefined;
  }

  pi.on("session_start", cleanup);
  pi.on("session_shutdown", cleanup);

  pi.registerTool({
    name: "term",
    label: "Term",
    description: [
      "Run programs in visible Rex terminal panes that outlive a tool call or need a TTY: dev servers, watchers, log tails, REPLs, TUIs.",
      "Do not use term for one-shot commands. Builds, tests, and scripts belong in bash, with a larger timeout if they are slow.",
      "start opens a pane running command, or an interactive shell when command is omitted.",
      "read returns new output since the last read or wait. Use view=screen for full-screen programs and view=tail for history.",
      "send types text and presses keys. Shells and REPLs echo typed text, so a wait pattern can match the echo.",
      "wait waits for a pattern in new output, or for the program to exit when no pattern is given.",
      "stop interrupts the program and closes the pane. name also accepts any pane in this Rex session; list shows them.",
    ].join("\n"),
    promptSnippet:
      "Use term for long-running or interactive programs (servers, REPLs, TUIs) in visible Rex panes. Use bash for one-shot commands.",
    parameters: TermParams,
    renderCall(args, theme) {
      let text = theme.fg("toolTitle", theme.bold("term ")) + theme.fg("muted", args.action);
      if (args.name) text += " " + theme.fg("accent", args.name);
      if (args.command) text += " " + theme.fg("dim", args.command.slice(0, 100));
      if (args.text) text += " " + theme.fg("dim", JSON.stringify(args.text.slice(0, 100)));
      if (args.keys) text += " " + theme.fg("dim", args.keys.join(" "));
      if (args.pattern)
        text +=
          " " + theme.fg("dim", `${args.regex ? "regex" : "text"}:${JSON.stringify(args.pattern)}`);
      return new Text(text, 0, 0);
    },
    async execute(_id, params: Params, signal, _onUpdate, ctx) {
      function result(
        message: string,
        output = "",
        details: Record<string, unknown> = {},
        isError = false,
      ) {
        const bounded = truncateTail(output, {
          maxBytes: DEFAULT_MAX_BYTES - 4096,
          maxLines: DEFAULT_MAX_LINES - 16,
        });
        const note = bounded.truncated
          ? `\n\n[Output truncated to the last ${bounded.outputLines} lines. Use read view=tail for more.]`
          : "";
        return {
          content: [
            {
              type: "text" as const,
              text: `${message}${bounded.content ? `\n\n${bounded.content}` : ""}${note}`,
            },
          ],
          details: { action: params.action, ...details, truncated: bounded.truncated },
          isError,
        };
      }

      function requireName() {
        const name = params.name?.trim();
        if (!name) throw new Error(`${params.action} requires name.`);
        return name;
      }

      function describe(t: Terminal, s: Status) {
        return s.running ? `${t.name} is running.` : `${t.name} exited with status ${s.exitCode}.`;
      }

      if (params.action === "list") {
        const blocks = await sessionBlocks(signal);
        const own = process.env.REX_BLOCK;
        const rows = blocks.map((b) => {
          const t = [...terminals.values()].find((t) => t.blockId === b.block_id);
          const tag = b.block_id === own ? " (this agent)" : t?.owned ? " (started by term)" : "";
          return `${t?.name ?? b.label ?? "-"}\t${b.block_id}${tag}`;
        });
        return result(`${blocks.length} panes in this Rex session.`, rows.join("\n"));
      }

      const name = requireName();

      if (params.action === "start") {
        const existing = terminals.get(name);
        if (existing) {
          const s = await status(existing, signal).catch((e) => {
            if (e instanceof Missing) return undefined;
            throw e;
          });
          if (s?.running)
            throw new Error(`${name} is already running. stop it first or pick another name.`);
          if (s) await close(existing);
          else terminals.delete(name);
        }
        const cwd = path.resolve(ctx.cwd, params.cwd?.trim() || ".");
        if (!(await fs.stat(cwd).catch(() => null))?.isDirectory())
          throw new Error(`${cwd} is not a directory.`);
        const options: Record<string, unknown> = {
          cwd,
          size: { columns: 160, rows: 48 },
          exit: { on_completion: false },
        };
        if (params.command?.trim())
          options.command = launchCommand(params.command, cwd, await onPath("direnv"));
        const blockId = await place(name, options, signal);
        const t = { name, blockId, owned: true, cursor: cursorAt([]) };
        terminals.set(name, t);
        return result(`Started ${name} in Rex pane ${blockId}.`, "", { name, blockId });
      }

      const t = await resolve(name, signal);
      try {
        if (params.action === "read") {
          const modes = await call(t.blockId, "modes", {}, signal);
          const view = params.view ?? (modes?.screen === "alternate" ? "screen" : "new");
          const lines = await content(t, signal);
          const s = await status(t, signal);
          let output: string;
          if (view === "screen") {
            if (modes?.screen === "alternate") output = lines.join("\n");
            else {
              const size = await call(t.blockId, "size", {}, signal);
              output = lines.slice(-(size?.rows ?? 24)).join("\n");
            }
          } else if (view === "tail") {
            output = lines.slice(-(params.lines ?? 100)).join("\n");
          } else {
            const next = unread(lines, t.cursor);
            t.cursor = next.cursor;
            output = next.output;
          }
          return result(describe(t, s), output, { name, blockId: t.blockId, view, ...s });
        }

        if (params.action === "send") {
          if (params.text === undefined && !params.keys)
            throw new Error("send requires text or keys.");
          // Output before the input is not a response to it.
          t.cursor = cursorAt(await content(t, signal));
          const data = (params.text ?? "") + (params.enter ? "\r" : "");
          if (data) await call(t.blockId, "write", { data }, signal);
          if (params.keys)
            await rex(
              ["send-key", "-s", await session(signal), "-b", t.blockId, ...params.keys],
              signal,
            );
          return result(`Sent input to ${name}.`, "", { name, blockId: t.blockId });
        }

        if (params.action === "wait") {
          const match = params.pattern
            ? outputMatcher(params.pattern, Boolean(params.regex))
            : undefined;
          const timeout = params.timeoutMs ?? 30_000;
          const deadline = Date.now() + timeout;
          let exit: ExitInfo | undefined;
          let wake: () => void = () => {};
          const woken = new Promise<void>((resolve) => (wake = resolve));
          // Subscribe before the first status check so an exit between the two is not lost.
          const unsubscribe = events(await session(signal)).subscribe(t.blockId, (ended) => {
            exit = ended;
            wake();
          });
          try {
            let wait = 100;
            let nextCheck = 0;
            while (true) {
              const now = Date.now();
              if (!exit && now >= nextCheck) {
                // Backstop for a missed event and a dropped event stream.
                const snapshot = await status(t, signal);
                if (!snapshot.running) exit = { exitCode: snapshot.exitCode, closed: false };
                nextCheck = now + 2000;
              }
              if (exit?.closed)
                return result(
                  `${name} closed before the wait finished.`,
                  "",
                  {
                    name,
                    blockId: t.blockId,
                    running: false,
                    exitCode: null,
                    closed: true,
                  },
                  true,
                );
              // Content is read only to match a pattern or to end the wait, so
              // an idle wait costs one status check every two seconds.
              if (match || exit || now >= deadline) {
                const next = unread(await content(t, signal), t.cursor);
                const found = match?.(next.output);
                t.cursor = next.cursor;
                const details = {
                  name,
                  blockId: t.blockId,
                  running: !exit,
                  exitCode: exit?.exitCode ?? null,
                  matched: Boolean(found),
                };
                if (found)
                  return result(
                    `Matched in ${name}: ${JSON.stringify(found.matchedLine)}`,
                    next.output,
                    details,
                  );
                if (exit)
                  // Exit without the pattern is a failure, not a match.
                  return result(
                    describe(t, { running: false, exitCode: exit.exitCode }),
                    next.output,
                    details,
                    Boolean(match) || exit.exitCode !== 0,
                  );
                if (now >= deadline)
                  return result(
                    `Timed out after ${timeout} ms. ${name} is still running.`,
                    next.output,
                    { ...details, timedOut: true },
                  );
              }
              // A pattern needs a read per tick, so it polls. An exit wakes it.
              await Promise.race([
                woken,
                sleep(Math.min(wait, deadline - now), undefined, { signal }),
              ]);
              wait = match ? Math.min(500, wait + 50) : 400;
            }
          } finally {
            unsubscribe();
          }
        }

        if (params.action === "stop") {
          const isPrompt = (p: Awaited<ReturnType<typeof processInfo>>) =>
            SHELLS.test(p.child?.name ?? "") &&
            (!p.foreground || p.foreground.pid === p.child?.pid);
          const before = await processInfo(t, signal);
          const interrupted = !before.last_exit && !isPrompt(before);
          if (interrupted) {
            await rex(["send-key", "-s", await session(signal), "-b", t.blockId, "ctrl+c"], signal);
            // A shell that ignored Ctrl-C at its prompt returns to the prompt, so
            // a foreground check ends the wait without the full grace period.
            const deadline = Date.now() + 1000;
            while (Date.now() < deadline) {
              const p = await processInfo(t, signal);
              if (p.last_exit || isPrompt(p)) break;
              await sleep(100, undefined, { signal });
            }
          }
          const final = await status(t, signal);
          const output = (await content(t, signal)).slice(-20).join("\n");
          await close(t);
          return result(
            interrupted && final.running
              ? `Closed ${name}; the program did not end on Ctrl-C.`
              : `Stopped ${name}.`,
            output,
            { name, blockId: t.blockId, ...final },
          );
        }
      } catch (error) {
        if (!(error instanceof Missing)) throw error;
        terminals.delete(t.name);
        return result(
          `${name} no longer exists in Rex. It was closed.`,
          "",
          { name, missing: true },
          true,
        );
      }
      throw new Error(`Unknown action ${params.action}.`);
    },
  });
}
