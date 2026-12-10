import assert from "node:assert/strict";
import test from "node:test";

import {
  JEV_CHECKS,
  RECONSIDER_MIN_WORDS,
  draftFidelity,
  templateShape,
  SLOP_PROBABILITY_THRESHOLD,
  checkFires,
  TITLE_CHAR_BUDGET,
  createSlopGate,
  deterministicHits,
  formatBlockMessage,
  outboundFields,
  type OutboundRequest,
  type ProseField,
} from "./slop.ts";

const writing = (text: string): string => `${text} `;
const words = (count: number, word = "word"): string =>
  Array.from({ length: count }, () => word).join(" ");

function field(surface: ProseField["surface"], text: string): ProseField {
  return { label: surface, surface, text };
}

function request(overrides: Partial<OutboundRequest>): OutboundRequest {
  return { method: "POST", endpoint: "/repos/o/r/pulls", body: {}, ...overrides };
}

test("outboundFields reads the pull request create payload", () => {
  const fields = outboundFields("POST", "/repos/o/r/pulls", {
    title: "Fix the reaper deadline",
    body: "The deadline moved.",
    head: "fix",
    base: "main",
  });
  assert.deepEqual(
    fields.map((entry) => [entry.surface, entry.label, entry.text]),
    [
      ["pr-title", "pr title", "Fix the reaper deadline"],
      ["pr-body", "pr body", "The deadline moved."],
    ],
  );
});

test("outboundFields reads a review and its inline comments", () => {
  const fields = outboundFields("POST", "/repos/o/r/pulls/12/reviews", {
    body: "Two findings.",
    event: "COMMENT",
    comments: [
      { path: "a.ts", body: "This leaks.", line: 4 },
      { path: "b.ts", body: "This double-frees.", line: 9 },
    ],
  });
  assert.deepEqual(
    fields.map((entry) => entry.label),
    ["review body", "inline comment 1", "inline comment 2"],
  );
});

test("outboundFields maps the remaining write endpoints", () => {
  const cases: Array<[OutboundRequest["method"], string, ProseField["surface"]]> = [
    ["POST", "/repos/o/r/pulls/12/comments", "inline"],
    ["POST", "/repos/o/r/pulls/12/comments/34/replies", "inline"],
    ["PATCH", "/repos/o/r/pulls/comments/34", "inline"],
    ["PUT", "/repos/o/r/pulls/12/reviews/34", "review"],
    ["POST", "/repos/o/r/issues", "issue-body"],
    ["PATCH", "/repos/o/r/issues/12", "issue-body"],
    ["POST", "/repos/o/r/issues/12/comments", "comment"],
    ["PATCH", "/repos/o/r/issues/comments/34", "comment"],
  ];
  for (const [method, endpoint, surface] of cases) {
    const fields = outboundFields(method, endpoint, { body: "text" });
    assert.equal(fields.length, 1, `${method} ${endpoint}`);
    assert.equal(fields[0]?.surface, surface, `${method} ${endpoint}`);
  }
});

test("outboundFields ignores reads, non-prose writes, and empty bodies", () => {
  assert.deepEqual(outboundFields("GET", "/repos/o/r/pulls/12", { body: "ignored" }), []);
  assert.deepEqual(outboundFields("DELETE", "/repos/o/r/pulls/comments/34", { body: "x" }), []);
  assert.deepEqual(outboundFields("PATCH", "/repos/o/r/pulls/12", { state: "closed" }), []);
  assert.deepEqual(outboundFields("POST", "/repos/o/r/issues/12/labels", { labels: ["bug"] }), []);
  assert.deepEqual(
    outboundFields("POST", "/repos/o/r/pulls", { title: "x", body: "   " }).map(
      (entry) => entry.surface,
    ),
    ["pr-title"],
  );
});

test("an unknown write still gates a prose body instead of letting it through", () => {
  const fields = outboundFields("POST", "/repos/o/r/some-new-endpoint", { body: "hello" });
  assert.equal(fields.length, 1);
  assert.equal(fields[0]?.text, "hello");
});

test("length alone never blocks", () => {
  // Matt's own bodies reach 642 words and his comments 373. Nothing here
  // rejects length; verbosity is a judgment, so the gate asks for one.
  assert.deepEqual(deterministicHits(field("pr-body", words(900))), []);
  assert.deepEqual(deterministicHits(field("comment", words(900))), []);
});

test("the title budget is characters, not words", () => {
  assert.deepEqual(deterministicHits(field("pr-title", "x".repeat(TITLE_CHAR_BUDGET))), []);
  const [hit] = deterministicHits(field("pr-title", "x".repeat(TITLE_CHAR_BUDGET + 1)));
  assert.equal(hit?.rule, "title-budget");
});

test("emoji at an edge or repeated is blocked, inline emoji is not", () => {
  assert.equal(deterministicHits(field("comment", "Merged ✅"))[0]?.rule, "emoji");
  assert.equal(deterministicHits(field("comment", "🎉 Nice work"))[0]?.rule, "emoji");
  assert.equal(deterministicHits(field("comment", "Done ✅ 🚀"))[0]?.rule, "emoji");
  assert.deepEqual(
    deterministicHits(field("comment", "Drew picked this up (👀 on 4c573c3) and stalled.")),
    [],
  );
});

test("template scaffolding is blocked in comments but left in bodies", () => {
  const body = "<!-- PCI-scoped repo -->\nThe reaper reads the deadline at close time.";
  assert.deepEqual(
    deterministicHits(field("pr-body", body)).filter((hit) => hit.rule === "html-comment"),
    [],
  );
  assert.equal(
    deterministicHits(field("comment", "<!-- generated -->\nLooks fine")).some(
      (hit) => hit.rule === "html-comment",
    ),
    true,
  );
  assert.equal(
    deterministicHits(field("inline", "- [x] checked the tests")).some(
      (hit) => hit.rule === "checkbox-list",
    ),
    true,
  );
  assert.equal(
    deterministicHits(field("comment", "_Generated by [Drew](https://x)")).some(
      (hit) => hit.rule === "generated-by",
    ),
    true,
  );
});

test("canned assistant register is blocked by the prose audit rules", () => {
  const hits = deterministicHits(
    field(
      "comment",
      writing(
        "You're absolutely right! Great catch. I've updated the code to use the buffered writer, which should resolve the double-flush issue you pointed out. Thanks for the detailed review!",
      ),
    ),
  );
  assert.ok(
    hits.some((hit) => hit.rule.startsWith("assistant-")),
    JSON.stringify(hits),
  );
});

test("checkFires handles both directions", () => {
  const above = JEV_CHECKS.find((check) => check.id === "praise");
  const below = JEV_CHECKS.find((check) => check.id === "says-something");
  assert.ok(above && below);
  assert.equal(checkFires(above, 0.85), true);
  assert.equal(checkFires(above, 0.84), false);
  assert.equal(checkFires(below, 0.25), true);
  assert.equal(checkFires(below, 0.26), false);
});

test("every check id is unique and has a note", () => {
  const ids = JEV_CHECKS.map((check) => check.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const check of JEV_CHECKS) {
    assert.ok(check.note.length > 20, `${check.id} needs a calibration note`);
    assert.ok(check.question.instructions.length > 40, `${check.id} needs a question`);
  }
});

test("the modeled checks fire independently", async () => {
  const cases: Array<[Record<string, number>, string]> = [
    [{ slop: 0.9 }, "slop"],
    [{ praise: 0.95 }, "praise"],
    [{ "ci-prophecy": 0.97 }, "ci-prophecy"],
    [{ "self-narration": 0.9 }, "self-narration"],
    [{ "says-something": 0.05 }, "says-something"],
    [{ why: 0.95 }, "why"],
    [{ "ci-recap": 0.95 }, "ci-recap"],
  ];
  for (const [answers, expected] of cases) {
    const gate = createSlopGate({ classify: async () => answers });
    await assert.rejects(
      gate.check(request({ body: { body: "a body long enough to be judged" } })),
      new RegExp(`- ${expected}:`),
      `${expected} should fire for ${JSON.stringify(answers)}`,
    );
  }
});

test("a non-answer is rejected by the inverted check", async () => {
  const gate = createSlopGate({ classify: async () => ({ "says-something": 0.06 }) });
  await assert.rejects(
    gate.check(request({ body: { body: "I'll take a look at that and get back to you." } })),
    /probability 0\.06, fires at 0\.25 or below/,
  );
});

test("the lexical checks catch invitations and narration", () => {
  const invitation = deterministicHits(
    field("comment", "Let me know if you want me to split this into two PRs."),
  );
  assert.equal(invitation[0]?.rule, "invitation");
  const narration = deterministicHits(
    field("comment", "Let me walk you through the investigation."),
  );
  assert.equal(narration[0]?.rule, "meta-narration");
  const phrase = deterministicHits(field("comment", "Happy to adjust the naming if you prefer."));
  assert.equal(phrase[0]?.rule, "invitation");
});

test("the lexical checks leave a terse technical reply alone", () => {
  const samples = [
    "Fixed in `a1b2c3d`. The deadline now comes from close time.",
    "That is a race, not a timeout: `reaper.ts:88` reads the deadline after it closed.",
    "Approved. The reopen path re-reads the deadline, which is the bug from #441.",
  ];
  for (const sample of samples)
    assert.deepEqual(deterministicHits(field("comment", sample)), [], sample);
});

test("stack membership narration is blocked", () => {
  const cases = [
    "Stacked on #699 in stack #690, this replaces the listener-level metric.",
    "This PR stacks on #40 for the flake fix.",
    "Part of stack #690. Adds the metric.",
    "Based on #688, reusing the plumbing from #689.",
  ];
  for (const sample of cases) {
    assert.equal(deterministicHits(field("pr-body", sample))[0]?.rule, "stack-narration", sample);
  }
  // Real prose about a call stack is not a stack claim.
  assert.deepEqual(
    deterministicHits(field("pr-body", "The call stack on the reader thread overflows at 4 KiB.")),
    [],
  );
});

test("a Stack section is blocked on a body", () => {
  const section = "**Stack**\n\n- #688\n- #689\n\nAdds the metric.";
  assert.equal(deterministicHits(field("pr-body", section))[0]?.rule, "stack-section");
});

test("the changelog template shape is blocked", () => {
  const changelog = [
    "## Summary",
    "",
    "- **First thing:** it changed in `a.ts`.",
    "  - Sub-detail about `a.ts`.",
    "  - Another sub-detail.",
    "- **Second thing:** it changed in `b.ts`.",
    "  - Sub-detail about `b.ts`.",
  ].join("\n");
  const shape = templateShape(changelog);
  assert.equal(shape.bold, 2);
  assert.equal(shape.nested, 3);
  assert.ok(shape.bulletShare > 0.75);
  assert.equal(
    deterministicHits(field("pr-body", changelog)).some((hit) => hit.rule === "template-shape"),
    true,
  );
});

test("a flat list of findings is not the template shape", () => {
  const findings = [
    "The `\\q` quoting has three failure modes:",
    "",
    '- **A double quote in the name.** `%q` writes `\\"`, and pgbouncer ends the name there.',
    "- **A name of control characters.** Each becomes a four-character escape, so a 63-byte name passes.",
    "- **Which users are listed.** That stays with `get_auth_all`.",
    "- **A secret over the limit.** Quoting cannot fix that, so it still stops the load.",
  ].join("\n");
  assert.equal(templateShape(findings).nested, 0);
  assert.deepEqual(deterministicHits(field("pr-body", findings)), []);
});

test("terse engineering prose survives the deterministic layer", () => {
  const samples = [
    "`pool.ts:44` reaps on `lastBorrow + idleTimeout`, so a query still running past the idle window gets its socket closed mid-flight. Stamp `lastActiveAt` before the await instead.",
    "Valid catch. Fixed in `7f10b12`. The baseline side now keeps `ps_id`.",
    "No, `idleTimeout` is per-connection, not per-pool, so lowering it to 1s would still leave the slow query unreaped.",
  ];
  for (const sample of samples) {
    assert.deepEqual(deterministicHits(field("comment", sample)), [], sample);
  }
});

test("a decision answer at the threshold blocks the request", async () => {
  const calls: string[] = [];
  const gate = createSlopGate({
    classify: async (text) => {
      calls.push(text);
      return { slop: SLOP_PROBABILITY_THRESHOLD };
    },
  });
  await assert.rejects(
    gate.check(request({ body: { title: "t", body: "LGTM! Nice work on this one." } })),
    (error: Error) => {
      assert.match(error.message, /slop gate blocked this write/);
      assert.match(error.message, /Nothing was sent to GitHub/);
      assert.match(error.message, /probability 0\.40, fires at 0\.40 or above/);
      return true;
    },
  );
  // The title gets the slop question as well; the other checks need prose.
  assert.deepEqual(calls, ["t", "LGTM! Nice work on this one."]);
});

test("a low decision answer passes, and a title only gets the slop question", async () => {
  const calls: string[] = [];
  const gate = createSlopGate({
    classify: async (text) => {
      calls.push(text);
      return { slop: 0.1, praise: 0.2 };
    },
  });
  const verdict = await gate.audit(
    request({ body: { title: "reaper: read the deadline at close", body: "`reaper.ts` moved." } }),
  );
  assert.equal(verdict.ok, true);
  assert.equal(verdict.probability, 0.1);
  assert.deepEqual(calls, ["reaper: read the deadline at close", "`reaper.ts` moved."]);
});

test("a classifier failure blocks instead of passing the write", async () => {
  const gate = createSlopGate({
    classify: async () => {
      throw new Error("classifier stopped: error");
    },
  });
  const verdict = await gate.audit(
    request({ body: { body: "The reaper reads the deadline at close." } }),
  );
  assert.equal(verdict.ok, false);
  assert.equal(verdict.hits[0]?.rule, "check-failed");
  assert.match(verdict.hits[0]?.detail ?? "", /classifier stopped: error/);
  assert.match(verdict.hits[0]?.detail ?? "", /slop-gate off/);
});

test("deterministic rules still block when the classifier is down", async () => {
  const gate = createSlopGate({
    classify: async () => {
      throw new Error("no provider");
    },
  });
  await assert.rejects(
    gate.check(request({ body: { body: "You're absolutely right! Great catch." } })),
    /assistant-agreement/,
  );
});

test("a long body gets a second read with the shorter draft attached", async () => {
  const draft = words(120, "short");
  const gate = createSlopGate({
    shrink: async () => draft,
  });
  await assert.rejects(
    gate.check(request({ body: { body: words(RECONSIDER_MIN_WORDS + 40) } })),
    (error: Error) => {
      assert.match(error.message, /held this write for a second read/);
      assert.match(error.message, /second-read: pr body: 240 words\. A shorter draft in 120 words/);
      assert.ok(error.message.includes(draft), "the shorter draft is in the message");
      assert.match(error.message, /send this exact text again if the extra words/);
      return true;
    },
  );
});

test("the solution-first check only applies to issue bodies", async () => {
  const gate = createSlopGate({ classify: async () => ({ "solution-first": 0.95 }) });
  const issue = await gate.audit(
    request({
      endpoint: "/repos/o/r/issues",
      body: { title: "t", body: "Cache the token in a map." },
    }),
  );
  assert.equal(
    issue.hits.some((hit) => hit.rule === "solution-first"),
    true,
  );
  const pull = await gate.audit(
    request({
      endpoint: "/repos/o/r/pulls",
      body: { title: "t", body: "Cache the token in a map." },
    }),
  );
  assert.equal(
    pull.hits.some((hit) => hit.rule === "solution-first"),
    false,
  );
});

test("the why check only applies to bodies", async () => {
  const gate = createSlopGate({ classify: async () => ({ why: 0.95 }) });
  // A comment has no diff to contrast with; the question does not apply.
  const verdict = await gate.audit(
    request({ endpoint: "/repos/o/r/issues/1/comments", body: { body: "Fixed in `a1b2c3d`." } }),
  );
  assert.equal(
    verdict.hits.some((hit) => hit.rule === "why"),
    false,
  );
});

test("a long title does not use up the second read", async () => {
  const calls: string[] = [];
  const gate = createSlopGate({
    shrink: async (text) => {
      calls.push(text);
      return words(Math.floor(text.trim().split(/\s+/u).length / 2), "short");
    },
  });
  await assert.rejects(
    gate.check(request({ body: { title: "t", body: words(RECONSIDER_MIN_WORDS + 20) } })),
    /second read/,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.startsWith("word word"), true);
});

test("a draft that rewrites a local reference into another repository is flagged", () => {
  const original = "Fixes the same bug as #257: the reaper drops the deadline.";
  const draft = "Fixes the same bug as rustls/rustls#257: the reaper drops the deadline.";
  const fidelity = draftFidelity(original, draft);
  assert.deepEqual(fidelity.missing, ["#257"]);
  assert.deepEqual(fidelity.added, ["rustls/rustls#257"]);
});

test("a draft that drops a code span or a number is counted, not listed", () => {
  const original = "`reaper.ts:88` reads the deadline after 3 attempts failed.";
  const draft = "The reaper reads the deadline after several attempts failed.";
  const fidelity = draftFidelity(original, draft);
  // Identifiers and numbers are the price of a shorter body; they are counted
  // so the author checks them, not treated as a broken promise.
  assert.deepEqual(fidelity.missing, []);
  assert.equal(fidelity.droppedDetails, 2);
});

test("dropping a stack reference is not reported as drift", () => {
  const original = "Fixes the reaper. Stacked on #40 for the flake fix.";
  const draft = "Fixes the reaper.";
  assert.deepEqual(draftFidelity(original, draft), { missing: [], added: [], droppedDetails: 0 });
});

test("a faithful draft reports nothing", () => {
  const original = "`reaper.ts:88` reads the deadline; see #257 and https://example.com/x.";
  const draft = "`reaper.ts:88` reads the deadline (#257, https://example.com/x).";
  assert.deepEqual(draftFidelity(original, draft), { missing: [], added: [], droppedDetails: 0 });
});

test("the second-read message reports the drift", async () => {
  const gate = createSlopGate({ shrink: async () => words(100, "short") + " #257" });
  await assert.rejects(
    gate.check(request({ body: { body: `${words(RECONSIDER_MIN_WORDS + 10)} and 42 tests.` } })),
    (error: Error) => {
      assert.match(error.message, /not a faithful copy/);
      assert.match(error.message, /invents “#257”/);
      assert.match(error.message, /leaves out \d+ identifiers? or numbers?/);
      return true;
    },
  );
});

test("the same text goes through on the second attempt", async () => {
  let calls = 0;
  const gate = createSlopGate({
    shrink: async (text) => {
      calls += 1;
      return words(Math.floor(text.trim().split(/\s+/u).length / 2), "short");
    },
  });
  const body = words(RECONSIDER_MIN_WORDS + 10);
  await assert.rejects(gate.check(request({ body: { body } })), /second read/);
  await gate.check(request({ body: { body } }));
  assert.equal(calls, 1);
});

test("whitespace differences do not defeat the second attempt", async () => {
  const gate = createSlopGate({ shrink: async () => words(100, "short") });
  const body = words(RECONSIDER_MIN_WORDS + 10);
  await assert.rejects(gate.check(request({ body: { body } })), /second read/);
  await gate.check(request({ body: { body: `  ${body.replace(/ /g, "  ")}  ` } }));
});

test("a different body gets its own second read", async () => {
  let calls = 0;
  const gate = createSlopGate({
    shrink: async () => {
      calls += 1;
      return words(100, "short");
    },
  });
  await assert.rejects(gate.check(request({ body: { body: words(240) } })), /second read/);
  await gate.check(request({ body: { body: words(240) } }));
  await assert.rejects(gate.check(request({ body: { body: words(241) } })), /second read/);
  assert.equal(calls, 2);
});

test("short text is never sent for a second read", async () => {
  let calls = 0;
  const gate = createSlopGate({
    shrink: async () => {
      calls += 1;
      return words(10);
    },
  });
  await gate.check(request({ body: { body: words(RECONSIDER_MIN_WORDS - 1) } }));
  assert.equal(calls, 0);
});

test("a draft that is not shorter at all is not worth a second read", async () => {
  const gate = createSlopGate({
    shrink: async (text) => words(text.trim().split(/\s+/u).length),
  });
  const verdict = await gate.audit(request({ body: { body: words(300) } }));
  assert.equal(verdict.ok, true);
});

test("a draft that saves five percent is still shown", async () => {
  const gate = createSlopGate({
    shrink: async (text) => words(Math.floor(text.trim().split(/\s+/u).length * 0.9)),
  });
  const verdict = await gate.audit(request({ body: { body: words(300) } }));
  // Measured reductions run 8-23% even on text the author calls tight, so the
  // gate asks for the comparison instead of guessing.
  assert.equal(verdict.ok, false);
  assert.equal(verdict.hits[0]?.rule, "second-read");
});

test("a failing shrinker blocks instead of passing the write", async () => {
  const gate = createSlopGate({
    shrink: async () => {
      throw new Error("model unavailable");
    },
  });
  const verdict = await gate.audit(request({ body: { body: words(300) } }));
  assert.equal(verdict.ok, false);
  assert.equal(verdict.hits[0]?.rule, "second-read-failed");
  assert.match(verdict.hits[0]?.detail ?? "", /model unavailable/);
});

test("every long field gets a second read", async () => {
  let calls = 0;
  const gate = createSlopGate({
    shrink: async () => {
      calls += 1;
      return words(50);
    },
  });
  await gate.audit(
    request({
      endpoint: "/repos/o/r/pulls/12/reviews",
      body: {
        body: words(300, "review"),
        comments: [{ body: words(300, "first") }, { body: words(300, "second") }],
      },
    }),
  );
  assert.equal(calls, 3);
});

test("the session toggle skips both layers", async () => {
  let calls = 0;
  const gate = createSlopGate({
    classify: async () => {
      calls += 1;
      return { slop: 0.99 };
    },
    enabled: () => false,
  });
  await gate.check(request({ body: { body: words(RECONSIDER_MIN_WORDS + 10) } }));
  assert.equal(calls, 0);
});

test("every field is classified", async () => {
  let calls = 0;
  const gate = createSlopGate({
    classify: async () => {
      calls += 1;
      return { slop: 0.01 };
    },
  });
  await gate.audit(
    request({
      endpoint: "/repos/o/r/pulls/12/reviews",
      body: {
        body: "review",
        comments: Array.from({ length: 9 }, (_, index) => ({ body: `finding ${index}` })),
      },
    }),
  );
  assert.equal(calls, 10);
});

test("the block message names every field and rule", () => {
  const message = formatBlockMessage({
    ok: false,
    fields: [field("pr-body", "x"), field("pr-title", "y")],
    hits: [
      {
        rule: "second-read",
        detail: "pr body: 497 words. The same content in 240 words",
        draft: "short draft",
      },
      { rule: "slop", detail: "pr body: slop probability 0.78 of 1.00" },
    ],
    decisionSkipped: "no decision model",
  });
  assert.match(message, /2 fields checked: pr-body, pr-title/);
  assert.match(message, /- second-read: pr body: 497 words/);
  assert.match(message, /short draft/);
  assert.match(message, /held this write for a second read/);
  assert.match(message, /The side model did not run: no decision model/);
  assert.match(message, /Either post the shorter version/);
});
