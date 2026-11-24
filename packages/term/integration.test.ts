import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import term from "./index.ts";

const enabled = process.env.TERM_INTEGRATION === "1";
type Definition = Parameters<ExtensionAPI["registerTool"]>[0];
type Out = { content: { text: string }[]; details: Record<string, unknown>; isError?: boolean };

test("live Rex battery", { skip: !enabled, timeout: 120_000 }, async (t) => {
  const module = import.meta.resolve("@earendil-works/pi-coding-agent");
  const { execCommand } = await import(new URL("./core/exec.js", module).href);
  let tool!: Definition;
  const events = new Map<string, () => Promise<void>>();
  term({
    on: (name: string, fn: () => Promise<void>) => events.set(name, fn),
    registerTool: (d: Definition) => (tool = d),
    exec: (cmd: string, args: string[], opts: object) =>
      execCommand(cmd, args, process.cwd(), opts),
  } as unknown as ExtensionAPI);
  t.after(() => events.get("session_shutdown")?.());

  const run = async (params: Record<string, unknown>): Promise<Out> =>
    (await tool.execute("id", params as never, undefined, undefined, {
      cwd: "/tmp",
    } as never)) as Out;
  const text = (r: Out) => r.content[0].text;

  await t.test("server-style readiness, input, and exit status", async () => {
    const script = 'echo booting; sleep 0.3; echo READY; read line; echo "got $line"; exit 4';
    await run({ action: "start", name: "srv", command: script });
    const ready = await run({ action: "wait", name: "srv", pattern: "READY", timeoutMs: 10_000 });
    assert.equal(ready.details.matched, true, text(ready));
    assert.doesNotMatch(text(ready), /__pi_term/);
    await run({ action: "send", name: "srv", text: "hi", enter: true });
    const done = await run({ action: "wait", name: "srv", timeoutMs: 10_000 });
    assert.equal(done.details.exitCode, 4, text(done));
    assert.equal(done.isError, true);
    assert.match(text(done), /got hi/);
  });

  await t.test("interactive shell: pattern does not match the echoed command", async () => {
    await run({ action: "start", name: "sh" });
    await run({ action: "wait", name: "sh", pattern: "\\S", regex: true, timeoutMs: 10_000 });
    await run({ action: "send", name: "sh", text: "echo $((6*7))", enter: true });
    const r = await run({
      action: "wait",
      name: "sh",
      pattern: "^42$",
      regex: true,
      timeoutMs: 10_000,
    });
    assert.equal(r.details.matched, true, text(r));
    const timedOut = await run({ action: "wait", name: "sh", pattern: "never", timeoutMs: 300 });
    assert.equal(timedOut.details.timedOut, true);
  });

  await t.test("full-screen program reads as a screen and takes keys", async () => {
    await run({ action: "start", name: "tui", command: "less /etc/os-release" });
    await run({ action: "wait", name: "tui", pattern: "NAME", timeoutMs: 10_000 });
    const screen = await run({ action: "read", name: "tui" });
    assert.equal(screen.details.view, "screen");
    assert.match(text(screen), /NAME=/);
    await run({ action: "send", name: "tui", keys: ["q"] });
    const done = await run({ action: "wait", name: "tui", timeoutMs: 10_000 });
    assert.equal(done.details.exitCode, 0, text(done));
  });

  await t.test("stop interrupts and closes the pane", async () => {
    await run({ action: "start", name: "sleepy", command: "sleep 100" });
    const stopped = await run({ action: "stop", name: "sleepy" });
    assert.match(text(stopped), /Stopped sleepy/);
    const list = await run({ action: "list" });
    assert.doesNotMatch(text(list), /sleepy/);
  });

  await t.test("stop on a shell at its prompt does not wait on Ctrl-C", async () => {
    await run({ action: "start", name: "prompt" });
    await run({ action: "wait", name: "prompt", pattern: "\\S", regex: true, timeoutMs: 15_000 });
    // A prompt has nothing to interrupt. Sending Ctrl-C would close it as
    // "did not end on Ctrl-C" after the grace period, so the message is the check.
    const r = await run({ action: "stop", name: "prompt" });
    assert.match(text(r), /^Stopped prompt\./, text(r));
  });

  await t.test("panes started outside term are addressable by label", async () => {
    const created = JSON.parse(
      (
        await execCommand(
          "rex",
          [
            "run",
            "--focus=false",
            "--keep-open",
            "--label",
            "outside-term",
            "--json",
            "--",
            "sh",
            "-c",
            "echo OUTSIDE; sleep 30",
          ],
          "/tmp",
        )
      ).stdout,
    );
    const blockId = created.block_ids[0];
    t.after(() => execCommand("rex", ["block", "close", blockId], "/tmp"));
    const r = await run({
      action: "wait",
      name: "outside-term",
      pattern: "OUTSIDE",
      timeoutMs: 10_000,
    });
    assert.equal(r.details.matched, true, text(r));
  });

  await t.test("exits arrive from the event stream, not the 2 s safety net", async () => {
    await run({ action: "start", name: "quick", command: "sleep 0.7; exit 5" });
    const started = Date.now();
    const r = await run({ action: "wait", name: "quick", timeoutMs: 20_000 });
    const elapsed = Date.now() - started;
    assert.equal(r.details.exitCode, 5, text(r));
    // The status check runs every 2 s, so a polled exit could not be this fast.
    assert.ok(elapsed < 1500, `exit took ${elapsed} ms, which suggests polling`);
    const idle = Date.now();
    const loiter = await run({ action: "start", name: "loiter", command: "sleep 100" });
    assert.ok(!loiter.isError, text(loiter));
    const timedOut = await run({ action: "wait", name: "loiter", timeoutMs: 400 });
    assert.ok(Date.now() - idle < 1500, text(timedOut));
    assert.equal(timedOut.details.timedOut, true, text(timedOut));
    await run({ action: "stop", name: "loiter" });
  });

  await t.test("missing panes are reported", async () => {
    await run({ action: "start", name: "gone", command: "sleep 100" });
    const list = text(await run({ action: "list" }));
    const blockId = /gone\t(\S+)/.exec(list)![1];
    await execCommand("rex", ["block", "close", blockId], "/tmp");
    const r = await run({ action: "read", name: "gone" });
    assert.equal(r.details.missing, true, text(r));
  });
});
