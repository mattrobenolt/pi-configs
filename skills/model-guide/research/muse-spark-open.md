# Muse Spark Open — evidence brief

Status: 2026-12-01. pi route: `fireworks/accounts/fireworks/models/muse-spark-open`
(catalog entry, serverless, `anthropic-messages`, probed live 2026-12-01). 1,048,576 ctx,
131K max out, text+image in, tools yes. $1.25 / $0.15 cached / $4.25 per 1M; Priority
$1.875 / $0.225 / $6.375. Runs on US-only capacity with the 50% US premium waived.
Thinking ladder `low/medium/high/xhigh`, no `off` and no `max`; default `xhigh`.

## What it is

Meta Superintelligence Labs, released 2026-10-15. 816B total / 42B active MoE (8 of 256
experts), hybrid attention that repeats three 2,048-token sliding-window layers per
full-attention layer, 202,048 vocab, 1M context. Natively multimodal input
(text + image + video + audio), text output. BF16 reference weights plus an NVFP4
derivative; the HF repo is gated behind a license form. **Muse Model License** — free to
use, fine-tune, and redistribute; requires "Built with Muse Spark Open" attribution and a
separate Meta agreement if a >$20M-revenue Model-as-a-Service business ships it. Meta
claims no ownership of outputs. This is a different model from Muse Glimmer 30B (the
2026-08-12 local-always-on release) and from the proprietary Muse Spark 1.3 — do not
transfer either one's scores.

## Vendor claims & methodology

Meta's card runs xhigh (effort 512), temp/top_p 1.0, top_k off, and mixes its own runs,
benchmark-provider results, and other vendors' self-reports. Headline rows: AA index
**39** (cited as v4.3, sourced 2026-10-07), DeepSWE 1.1 **60**, SWE-Atlas-QnA 58,
Terminal-Bench 2.1 **76.4**, HLE with tools 61.0, HLE-Diamond 26.1, GPQA-D 89.0,
SciCode 58.5, MCP-Atlas 89.2, JobBench 61.8, OSWorld 80.4, GDPval-AA 1401, Toolathlon
72.8, StrongREJECT 0.5. Meta positions it against open-weights peers only, where it loses
DeepSWE to GLM 5.3 (67) and K3 (68), TB 2.1 to both (83.9 / 85.0), and GPQA to both.

Two framing traps. The AA 39 is a v4.3 citation; AA has re-based several times since, so it is not
comparable to any current cell in the guide. And TB 2.1 76.4 is not evidence of agentic
reliability — AA's Terminal-Bench **4.1** read is 8.1%, which is the number that matters
for this guide's use case.

## Neutral evals

Artificial Analysis, v5.0.2, xhigh: **Intelligence Index 25** (#17 of 35 in class),
$1.77 per index task, 203 tok/s, 5.5 min/task, 90.6M output tokens (concise vs the 107M
median — not a token furnace). Same-version anchor: K3.1 Pro reads 47 on v5.0.2 at
$3.68/task, so the 22-point gap is not a version artifact.

| Eval | Score | Read |
|---|---:|---|
| Terminal-Bench 4.1 | **8.1%** | disqualifying for agentic coding |
| FrontierCode-AA 2.0 | 7.6% | same story on the other hard coding row |
| FrontierCode 1.1 | 27.6% | mid-low |
| AutomationBench-AA | 49.7% | mid |
| GDPval-AA v2.1 | 1401 Elo | well below Qwen3.8-Max (1739 in the guide's read) |
| AA-Omniscience | 42.0% correct / 72% non-hallucination | 28% hallucinate-when-wrong — not a verifier |
| GPQA Diamond | 89.0% | strong |
| MMMU-Pro | 81% | strong vision |
| SciCode | 58.4% | strong |
| HLE-Diamond | 26.3% | mid |
| AA-LCR | 78.3% | long-context reasoning holds up |
| AA-PersonalityBench | Conviction 30, Warmth 93, Imagination 96 | soft, warm, low-conviction voice |

AA's page records "no publicly available API" at its read, so nothing above was run
through Fireworks' serving path.

## Local evals (our pi harness, 2026-12-01)

`evals/model-duel`, xhigh, 1 rep: **5/5 on the runnable routine tasks, 2/2 on the hard
pack** (`ts-lease-fencing`, `ts-manifest-merge`). The two Zig tasks failed along with
the DeepSeek control because `zig` is not on PATH in this environment — an eval-pack
defect, not a model result (see the eval README note).

The bill is the problem. On the five routine tasks all three models ran, Muse cost
**$0.243 ($0.049/run)** against DeepSeek's $0.0235 ($0.0047/run) and Ultramarine's
$0.0173 ($0.0035/run) — 10x the default's cost per accepted task for an identical 5/5.
It is also token-heavy exactly where the guide cares: 18.3K output tokens and $0.134 on
one `ts-manifest-merge` run.

## Behavioral properties

Capability is real, just not on this guide's axis. Vision and document understanding are
the strongest rows (MMMU-Pro 81, and it passed the `vision-slug-bug` probe 1/1 at 36s).
No long-horizon failure shape can be read from this pack: the two Zig tasks never
compiled, so whatever it wrote there is ungraded. Low Conviction 30 against Warmth 93
in AA-PersonalityBench suggests a hedging voice on judgment calls — do not put it on an
architecture/review seat.

## Pros

Open weights with a permissive-enough license; 1M context with clean long-context reads
(AA-LCR 78.3); strong vision (MMMU-Pro 81) and science (GPQA 89, SciCode 58.4);
US-only serverless capacity with no premium; Priority tier available; concise output
per AA.

## Cons

Terminal-Bench 4.1 8.1% and FrontierCode-AA 2.0 7.6% — it is not a coding agent, which
its own tagline ("built for coding and agentic work") claims. AA 25 sits 8 points below
DeepSeek's v5.0.1 33 (DeepSeek has no v5.0.2 re-read yet) and 22 below K3.1 Pro's 47 on
the same v5.0.2 board. Local parity at ~10x the default's cost. Pricing is mid-pack for
open weights ($1.40/$4.40 for GLM 5.3, $2/$10 for K3.1 Pro) but the value is not:
same passes, ten times the bill. 28%
hallucinate-when-wrong rules out verification. 816B weights mean "open" is a licensing
fact, not a deployment option (NVFP4 still needs a cluster, not this Mac).

## Verdict

**No seat.** Not a coding agent despite the marketing, not cheap enough for the flash
tier, and its two best rows (vision and science knowledge) are already covered by
DeepSeek and K3.1 Pro at lower per-task cost. Keep the catalog entry for re-checks and
for one untested niche: sending multimodal work to a US-only-resident open checkpoint.
Re-check if AA's TB4 and FrontierCode rows climb out of single digits or Meta ships a
checkpoint update.
