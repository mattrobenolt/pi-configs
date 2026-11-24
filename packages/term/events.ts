import type { ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";

export type ExitInfo = { exitCode: number | null; closed: boolean };

// rex events wraps each event twice: session_event, then block_event.
export function blockEnded(line: string): { blockId: string; exit: ExitInfo } | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  const event = (value as { payload?: { event?: any } })?.payload?.event;
  const inner = event?.payload;
  const blockId = inner?.block_id;
  if (typeof blockId !== "string") return null;
  if (event.type === "block_closed") return { blockId, exit: { exitCode: null, closed: true } };
  if (event.type !== "block_event" || inner.name !== "child_exited") return null;
  const code = inner.payload?.exit_code;
  return { blockId, exit: { exitCode: Number.isInteger(code) ? code : null, closed: false } };
}

export type ExitWatcher = ReturnType<typeof createExitWatcher>;

// One long-lived event subscription per session. Listener callbacks are best
// effort: callers keep a slow status check as the correctness backstop.
export function createExitWatcher(spawn: () => ChildProcess) {
  const listeners = new Map<string, Set<(exit: ExitInfo) => void>>();
  let child: ChildProcess | undefined;

  function stop() {
    child?.removeAllListeners();
    child?.kill();
    child = undefined;
  }

  function start() {
    const process = spawn();
    child = process;
    process.on("error", stop);
    process.on("exit", stop);
    process.stderr?.resume();
    if (!process.stdout) return;
    createInterface({ input: process.stdout }).on("line", (line) => {
      const ended = blockEnded(line);
      if (!ended) return;
      for (const listener of listeners.get(ended.blockId) ?? []) listener(ended.exit);
    });
  }

  return {
    get alive() {
      return child !== undefined;
    },
    subscribe(blockId: string, listener: (exit: ExitInfo) => void) {
      if (!child) start();
      const set = listeners.get(blockId) ?? new Set();
      set.add(listener);
      listeners.set(blockId, set);
      return () => {
        set.delete(listener);
        if (!set.size) listeners.delete(blockId);
      };
    },
    stop() {
      stop();
      listeners.clear();
    },
  };
}
