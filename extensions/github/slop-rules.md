# The slop gate

Every write the GitHub tools send passes through `slop.ts` before it leaves the
process. The gate either refuses the write or holds it for a second read; the
request is not made until the model responds.

Three layers run in order:

1. **Lexical checks.** No model, no network: stock phrases, emoji, template
   residue, placeholders, plus the `prose_audit` assistant-register rules.
2. **Model checks** (`JEV_CHECKS`). Yes/no questions asked of
   `typesafe/jev-latest`, batched into one call per text, each with its own
   threshold.
3. **A second read** for any text over 200 words: the model restates it in
   about half the words, and the author sees both versions.

The gate hooks `GitHubClient.request`, so a new action or endpoint cannot skip
it. An unknown write endpoint that carries a `body` still gets the comment
rules.

**Quality only.** There are no timeouts, token budgets, retry ladders, or pinned
models. The checks run on the session model for as long as it needs. A check
that cannot run blocks the write instead of passing it; `/slop-gate off` is the
escape hatch when a provider is down.

`/slop-gate` shows the state, `/slop-gate off` mutes it for the session, and
`/slop-gate log` lists this session's verdicts. Every verdict also appends to
`~/.pi/agent/slop-gate.jsonl` with each check's probability: thresholds move
from that file, not from memory.

## Adding a check

This file is meant to grow. The loop for one new rule:

1. Add an entry to `JEV_CHECKS` (question, threshold, fix, note) or
   `LEXICAL_CHECKS` (pattern, detail, surfaces) in `slop.ts`.
2. Add at least one good text and one bad text to `slop-fixtures.json`.
3. `node scripts/slop-calibration.ts --fixtures` — every fixture must agree.
4. `node scripts/slop-calibration.ts` — read the human rows. A check that fires
   on human text is a finding against the check, not against the human.
5. Write the measured numbers into the entry's `note` and the table below.

The question wording is load-bearing. Drew's production phrasing scores a
canned "You're absolutely right! Great catch…" at 0.39; the wording here scores
it at 0.70, and both leave terse engineering prose under 0.20. Re-run the
fixtures after any wording change.

## Model checks

| id               | fires when | measured                                            |
| ---------------- | ---------- | --------------------------------------------------- |
| `slop`           | ≥ 0.40     | human max 0.29 over 161 texts; template bots 0.27+  |
| `ci-prophecy`    | ≥ 0.85     | predictions 0.95-0.99; human max 0.63               |
| `praise`         | ≥ 0.85     | crafted praise 0.89-0.98; human max 0.49            |
| `says-something` | ≤ 0.25     | non-answers 0.05-0.06; terse real replies 0.50-0.79 |
| `self-narration` | ≥ 0.70     | 2/161 human at 0.50, none at 0.70                   |

`solution-first` implements "an issue describes the problem, the PR describes the
fix". The question is not "does it mention a fix" — Matt's own issues carry
acceptance criteria and they pass — it is "could a reader implement from this
without understanding the problem". Measured against 47 real issue bodies:
none fire; the highest is 0.75, an issue that already names the fields it wants.
Four synthetic solutions-only issues score 0.88-0.89.

`why` is the "what, not why" check, and it only applies to bodies. It catches a
description that narrates the mechanics and never says what is wrong today,
what requirement changed, or what was measured. It does not catch a shallow
reason: exosphere-zig#700's first body said it was "replacing the listener-level
metric with a branch-attributed one" and scored 0.11, because that is a purpose
clause even though it explains nothing. Bodies with no motivation at all are
what this rule is for; the 4 human hits are mattrobenolt #234 and #453,
joemiller #25, and mble #24, each of which states no reason.

`slop` applies to titles as well; the rest need prose. `ci-prophecy` exists
because models love to say what CI is going to do instead of running it;
`ci-recap` is the other half, the body that repeats the run afterwards.

The first wording asked about per-suite pass and skip counts, and it missed
pgbouncerctl#463: "**Verified.** On the rebased head: `just test` 778, `just
lint`, `just fmt`, `just shellcheck`" scored 0.30. Four commands and one count
read as "says the tests pass". The question now covers the command list itself,
and #463 scores 0.90 offline and 0.92 in the live tool. It costs 24 of 106 human
bodies, up from 20; every one of them lists commands. A one-line outcome still
scores 0.05, and the accepted #700 rewrite 0.04.
`says-something` is inverted on purpose: the question is positive, and a low
probability means the text adds nothing.

## Lexical checks

| id               | fires on                                                                                                               | surfaces      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------- |
| `placeholder`    | `<your-org>`, `[insert …]`, `TODO`, `TBD`, `lorem ipsum`                                                               | all           |
| `generated-by`   | `Generated by` / `Generated with`                                                                                      | all           |
| `html-comment`   | `<!--`                                                                                                                 | comments only |
| `details-block`  | `<details>`                                                                                                            | comments only |
| `checkbox-list`  | `- [ ]` / `- [x]`                                                                                                      | comments only |
| `invitation`     | `let me know`, `happy to`, `want me to`, `feel free to`, `should I`, `shall I`, `I can also`                           | all           |
| `meta-narration` | `let me walk you through`, `here's what I found`, `I dug into`, `quick summary`, `to summarize`, `in summary`, `TL;DR` | all           |
| `emoji`          | two or more, or one at the start or end                                                                                | all           |
| `title-budget`   | over 90 characters                                                                                                     | titles        |
| `assistant-*`    | `prose_audit` canned-register rules                                                                                    | all           |

Templates are exempt on pull request bodies on purpose: real bodies in this
corpus carry `<!-- PCI template -->` and `<details>` blocks by house
convention.

`stack-narration` and `stack-section` come from a body that said "Stacked on
#699 in stack #690" while GitHub's stack panel already showed it. The claim is
redundant when the PR is in a stack and false when it is not, so the body does
not get to make it. Cost: 8 of 106 human bodies fire, all of them mattrobenolt's
and mble's own stack notes ("stacks on #40", "in stack #685", "**Stack**").
Matt asked for the rule knowing that; the message says how to fix it. "The call
stack on the reader thread" does not fire.

`template-shape` is the changelog detector, and it is structural because every
model question about packaging failed: "headings and bullets the content does
not need" scored 0.40 on a real offender and 0.43 on a human body. The shape
does separate. Measured across 106 human bodies: 2 fire, both agent-shaped
(`Part of HZ-1043` templates). A flat list of four bold findings passes, which
is correct — the shape that fails is the two-level tree. This rule is a hard
block, not a second read: replanning a changelog body into prose is the fix,
and a resend of the same text does not clear it.

## The second read

`prose_audit` scores the live body of planetscale/handoff#41 at 0/100, and that
body is 497 words for an 11-file dependency bump. Every attempt to measure
verbosity instead of judging it failed:

| method                                     | handoff#41               | mattrobenolt's tight bodies |
| ------------------------------------------ | ------------------------ | --------------------------- |
| words                                      | 497 (his p90)            | 262-642                     |
| words per changed line                     | 1.12 (human median 1.42) | 0.14-34                     |
| jev `verbose`, diff in state               | 0.70                     | 0.66, 0.64, 0.61            |
| jev `simpler`, per paragraph               | 0.55-0.81                | 0.66-0.82                   |
| jev "does this paragraph restate the diff" | 143 words                | 151 words on one body       |
| faithful compression, "keep every fact"    | 16% shorter              | 8-23% shorter               |

The model cannot decide "longer than the reviewer needs" because it does not
know what the reviewer needs. So the gate does not decide. Over 200 words it
rewrites the body under an editorial standard and shows both:

1. One sentence: what changed, in what component.
2. Why it is wanted. If the original does not say, the section is omitted — the
   rewrite never invents a reason and never announces the absence.
3. Behaviour change, risk, or tradeoff, before any walkthrough.
4. Only decisions the diff cannot show.
5. One sentence of validation, no command lists or per-suite counts.

It deletes stack narration, file-by-file mechanics, and renames. The author
either posts the rewrite or sends their own text again; a retry with the same
text (whitespace ignored) goes through.

Measured through the live tool on the three bodies that prompted this, before →
after: handoff#41 497 → 164 words, handoff#43 529 → 175, exosphere-zig#700
287 → 111. Each draft passes every check (no deterministic hits, `ci-recap`
0.01-0.04, `why` 0.09-0.24), where the originals failed `ci-recap` and two of
them also failed the template and stack rules. Four of Matt's own bodies
rewritten as a control (169-528 words): all four stay clean, none gained a
check failure.

Cost: 72 of 106 real human bodies are over 200 words (median 294), so the hold
is common. It is a hold, not a rejection.

### The draft is not a copy

It took a local `#257` and rendered it as `rustls/rustls#257` in one real case,
so the message never calls it the same content. `draftFidelity` compares issue
references and URLs (listed when dropped or invented) and counts identifiers and
numbers the shorter body leaves out, so the author checks the differences
instead of trusting the rewrite.

Now it uses the session model with no timeout and no output cap: `maxTokens` is
omitted, so pi uses the model's own limit. A model that ignores "no thinking"
is slow, not broken. If it returns nothing, the write is blocked with the reason
and nothing is sent.

## Steals from `~/code/mi`

`mi`'s style gate has been through this calibration already. Taken:

- The `says_something`, `self_narration`, and `human_voice` wording, verbatim
  where it applied.
- The `second read`/force-after-rejection shape: reject once, logging the
  override.
- `~/.pi/agent/slop-gate.jsonl` mirrors `mi.judgement`: every answer and length
  is stored so thresholds move from data.
- A fixture replay (`slop-fixtures.json`) with pass/fail counts, like the lane's
  18-good/4-bad replay.

Rejected, with measurements:

- **`test_scoreboard`** ("187 pass, 2 fail") is right for chat and wrong here:
  in a pull request body, test totals are evidence. Matt's own "254 in the tls
  build and 196 with 57 skipped" is the model's idea of a scoreboard (0.91) and
  it is exactly the fact a reviewer wants. 37 of 161 human texts trip it.
- **`human_voice`** does not separate on GitHub text: Matt's median is 0.71 and
  the crafted slop samples sit at 0.49-0.75.
- **`offers_work`** as a model question fires on 6 of 161 human texts at 0.70.
  The lexical `invitation` list catches all four crafted offers with no human
  hits, so the model version adds nothing.
- **`over_explained`** is a length cutoff in disguise. `mi` logs it without
  blocking for the same reason this gate cannot use a word count.

Other measured dead ends:

- **`lead`** ("does the first sentence make the point") fires below 0.35 on 29
  of 86 of Matt's own comments, because he opens with "Valid catch. Fixed in
  `7f10b12`."
- **`echo`** ("does the reply restate the comment") scored 0.03-0.79 across four
  parroting replies.
- **`concrete`** ("does the body name a file, command, or number") never fires
  on real bodies: minimum 0.91 across 108.
- **`warrant`** ("does the body say why the change is needed") flags 12 of 108
  real bodies, including good ones that open with "Records #35".

## Known false positives

- The assistant `response-wrapper` rule fires on "I have rewritten…" when a
  human is describing their own edit. One hit in 161 texts.
- `says-something` flags "bugbot run", a command posted as a comment.

Both cost one rewrite or one `/slop-gate off`.
