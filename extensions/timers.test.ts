import assert from "node:assert/strict";
import test from "node:test";

import {
  TimerScheduler,
  formatTimerNotice,
  nextRecurringAt,
  parseDuration,
  timerRecords,
  type FiredTimer,
  type TimerRecord,
} from "./timers.ts";

const HOUR = 3_600_000;

function fakeScheduler(start: number) {
  let now = start;
  let pending: { callback: () => void; at: number } | undefined;
  const persisted: TimerRecord[] = [];
  const delivered: FiredTimer[][] = [];
  const scheduler = new TimerScheduler({
    now: () => now,
    setTimer: (callback, ms) => {
      const handle = { callback, at: now + ms };
      pending = handle;
      return handle;
    },
    clearTimer: (handle) => {
      if (pending === handle) pending = undefined;
    },
    persist: (record) => persisted.push(record),
    deliver: (fired) => delivered.push(fired),
  });

  const advance = (ms: number): void => {
    const target = now + ms;
    while (pending && pending.at <= target) {
      const handle = pending;
      pending = undefined;
      now = handle.at;
      handle.callback();
    }
    now = target;
  };

  return { scheduler, advance, persisted, delivered };
}

test("parseDuration accepts single and compound durations", () => {
  assert.equal(parseDuration("1h"), HOUR);
  assert.equal(parseDuration("30m"), 30 * 60_000);
  assert.equal(parseDuration("1h30m"), HOUR + 30 * 60_000);
  assert.equal(parseDuration("1.5h"), HOUR + 30 * 60_000);
  assert.equal(parseDuration("500ms"), 500);
  assert.equal(parseDuration("2d"), 48 * HOUR);
  assert.equal(parseDuration(" 15 M "), 15 * 60_000);
  assert.equal(parseDuration(""), undefined);
  assert.equal(parseDuration("0s"), undefined);
  assert.equal(parseDuration("1"), undefined);
  assert.equal(parseDuration("banana"), undefined);
  assert.equal(parseDuration("-1h"), undefined);
});

test("nextRecurringAt keeps phase and skips missed intervals", () => {
  const due = 1_000_000;
  assert.equal(nextRecurringAt(due, HOUR, due), due + HOUR);
  assert.equal(nextRecurringAt(due, HOUR, due + HOUR - 1), due + HOUR);
  assert.equal(nextRecurringAt(due, HOUR, due + HOUR), due + 2 * HOUR);
  assert.equal(nextRecurringAt(due, HOUR, due + 3 * HOUR + 10), due + 4 * HOUR);
});

test("one-off timer fires once and is removed", () => {
  const { scheduler, advance, persisted, delivered } = fakeScheduler(1_000_000);
  const record = scheduler.schedule({ message: "check the deploy", delayMs: 1_000 });
  assert.equal(record.id, "t1");
  assert.equal(record.kind, "once");
  assert.equal(scheduler.list().length, 1);

  advance(999);
  assert.equal(delivered.length, 0);

  advance(1);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0][0].record.id, "t1");
  assert.equal(delivered[0][0].fireNumber, 1);
  assert.equal(delivered[0][0].record.status, "done");
  assert.equal(scheduler.list().length, 0);
  assert.equal(persisted.at(-1)?.status, "done");

  advance(5_000);
  assert.equal(delivered.length, 1);
});

test("recurring timer fires every interval until cancelled", () => {
  const { scheduler, advance, persisted, delivered } = fakeScheduler(1_000_000);
  const record = scheduler.schedule({ message: "sync", everyMs: HOUR });
  assert.equal(record.kind, "every");

  advance(HOUR);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0][0].fireNumber, 1);
  assert.equal(delivered[0][0].record.nextAt, record.nextAt + HOUR);

  advance(HOUR);
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1][0].fireNumber, 2);

  const cancelled = scheduler.cancel("t1");
  assert.equal(cancelled?.status, "cancelled");
  assert.equal(scheduler.list().length, 0);
  assert.equal(persisted.at(-1)?.status, "cancelled");

  advance(HOUR * 3);
  assert.equal(delivered.length, 2);
});

test("restore fires overdue timers once and preserves recurring phase", () => {
  const start = 10 * HOUR;
  const { scheduler, advance, delivered } = fakeScheduler(start);
  scheduler.restore([
    {
      id: "t1",
      kind: "once",
      message: "missed one-off",
      createdAt: 9 * HOUR,
      nextAt: 9.5 * HOUR,
      fires: 0,
      status: "active",
    },
    {
      id: "t2",
      kind: "every",
      message: "missed recurring",
      createdAt: 5 * HOUR,
      nextAt: 6.5 * HOUR,
      everyMs: HOUR,
      fires: 1,
      status: "active",
    },
    {
      id: "t3",
      kind: "once",
      message: "cancelled",
      createdAt: 5 * HOUR,
      nextAt: 6 * HOUR,
      fires: 0,
      status: "cancelled",
    },
  ]);
  assert.equal(scheduler.list().length, 2);

  advance(0);
  assert.equal(delivered.length, 1);
  const fired = delivered[0];
  assert.deepEqual(
    fired.map((item) => item.record.id),
    ["t2", "t1"],
  );
  assert.equal(fired[0].lateMs, 3.5 * HOUR);
  assert.equal(fired[0].record.nextAt, 10.5 * HOUR);
  assert.equal(fired[1].lateMs, 0.5 * HOUR);
  assert.equal(fired[1].record.status, "done");

  assert.deepEqual(
    scheduler.list().map((timer) => timer.id),
    ["t2"],
  );
  assert.equal(scheduler.schedule({ message: "next", delayMs: 1_000 }).id, "t4");

  advance(HOUR * 12);
  assert.ok(delivered.length > 1);
});

test("timerRecords keeps the latest record per id and ignores bad data", () => {
  const base: TimerRecord = {
    id: "t1",
    kind: "once",
    message: "a",
    createdAt: 1,
    nextAt: 2,
    fires: 0,
    status: "active",
  };
  const records = timerRecords([
    { type: "message" },
    { type: "custom", customType: "other", data: base },
    { type: "custom", customType: "timer", data: base },
    { type: "custom", customType: "timer", data: { ...base, id: "t2" } },
    { type: "custom", customType: "timer", data: { ...base, status: "cancelled" } },
    { type: "custom", customType: "timer", data: { id: "bad" } },
  ]);
  assert.deepEqual(
    records.map((record) => [record.id, record.status]),
    [
      ["t1", "cancelled"],
      ["t2", "active"],
    ],
  );
});

test("formatTimerNotice includes schedule detail and message", () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  const record: TimerRecord = {
    id: "t2",
    kind: "every",
    message: "Run the sync",
    createdAt: 0,
    nextAt: now + HOUR,
    everyMs: HOUR,
    fires: 3,
    status: "active",
  };
  const notice = formatTimerNotice({ record, dueAt: now, lateMs: 0, fireNumber: 3 }, now);
  assert.match(notice, /\[timer t2\]/);
  assert.match(notice, /every 1h/);
  assert.match(notice, /fire #3/);
  assert.match(notice, /Run the sync$/);

  const late = formatTimerNotice({ record, dueAt: now - HOUR, lateMs: HOUR, fireNumber: 4 }, now);
  assert.match(late, /1h late/);
});
