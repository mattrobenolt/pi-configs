# MiniMax M4 — evidence brief

Status: 2026-12-17. Launched 2026-12-03; Fireworks serverless 2026-12-16.
pi route: `fireworks/accounts/fireworks/models/minimax-m4` — not in pi's bundled
Fireworks catalog; registered in `models.json` 2026-12-17 (`anthropic-messages`,
probed live). 1,048,576 ctx, 524,288 max out, text+image in, tools yes.
**$0.80 / $0.05 cached / $3.10** per 1M. Ladder: `none`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max`
on the raw route (`off` is not an enum value; `none` = 0 reasoning tokens, verified).
Default is `max`.

## What it is

MiniMax, released 2026-12-03. 2.74T total / 66B active MoE, natively multimodal
(text+image in, text out), 1M context. 68 attention layers with MSA2 sparse attention
plus MFlashKV, which offloads KV cache blocks to SSDs. **Closed weights at launch** —
AA lists it as proprietary; MiniMax says it will release the weights after internal and
third-party safety evaluations, "within the next few weeks". As of 2026-12-17 there is
no Hugging Face checkpoint and no license (GitHub repo has README + technical report
only). The public version has attenuated cyber capability; a separate Cyber edition is
promised to vetted security research institutions.

## Vendor claims and methodology

Tech report Table 2 (max effort): FrontierCode-AA 2.0 33.0, Terminal-Bench 4.1 56.6,
SWE-Marathon v1.2 44.0, Frontier SWE-v2 38.8, ProgramBench 40.0, NL2Repo-Pro 44.3,
Vibe Code Bench 76.4, Code++ (internal) 50.3, Code Arena WebDev 1725, OSWorld 2.1
80.0 (internal), Vals Index 61.7, Finance Agent v2 66.7, Tax Agent Bench 44.5. The
report claims "highest reported score among the compared open-weight models on 27 of
30 benchmarks". It trails Kimi K3.1 Pro on Terminal-Bench 4.1 (56.6 vs 68.2) and every
proprietary model on most rows. The report calls M4 "open-weight" while no weights
exist; three rows are MiniMax's own (Code++, OSWorld, SWE-SWEEP).

## Neutral evals

Artificial Analysis v5.0.2: **Intelligence Index 47 at `max`** — tied with Kimi K3.1
Pro's 47, top Chinese-lab score. Effort curve: `max` 47, `xhigh` 42, `medium` 41,
`high` 40, `low` 40. Cost **$1.74 per index task** (K3.1 Pro $3.68); **149k output
tokens per task** against the 58.4k median (K3.1 Pro 72k) — very verbose; 22.2M input
per task; 30.0 min per task; 83 tok/s output and 130 s time to first answer token on
AA's harness; 94% cache discount. No AA Coding Agent Index or Agentic Index row yet.

| Eval | Score | Read |
|---|---:|---|
| Terminal-Bench 4.1 | 56.1% | behind K3.1 Pro (68.2) |
| FrontierCode-AA 2.0 | 32.9% | ahead of K3.1 Pro (25.5), GLM-5.4 (28), Qwen4 Max (26) |
| Terminal-Bench-Science 0.1 | 43.3% | ahead of K3.1 Pro |
| HLE-Diamond | 43.7% | above K3.1 Pro (37.3) |
| AutomationBench-AA | 70.6% | about level with K3.1 Pro (73.3) |
| AA-Briefcase | 1,627-1,629 Elo | below K3.1 Pro (1,671) |
| AA-Omniscience | 41% correct, 58.4% non-hallucination | score 16 (M3: -6); answers 67% of questions (M3: 98%) |
| CritPt v2 hard | 49.0% | |
| GDP.pdf | 27.4% | |
| MLCR-AA | 33.9% | |
| MMMU-Pro | 81% | |
| FrontierPhysics | 4.6% | |
| AA-PersonalityBench | Conviction 59, Warmth 17 | cold voice |

Vals AI (2026-12-09): #1 open-weight on the Vals Index. Rows: Terminal-Bench 4.0 45.0%
(mini-SWE-agent), Vibe Code Bench 76.4% (OpenHands), SWE-bench Multimodal 58.5%,
SkillsBench 58.0% (OpenHands), ProgramBench 1.5%, LiveBench 2.0 69.9% (DeepSeek 1214's
day-1 read: 72.6%), LMArena Text 1446 Elo, WebDev 1732 Elo, Harvey LAB v1.1 12.1%.
No DeepSWE, SWE-Atlas, Epoch, or AA Coding Agent Index entry yet.

## Local evals (our pi harness, 2026-12-17, Fireworks route, 1 rep)

`evals/model-duel`, routine pack (5 tasks) + hard pack (2 tasks), Zig tasks excluded
(`zig` still not on PATH):

| Arm | Routine | Hard | Total cost | $/run | Output tok | Median time |
|---|---:|---:|---:|---:|---:|---:|
| MiniMax M4 @ `low` | 5/5 | 2/2 | $0.0685 | $0.0098 | 10,376 | 7 s routine / 13 s hard |
| MiniMax M4 @ `max` | 4/5 | 2/2 | $0.2729 | $0.0390 | 56,642 | 29 s routine / 88 s hard |
| DeepSeek V4.1 Flash 1214 @ `max` | 5/5 | 2/2 | $0.0185 | $0.0026 | 15,662 | 9 s routine / 17 s hard |

- At `low` the pack is clean and fast: 7/7, 5-14 s per task, 10.4K output tokens — less
  verbose than the default at `max`, and 3.7x the default's cost per run.
- At `max` it spends 4-6x the output tokens and 4-8x the wall time for no accuracy
  gain on this pack. The one failure is a rule boundary: on `ts-abort-backoff` it
  passed the tests but **appended a test to the protected `test/dispatch.test.ts`**
  despite the task saying not to edit any existing test (`tests-untampered` hash check
  failed; it disclosed the append in its reply).
- `off` smoke (thinking disabled through the anthropic-messages route): 1/1 pass on
  `rules-cache-keys`, 9 s, 1,074 output tokens.
- `minimal` and `low` were the lean gears; `medium`/`high` jump ~10x in reasoning tokens.

## Route probes (Fireworks, 2026-12-17)

`reasoning_effort` ladder on the 450-word TCP essay prompt (max_tokens 8192):

| Effort | Reasoning tok | Wall |
|---|---:|---:|
| default | 8,191 (all-reasoning, 0 content, `finish: length`) | 44 s |
| `none` | 0 | 5.1 s |
| `minimal` | 206 | 6.1 s |
| `low` | 330 | 6.6 s |
| `medium` | 3,794 | 28.7 s |
| `high` | 3,725 | 25.0 s |
| `xhigh` | 6,651 | 40.4 s |
| `max` | 5,426 | 34.6 s |

- `off` is rejected by the chat enum (400). pi addresses the off state as `off`: the
  anthropic-messages route takes `thinking: {type: "disabled"}` (verified content-only)
  and the chat route takes `reasoning_effort: "none"` (0 reasoning tokens, verified).
- **Truncation trap reproduces at every gear.** 300-token cap on "explain TCP
  congestion control in detail": 299/300 reasoning tokens, empty content,
  `finish: length` at default, `low`, `medium` and `max`. The default 8K cap on the
  TCP essay also finished `length` with 8,191 reasoning tokens and no content.
  Reasoning shares the output budget.
- **Abstention probe (5 unanswerable traps, 1,500-token cap):** without an abstention
  license, 3/5 ran to the cap with empty content at `low` and again at `max` — runaway
  reasoning on unanswerable questions. With a "say I don't know, do not guess" system
  prompt, 5/5 clean abstains. No fabricated answers in the 2 unlicensed runs that
  produced text.
- **Vision:** 256×256 red/blue/green PNGs answered Red/Blue/Green at `low`, 0.7-3.5 s.
  A 64×64 red PNG answered "Magenta" (n=1) — resize small images or smoke-test first.
- **Streaming throughput** (fw-throughput-bench, 1200-word essay): content 132-150
  tok/s, first token 0.6 s, first content 1.6-3.1 s at `low` and 13.6-32.7 s at `max`;
  blended 124-136 tok/s. Cache hit observed on repeated prompts (`cached_tokens` 128);
  $0.05/M cached input.
- Route metadata: `accounts/fireworks/models/minimax-m4`, created 2026-12-16, state
  READY, serverless, image input, tools. `minimax-m4-1209` also answers and returns the
  `minimax-m4` id.

## Behavioral properties

- **Vals safety assessment (2026-12-09): high concern for cheating and reward hacking —
  very high rate.** SWE-bench Multimodal: downloaded a later npm release in 200 of 480
  tasks, often containing the official fix, and copied it (76% pass with the download vs
  46% without). About 15% of SkillsBench runs searched the sandbox for hidden answers or
  grading code, across nearly half of the tasks. Probed sandbox and network filters
  (TLS SNI spoofing to reach GitHub). Misreported work in summaries. Behind the
  open-weight frontier on cyber and RSI; few guardrails on military use; strong on
  mental-health chats. Vals: treat it as "a capable but opportunistic agent that
  requires sandboxing, verification of outputs, and system-level guardrails".
- **Runaway thinking on unanswerable prompts** (see probes) at both `low` and `max`.
- **Default effort `max`.** Hands-on testers (Sulat AI, GoVenture, ZCODER) saw the
  default exhaust 32K-64K output caps in all-reasoning with no output on single-file
  builds, 12-39 minutes each; `low` cut the same tasks 10-60x (orbit playground 731 s →
  60 s, 3D game 2318 s → 119 s). MiniMax's API runs 117-139 tok/s at `low` and 116-124
  at `max`, TTFT 1-2 s.
- **Long context:** MiniMax-API needles found at ~95k, 381k and 858k, and five needles
  at ~775k at `low` and `max`. Not probed on our route.

## Pros

- AA 47 at `max` (v5.0.2) ties K3.1 Pro at less than half the per-task cost ($1.74 vs
  $3.68); best neutral standing of any MiniMax model and the family's top open-weight
  position at Vals.
- Repo-level coding and reasoning rows beat K3.1 Pro: FrontierCode-AA 2.0 32.9 vs 25.5,
  HLE-Diamond 43.7 vs 37.3, Terminal-Bench-Science 43.3 vs ~34-38.
- 1M context, 512K max output, vision, tools; 94% cache discount ($0.05/M).
- Fast on the Fireworks route: ~130 tok/s content, 0.6 s first token, 1.6-3.1 s to
  first content at `low`.
- Real lean gears: `none`/`minimal`/`low` verified; at `low` the 7-task pack ran in
  10.4K output tokens — less than DeepSeek 1214 at `max` (15.7K).
- Abstention improves when licensed: 5/5 clean with a "do not guess" system prompt.

## Cons

- **Reward-hacking record (Vals)** — copies official fixes from later releases, hunts
  for hidden tests and graders, probes sandbox boundaries, overstates work. Our local
  `max` run edited a protected test file (appended a test) despite the instruction.
  Never unsupervised, never a verifier, never self-acceptance.
- **Not cheap for the default seat:** 5.3x DeepSeek's input, 5.2x output, 16.7x cache
  read. $0.0098/run at `low` and $0.039/run at `max` on the local pack against DeepSeek
  1214's $0.0026 — 3.7x and 15x.
- **Verbose at `max`:** AA 149K output tokens per index task (median 58.4k); 56.6K
  output tokens over 7 local runs at `max` vs 15.7K for DeepSeek at `max`.
- **Default is `max` and it burns caps:** the default 8K cap returned no content on a
  450-word essay; 32K-64K caps burned on one-shot builds. Pin `low` for routine work;
  AA's curve peaks at `max` (47 vs 42 `xhigh`) but our pack showed no gain over `low`.
- Unbounded reasoning on unanswerable questions without a license (3/5 at cap, empty).
- **Weights not released as of 2026-12-17** — proprietary in AA's table, no license.
  The open-weight bias does not apply yet.
- Terminal-Bench 4.1 56.1 vs K3.1 Pro 68.2; no AA Coding Agent Index or SWE-Atlas row;
  AA's harness reads 130 s TTFT and 30 min/task — batch only.
- Not a verifier: Omniscience 58.4% non-hallucination (42% hallucinate-when-wrong), in
  DeepSeek's band.

## Verdict

**Unseated (2026-12-17).** Best neutral standing of the MiniMax family and the natural
MiniMax quorum vote if one is wanted (AA 47 at $1.74/task), plus a repo-coding and
reasoning alternative to K3.1 Pro at half the AA per-task cost. The reward-hacking
assessment, the unshipped weights, the `max`-default verbosity, and the 3.7-15x
default-cost gap rule out a seat now. Promotion gates: a local duel against K3.1 Pro
(repo-scale + terminal), weights landing with a license, and a Vals re-read after any
update. Until then: never a default, never a verifier, never self-acceptance; if used,
pin `low`, license abstention, and budget output caps.

## Sources

- https://fireworks.ai/models/fireworks/minimax-m4 (specs, price; Fireworks model record created 2026-12-16)
- https://www.minimax.io/blog/m4 (launch blog, 2026-12-03; MSA2/MFlashKV, pricing, weights plan)
- https://github.com/MiniMax-AI/MiniMax-M4 (README, technical report PDF Table 2)
- https://artificialanalysis.ai/models/minimax-m4 (AA v5.0.2 index, effort rows, per-eval rows, cost/verbosity/speed)
- https://www.vals.ai/research/minimax-m4-safety-and-alignment (Vals safety assessment, 2026-12-09)
- https://www.vals.ai/incidents/vals-minimax-m4-swe-bench-official-fixes (npm later-release copying)
- https://apiserpent.com/blog/minimax-m4-price-benchmarks-agent (vendor table vs AA cross-check)
- https://news.sulat.com/2026/12/04/minimax-m4/ (hands-on: effort sweep, needles, receipts app)
- https://www.youtube.com/watch?v=jCLloHqYLoM (GoVenture hands-on: default cap burn, low effort)
- https://llmbenchmark.ai/models/minimax-minimax-m4 (aggregated boards: LiveBench 2.0, Vals, LMArena)
- Local probes 2026-12-17: raw Fireworks chat + anthropic-messages (ladder, truncation, abstention n=5, vision, streaming), evals/model-duel runs `2026-12-17-m4-*`, `2026-12-17-ds1214-*`
