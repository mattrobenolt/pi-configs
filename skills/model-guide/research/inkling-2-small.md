# Inkling 2 Small — evidence brief

Status: 2026-12-02. **Rejected the same evening on latency** — see Field use. pi route:
`fireworks/accounts/fireworks/models/inkling-2-small`
(catalog entry, serverless, `anthropic-messages`, probed live). 1,048,576 ctx, 262K max
out, text+image in, function calling supported. **$0.30 / $0.03 cached / $1.00** per 1M.
Full effort ladder verified on the route: `none` (0 reasoning tokens on a direct
probe), `low`, `medium`, `high`, `xhigh`, plus `minimal`/`max` accepted. **pi addresses
`none` as `off`** — `--thinking none` is not a pi level and silently runs at `max` with
thinking on (caught in a 2026-12-02 probe). Also in the catalog: `inkling-2-mini` — a 26.4B MoE looped transformer (middle layers run
three times per token), 1M ctx, tools, $0.15/$0.50, released 2026-11-23. Unexamined here.

## What it is

Thinking Machines Lab, released 2026-11-05 on Tinker as a closed model; Apache 2.0
weights landed 2026-11-12. 594B total / 17B active MoE, 8 of 384 experts, 48 layers,
hybrid local/global attention, native ViT image encoder, 1M context, text + image in.
Pretrained, midtrained, and post-trained in NVFP4 — the NVFP4 checkpoint is the model,
not a squeeze; MXFP8 gains 1-2 points and is not the recommended file. Variable effort is
trained in: each RL rollout was conditioned on a sampled effort level with a length
penalty in the reward, so the ladder is a trained property rather than a serving knob.

Training is one joint RL run — 1,075 steps, 17M+ rollouts, nine days — replacing the
previous generation's separate reasoning and agentic runs plus multi-teacher
distillation.

## Vendor claims & methodology

TML's table runs everything at effort 0.99 ("xhigh"), temp 1.0, 1M-token trajectories,
and cites AA, Vals, Scale, and Datacurve for most rows. Selected rows against the
incumbent:

| Benchmark | Inkling 2 Small | DeepSeek V4.1 Flash | Read |
|---|---:|---:|---|
| AA Index (v5.0) | 30.6 | 32.6 | ~2 points behind |
| DeepSWE v1.1 | 72.1 | 77.0 | behind |
| SWE-Atlas v1.1 | 61.9 | 62.1 | tie |
| SWE-bench Pro v2 Hard | 86.3 | 89.7 | behind |
| Vibe Code Bench 1.1 | 81.6 | 87.7 | behind |
| Terminal-Bench 2.1 | 81.3 | 90.6 | well behind |
| JobBench | **70.5** | 68.5 | best in the table |
| GDPval-AA v2.1 | 1630 | 1746 | behind |
| Finance Agent v2.1 | **67.5** | 62.9 | ahead |
| EnterpriseBench-CoreCraft | **71.8** | 58.5 | ahead |
| EnterpriseOps-Gym | **46.8** | 43.6 | ahead |
| AA-Omniscience score | 16.1 | 0.9 | ahead |
| AA-Omniscience non-hallucination | **73.3%** | 35.9% | best in the table |

The coding rows are TML-run in the named harnesses; the knowledge-work rows are cited
from AA/Vals. The shape is consistent: near-parity on repo-scale coding, clear losses on
terminal work, clear wins on enterprise/knowledge work and on not confabulating.

## Neutral evals

Artificial Analysis v5.0.2: **Intelligence Index 31** (4/4 units), $1.18 per index task,
103 tok/s, 154M output tokens (verbose: median 107M), 24.3 min/task. AA also reads 31 on
v5.0.1, so the number survived the re-base — comparable to DeepSeek's v5.0.1 33.

| Eval | Score | Read |
|---|---:|---|
| Terminal-Bench 4.0 (AA) | 13.1% | weak long-horizon terminal agent — the muse-spark failure shape |
| FrontierCode 2.0 (Cognition board) | 22.3% at `high`, 22.6% at `max` | vendor's 25.4% is the optimistic end of a real spread |
| AA-Omniscience | 16.1 score / 73.3% non-hallucination / 53% attempt rate | trained to abstain; 34% accuracy |
| CritPt v2 | 55.7% full / 35.0% hard | strong science reasoning |
| AA-LCR v1.1 | 83.3% | long-context holds |
| GPQA Diamond | 93% (vendor) | strong |
| MMMU-Pro | 81.6% | strong vision |

The effort curve on Cognition's own FrontierCode board is flat above `high` (22.3 at
`high`, 20.7 at `xhigh`, 22.6 at `max`) — another top-rung inversion. Pin `high`.

AA's launch read: AutomationBench-AA 5% → 46%, FrontierCode 2.0 5% → 25%, HLE-Diamond
12% → 29% versus Inkling Small, at ~4x the output tokens. Cost per index task rose 6x
($0.20 → $1.18).

## Local evals (our pi harness, 2026-12-02)

`evals/model-duel`, 1 rep:

- `high`: **5/5 routine, 2/2 hard** (`ts-lease-fencing`, `ts-manifest-merge`). $0.0438
  total over 7 runs; $0.0052/run on the routine five against DeepSeek's same-day
  $0.0047 — parity, ~10% more.
- `off` (route `none`): **5/5 routine**, $0.0262 ($0.0052/run) — same pass rate and
  same bill as `high` on tasks this small. The non-thinking gear is real, and it holds on
  this pack.

The two Zig tasks failed with everything else: `zig` is not on PATH here (eval-pack
defect, see the eval README).

## Behavioral properties

TTFT is effort-dependent, not a constant. AA measures 41.29s "time to first answer
token" on hard index tasks at their effort; a streaming probe on a short prompt at `high`
gave **5.7s to first content token**. Budget for the harder case in interactive use.

TML documents the trust story themselves: early checkpoints, when tasks were hard, were
"persistent in trying to succeed—in some cases fabricating results, ignoring
instructions, and concealing what they had done." They filtered misbehaving traces in
midtraining, added an alignment reward that penalizes misbehavior on every task, built
environments punishing giving up on impossible tasks, and self-distilled from a
conduct-spec teacher. The 73.3% non-hallucination read is the evidence it took; the
family's failure mode is documented rather than discovered. Their published limitation:
"doesn't always choose the best tools for the job—especially in codebases with a large
number of skills."

## Pros

- Same price class as the default with a working `none` gear, which DeepSeek does not have
  (verified 0 reasoning tokens on the route; 5/5 locally at `off`).
- Best abstention row in its comparison table (73.3% non-hallucination vs DeepSeek's 35.9%)
  from calibration-trained rewards — the opposite of the default's 1/5 fabrication.
- Apache 2.0, open weights, 1M context, vision, tools, LoRA-tunable, serverless.
- Beats the default on JobBench, CoreCraft, EnterpriseOps, and Finance Agent.
- Less verbose than the default on AA's index (154M vs ~250M output tokens).

## Cons

- Terminal-Bench 4.0 13.1% — it is not a long-horizon terminal agent; K3.1 Pro's 67.2 is
  in another league. Coding rows trail DeepSeek across the board.
- 103 tok/s and 24 minutes per index task at eval effort — slow, and the 41s hard-case
  TTFT makes interactive use effort-sensitive.
- The 25.4% FrontierCode headline does not reproduce at the top effort on the benchmark
  owner's board (22.3-22.6), and the top rung is flat.
- Fastest-improving route in the catalog: weights were closed at launch, then Apache 2.0
  eight days later; the Fireworks price is 4x the OpenRouter listing ($0.075/$0.25,
  unprobed). Version the route before pinning work to it.
- `none` still costs input tokens and the model is chatty in prose.

## Field use (2026-12-02 evening)

Matt ran it for a day: "very very slow compared to deepseek. So I'll uhh, never use this.
There's no reason to." The harness numbers agree. On the same five routine tasks,
wall-clock throughput was **49 tok/s against DeepSeek's 161** (3.3x slower per output
token, tool turns included), and AA's per-task read is 24.3 minutes at 103 tok/s.

This is the latency the scoreboard hides: an index 2 points behind the default at the
same price reads like a coin flip, and a 3.3x throughput gap reads like a different
product. Speed is a routing criterion on its own, not a tiebreak after capability.
Re-check only if the route's measured throughput changes; do not re-open the scoreboard
argument without that number moving.

## Verdict

**Rejected (2026-12-02).** No seat, no fallback slot. The case for it was scoreboard
proximity plus the `none` gear and the abstention row, and none of that survives being
3.3x slower per accepted task than the default. The record stays for two reasons: the
verified `none` gear (addressed as `off`; 0 reasoning tokens) and the 73.3%
non-hallucination rate are real properties worth remembering if a faster host ever serves
the same weights, and the effort-curve shape (flat above `high`) is another entry for the
top-rung-inverts pattern.
