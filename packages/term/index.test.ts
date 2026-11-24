import assert from "node:assert/strict";
import test from "node:test";
import { cursorAt, launchCommand, linesOf, outputMatcher, unread } from "./core.ts";
import { blockEnded } from "./events.ts";

test("literal patterns match punctuation; regex is opt-in", () => {
  assert.equal(
    outputMatcher("Build (done)", false)("x\nBuild (done)\n")?.matchedLine,
    "Build (done)",
  );
  assert.equal(outputMatcher("^Build (done)$", true)("Build (done)"), null);
  assert.equal(
    outputMatcher("^READY on :(\\d+)$", true)("boot\nREADY on :3000")?.matchedText,
    "READY on :3000",
  );
  assert.throws(() => outputMatcher("(", true), /Invalid regex/);
});

test("unread returns only new lines, plus the last line if it changed", () => {
  const first = unread(linesOf("a\nb\n>>> "), cursorAt([]));
  assert.equal(first.output, "a\nb\n>>> ");
  assert.equal(unread(linesOf("a\nb\n>>> "), first.cursor).output, "");
  assert.equal(unread(linesOf("a\nb\n>>> 1+1\n2\n>>> "), first.cursor).output, ">>> 1+1\n2\n>>> ");
  assert.equal(unread(linesOf("a\nb\n>>> \nlog"), first.cursor).output, "log");
});

test("unread restarts after the scrollback is cleared", () => {
  assert.equal(unread(linesOf("fresh"), { count: 10, last: "x" }).output, "fresh");
  assert.equal(unread([], cursorAt([])).output, "");
});

test("commands run through sh, inside direnv when available", () => {
  assert.deepEqual(launchCommand("pnpm dev", "/p", false), ["sh", "-c", "pnpm dev"]);
  assert.deepEqual(launchCommand("pnpm dev", "/p", true), [
    "env",
    "DIRENV_LOG_FORMAT=",
    "direnv",
    "exec",
    "/p",
    "sh",
    "-c",
    "pnpm dev",
  ]);
});

test("only terminal ends produce an exit, from the shapes rex events sends", () => {
  const exited =
    '{"type":"session_event","payload":{"session_id":"session:1","event":{"type":"block_event","payload":{"block_id":"block:1","creator_name":"com.superlogical.terminal","name":"child_exited","payload":{"exit_code":7,"error":"exit status 7"}}}}}';
  assert.deepEqual(blockEnded(exited), {
    blockId: "block:1",
    exit: { exitCode: 7, closed: false },
  });
  const closed =
    '{"type":"session_event","payload":{"session_id":"session:1","event":{"type":"block_closed","payload":{"block_id":"block:2"}}}}';
  assert.deepEqual(blockEnded(closed), {
    blockId: "block:2",
    exit: { exitCode: null, closed: true },
  });
  const title =
    '{"type":"session_event","payload":{"event":{"type":"block_event","payload":{"block_id":"block:1","name":"title_changed","payload":{"title":"x"}}}}}';
  assert.equal(blockEnded(title), null);
  assert.equal(blockEnded("not json"), null);
  assert.equal(blockEnded('{"type":"session_created","payload":{}}'), null);
});
