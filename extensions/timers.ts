/**
 * Durable one-off and recurring timers.
 *
 * A timer wakes the session with a custom message when it comes due: an idle
 * agent starts a turn, a busy agent gets the message after the current turn.
 * Timer state lives in the session as custom entries, so pending timers come
 * back when the session resumes. A timer that came due while pi was not
 * running fires once on resume.
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { StringEnum, Type } from "@mattrobenolt/pi-core/schema";

const ENTRY_TYPE = "timer";
const STATUS_KEY = "timer";
const MAX_TIMEOUT_MS = 2_147_483_647;
const LATE_NOTICE_MS = 60_000;

export type TimerKind = "once" | "every";
export type TimerStatus = "active" | "done" | "cancelled";

export type TimerRecord = {
  id: string;
  kind: TimerKind;
  message: string;
  createdAt: number;
  nextAt: number;
  everyMs?: number;
  fires: number;
  lastFiredAt?: number;
  status: TimerStatus;
};

export type FiredTimer = {
  record: TimerRecord;
  /** The scheduled time this wake was for. For recurring timers, nextAt has moved on. */
  dueAt: number;
  lateMs: number;
  fireNumber: number;
};

export type TimerSchedulerDeps = {
  now?: () => number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** Persist one record as a session entry. Best effort; called on every change. */
  persist?: (record: TimerRecord) => void;
  /** Receive the timers that fired in one due pass. */
  deliver: (fired: FiredTimer[]) => void;
  onUpdate?: () => void;
};

const DURATION_UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/** Parse a duration such as "30m", "1h", "1h30m", "1.5h", "2d", or "500ms". */
export function parseDuration(input: string): number | undefined {
  const text = input.trim().toLowerCase();
  if (!text) return undefined;

  let total = 0;
  let index = 0;
  const part = /(\d+(?:\.\d+)?)\s*(ms|[smhdw])/y;
  while (index < text.length) {
    part.lastIndex = index;
    const match = part.exec(text);
    if (!match) return undefined;
    total += Number(match[1]) * DURATION_UNIT_MS[match[2]];
    index = part.lastIndex;
    while (index < text.length && /\s/.test(text[index])) index++;
  }
  if (!Number.isFinite(total) || total <= 0) return undefined;
  return Math.round(total);
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  if (total < 1_000) return `${total}ms`;
  const seconds = Math.round(total / 1_000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (minutes < 60) return remSeconds ? `${minutes}m${remSeconds}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  if (hours < 24) return remMinutes ? `${hours}h${remMinutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `${days}d${remHours}h` : `${days}d`;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatLocalTime(ms: number, now: number): string {
  const date = new Date(ms);
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
  if (new Date(now).toDateString() === date.toDateString()) return time;
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${time}`;
}

/** First scheduled occurrence strictly after `now`, preserving the original phase. */
export function nextRecurringAt(dueAt: number, everyMs: number, now: number): number {
  const step = Math.max(1, Math.floor(everyMs));
  const next = dueAt + step;
  if (next > now) return next;
  const skipped = Math.floor((now - next) / step) + 1;
  return next + skipped * step;
}

function numericSuffix(id: string): number {
  const match = /(\d+)$/.exec(id);
  return match ? Number(match[1]) : 0;
}

function recordFromData(data: unknown): TimerRecord | undefined {
  if (!data || typeof data !== "object") return undefined;
  const value = data as Record<string, unknown>;
  if (typeof value.id !== "string" || value.id.length === 0) return undefined;
  if (value.kind !== "once" && value.kind !== "every") return undefined;
  if (typeof value.message !== "string") return undefined;
  if (typeof value.createdAt !== "number" || !Number.isFinite(value.createdAt)) return undefined;
  if (typeof value.nextAt !== "number" || !Number.isFinite(value.nextAt)) return undefined;
  if (value.status !== "active" && value.status !== "done" && value.status !== "cancelled") {
    return undefined;
  }
  const everyMs =
    typeof value.everyMs === "number" && Number.isFinite(value.everyMs) && value.everyMs > 0
      ? value.everyMs
      : undefined;
  if (value.kind === "every" && everyMs === undefined) return undefined;
  return {
    id: value.id,
    kind: value.kind,
    message: value.message,
    createdAt: value.createdAt,
    nextAt: value.nextAt,
    everyMs,
    fires: typeof value.fires === "number" && Number.isFinite(value.fires) ? value.fires : 0,
    lastFiredAt: typeof value.lastFiredAt === "number" ? value.lastFiredAt : undefined,
    status: value.status,
  };
}

/** Latest timer record per id from session entries, in entry order. */
export function timerRecords(
  entries: readonly { type: string; customType?: string; data?: unknown }[],
): TimerRecord[] {
  const latest = new Map<string, TimerRecord>();
  for (const entry of entries) {
    if (entry.type !== "custom" || entry.customType !== ENTRY_TYPE) continue;
    const record = recordFromData(entry.data);
    if (!record) continue;
    latest.set(record.id, record);
  }
  return [...latest.values()];
}

function preview(text: string, limit = 120): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length <= limit ? oneLine : `${oneLine.slice(0, limit - 1)}…`;
}

export function formatTimerLine(record: TimerRecord, now: number): string {
  const remaining = record.nextAt - now;
  const when = remaining <= 0 ? "due now" : `in ${formatDuration(remaining)}`;
  const due = formatLocalTime(record.nextAt, now);
  const schedule =
    record.kind === "every"
      ? `every ${formatDuration(record.everyMs ?? 0)}, next ${when} (${due})`
      : `one-off, ${when} (${due})`;
  return `- ${record.id} ${schedule}: ${preview(record.message)}`;
}

export function formatTimerNotice(fired: FiredTimer, now: number): string {
  const { record, dueAt, lateMs, fireNumber } = fired;
  const late =
    lateMs >= LATE_NOTICE_MS
      ? `, ${formatDuration(lateMs)} late (due ${formatLocalTime(dueAt, now)})`
      : "";
  const detail =
    record.kind === "every"
      ? `Recurring timer (every ${formatDuration(record.everyMs ?? 0)}, fire #${fireNumber})`
      : "One-off timer";
  return `[timer ${record.id}] ${detail} fired at ${formatLocalTime(now, now)}${late}.\n${record.message}`;
}

export function formatTimerStatus(timers: TimerRecord[], now: number): string | undefined {
  if (timers.length === 0) return undefined;
  const sorted = [...timers].sort((a, b) => a.nextAt - b.nextAt || a.createdAt - b.createdAt);
  if (sorted.length === 1) {
    const timer = sorted[0];
    return timer.kind === "every"
      ? `timer ${timer.id} · every ${formatDuration(timer.everyMs ?? 0)}`
      : `timer ${timer.id} · ${formatLocalTime(timer.nextAt, now)}`;
  }
  return `timers · ${sorted.length} · next ${formatLocalTime(sorted[0].nextAt, now)}`;
}

function defaultSetTimer(callback: () => void, ms: number): unknown {
  const timer = setTimeout(callback, ms);
  timer.unref?.();
  return timer;
}

function defaultClearTimer(handle: unknown): void {
  clearTimeout(handle as ReturnType<typeof setTimeout>);
}

export class TimerScheduler {
  private readonly timers = new Map<string, TimerRecord>();
  private readonly now: () => number;
  private readonly setTimer: (callback: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private readonly deps: TimerSchedulerDeps;
  private handle: unknown;
  private sequence = 1;

  constructor(deps: TimerSchedulerDeps) {
    this.deps = deps;
    this.now = deps.now ?? Date.now;
    this.setTimer = deps.setTimer ?? defaultSetTimer;
    this.clearTimer = deps.clearTimer ?? defaultClearTimer;
  }

  nowMs(): number {
    return this.now();
  }

  /** Replace in-memory state with the latest records from a session branch. */
  restore(records: TimerRecord[]): void {
    this.timers.clear();
    this.disarm();
    this.sequence = 1;
    for (const record of records) {
      this.sequence = Math.max(this.sequence, numericSuffix(record.id) + 1);
      if (record.status !== "active") continue;
      this.timers.set(record.id, { ...record });
    }
    this.arm();
    this.update();
  }

  schedule(input: { message: string; delayMs?: number; everyMs?: number }): TimerRecord {
    const once = input.delayMs !== undefined;
    const every = input.everyMs !== undefined;
    if (once === every) throw new Error("Pass exactly one of delayMs or everyMs.");
    const duration = once ? input.delayMs : input.everyMs;
    if (duration === undefined || !Number.isFinite(duration) || duration <= 0) {
      throw new Error("Timer duration must be positive.");
    }

    const at = this.now();
    const record: TimerRecord = {
      id: `t${this.sequence++}`,
      kind: once ? "once" : "every",
      message: input.message,
      createdAt: at,
      nextAt: at + Math.round(duration),
      everyMs: every ? Math.round(duration) : undefined,
      fires: 0,
      status: "active",
    };
    this.timers.set(record.id, record);
    this.persist(record);
    this.arm();
    this.update();
    return { ...record };
  }

  list(): TimerRecord[] {
    return [...this.timers.values()].sort(
      (a, b) => a.nextAt - b.nextAt || a.createdAt - b.createdAt,
    );
  }

  cancel(id: string): TimerRecord | undefined {
    const record = this.timers.get(id);
    if (!record) return undefined;
    this.timers.delete(id);
    const cancelled: TimerRecord = { ...record, status: "cancelled" };
    this.persist(cancelled);
    this.arm();
    this.update();
    return cancelled;
  }

  /** Session teardown: stop the runtime timer, but keep records durable. */
  close(): void {
    this.disarm();
    this.timers.clear();
  }

  private disarm(): void {
    if (this.handle === undefined) return;
    this.clearTimer(this.handle);
    this.handle = undefined;
  }

  private arm(): void {
    this.disarm();
    let earliest: number | undefined;
    for (const record of this.timers.values()) {
      if (earliest === undefined || record.nextAt < earliest) earliest = record.nextAt;
    }
    if (earliest === undefined) return;
    const delay = Math.max(0, Math.min(earliest - this.now(), MAX_TIMEOUT_MS));
    this.handle = this.setTimer(() => {
      this.handle = undefined;
      this.fireDue();
      this.arm();
    }, delay);
  }

  private fireDue(): void {
    const at = this.now();
    const due = [...this.timers.values()]
      .filter((record) => record.nextAt <= at)
      .sort((a, b) => a.nextAt - b.nextAt || a.createdAt - b.createdAt);
    if (due.length === 0) return;

    const fired: FiredTimer[] = [];
    for (const timer of due) {
      const dueAt = timer.nextAt;
      const lateMs = Math.max(0, at - dueAt);
      timer.fires += 1;
      timer.lastFiredAt = at;
      if (timer.kind === "once") {
        timer.status = "done";
        this.timers.delete(timer.id);
      } else {
        timer.nextAt = nextRecurringAt(dueAt, timer.everyMs ?? 1, at);
      }
      this.persist(timer);
      fired.push({ record: { ...timer }, dueAt, lateMs, fireNumber: timer.fires });
    }
    this.update();
    try {
      this.deps.deliver(fired);
    } catch {
      // Delivery failure must not break the scheduler.
    }
  }

  private persist(record: TimerRecord): void {
    try {
      this.deps.persist?.({ ...record });
    } catch {
      // Session persistence is best effort; the timer still runs.
    }
  }

  private update(): void {
    try {
      this.deps.onUpdate?.();
    } catch {
      // Status rendering is advisory only.
    }
  }
}

type TimerAction = "schedule" | "list" | "cancel";

const TimerParams = Type.Object({
  action: StringEnum(["schedule", "list", "cancel"] as const, {
    description:
      "schedule a timer that wakes you later, list active timers, or cancel one by id. Use delay for a one-off timer and every for a recurring timer.",
  }),
  message: Type.Optional(
    Type.String({
      description:
        "For action=schedule: the message delivered when the timer fires. Write a self-contained instruction with enough context to act on it cold.",
    }),
  ),
  delay: Type.Optional(
    Type.String({
      description:
        "For action=schedule: one-off delay from now, e.g. '30m', '1h', '1h30m', or '2d'. Mutually exclusive with every.",
    }),
  ),
  every: Type.Optional(
    Type.String({
      description:
        "For action=schedule: repeat interval, e.g. '15m' or '1h'. Repeats until cancelled. Mutually exclusive with delay.",
    }),
  ),
  id: Type.Optional(
    Type.String({ description: "For action=cancel: timer id from schedule or list, e.g. t1." }),
  ),
});

type ToolDetails = {
  action: TimerAction;
  timer?: TimerRecord;
  timers?: TimerRecord[];
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function (pi: ExtensionAPI) {
  let latest: ExtensionContext | undefined;
  // Set after an aborted run so a wake does not immediately restart the run the user stopped.
  let held = false;

  function refreshStatus(): void {
    const ctx = latest;
    if (!ctx?.hasUI || ctx.mode !== "tui") return;
    try {
      ctx.ui.setStatus(STATUS_KEY, formatTimerStatus(scheduler.list(), scheduler.nowMs()));
    } catch {
      // Status rendering is advisory only.
    }
  }

  function notifyError(text: string): void {
    const ctx = latest;
    if (!ctx?.hasUI) return;
    try {
      ctx.ui.notify(text, "error");
    } catch {
      // The session is going away; nothing sensible to do with the error.
    }
  }

  function deliver(fired: FiredTimer[]): void {
    if (fired.length === 0) return;
    const now = scheduler.nowMs();
    const content = fired.map((item) => formatTimerNotice(item, now)).join("\n\n");
    const message = {
      customType: ENTRY_TYPE,
      content,
      display: true,
      details: { timers: fired },
    };
    try {
      if (held) {
        pi.sendMessage(message, { triggerTurn: false });
      } else {
        // Idle starts a run. Busy queues after the current turn so the wake
        // never cuts into an in-flight tool call.
        pi.sendMessage(message, { triggerTurn: true, deliverAs: "followUp" });
      }
    } catch (error) {
      notifyError(`timer: could not deliver wake: ${errorText(error)}`);
    }
  }

  const scheduler = new TimerScheduler({
    persist: (record) => pi.appendEntry(ENTRY_TYPE, record),
    deliver,
    onUpdate: refreshStatus,
  });

  pi.on("session_start", (_event, ctx) => {
    latest = ctx;
    held = false;
    scheduler.restore(timerRecords(ctx.sessionManager.getBranch()));
  });

  pi.on("agent_start", (_event, ctx) => {
    latest = ctx;
    held = false;
  });

  pi.on("turn_end", (_event, ctx) => {
    latest = ctx;
  });

  pi.on("agent_settled", (event, ctx) => {
    latest = ctx;
    held = event.aborted;
    refreshStatus();
  });

  pi.on("session_shutdown", () => {
    scheduler.close();
    try {
      latest?.ui.setStatus(STATUS_KEY, undefined);
    } catch {
      // UI may already be torn down.
    }
    latest = undefined;
  });

  pi.registerTool({
    name: "timer",
    label: "Timer",
    description:
      "Schedule, list, or cancel timers that wake this session with a message. Use action=schedule with delay for a one-off timer (e.g. delay='1h') or every for a recurring timer (e.g. every='1h', repeats until cancelled). A timer fires as a message to the agent: an idle session wakes, and a busy session gets it after the current turn. Timers persist with this session; a timer that came due while pi was not running fires once when the session resumes.",
    promptSnippet:
      "Schedule, list, or cancel one-off and recurring timers that wake you with a message.",
    promptGuidelines: [
      "Use timer action=schedule with delay (e.g. '1h') for a one-off wake-up or every (e.g. '1h') for a repeating one instead of sleeping or polling.",
      "Timer wakes arrive as messages in this session; when one fires, act on its message. Do not sleep waiting for a timer.",
      "Use timer action=list to inspect active timers and action=cancel with id to stop one.",
    ],
    parameters: TimerParams,
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      latest = ctx;
      const action = params.action as TimerAction;
      const now = scheduler.nowMs();

      if (action === "list") {
        const timers = scheduler.list();
        const text =
          timers.length === 0
            ? "No active timers."
            : ["Active timers:", ...timers.map((timer) => formatTimerLine(timer, now))].join("\n");
        return {
          content: [{ type: "text" as const, text }],
          details: { action, timers } satisfies ToolDetails,
        };
      }

      if (action === "cancel") {
        const id = params.id?.trim();
        if (!id) throw new Error("timer action=cancel requires id.");
        const cancelled = scheduler.cancel(id);
        if (!cancelled) throw new Error(`No active timer with id ${id}. Use timer action=list.`);
        return {
          content: [{ type: "text" as const, text: `Cancelled timer ${cancelled.id}.` }],
          details: { action, timer: cancelled } satisfies ToolDetails,
        };
      }

      const message = params.message?.trim();
      if (!message) {
        throw new Error(
          "timer action=schedule requires message: the instruction delivered when the timer fires.",
        );
      }
      const delay = params.delay?.trim();
      const every = params.every?.trim();
      if (Boolean(delay) === Boolean(every)) {
        throw new Error("Pass exactly one of delay (one-off) or every (recurring).");
      }

      if (delay) {
        const delayMs = parseDuration(delay);
        if (delayMs === undefined) {
          throw new Error(
            `Invalid delay '${delay}'. Use a duration like '30m', '1h', '1h30m', or '2d'.`,
          );
        }
        const record = scheduler.schedule({ message, delayMs });
        return {
          content: [
            {
              type: "text" as const,
              text: `Scheduled one-off timer ${record.id} for ${formatLocalTime(record.nextAt, now)} (in ${formatDuration(delayMs)}). Cancel with timer action=cancel id=${record.id}.`,
            },
          ],
          details: { action, timer: record } satisfies ToolDetails,
        };
      }

      const everyMs = parseDuration(every ?? "");
      if (everyMs === undefined) {
        throw new Error(`Invalid every '${every}'. Use a duration like '15m', '1h', or '2d'.`);
      }
      const record = scheduler.schedule({ message, everyMs });
      return {
        content: [
          {
            type: "text" as const,
            text: `Scheduled recurring timer ${record.id} every ${formatDuration(everyMs)}; first fire at ${formatLocalTime(record.nextAt, now)}. Cancel with timer action=cancel id=${record.id}.`,
          },
        ],
        details: { action, timer: record } satisfies ToolDetails,
      };
    },
  });
}
