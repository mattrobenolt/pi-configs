# Ultramarine 1 Flash — evidence brief

Status: 2026-12-01. pi route: `fireworks/accounts/fireworks/models/ultramarine-1-flash-us`
(catalog entry, `anthropic-messages`, probed live 2026-12-01). 1,040K ctx, 131K max out,
text+image in. $0.15 / $0.03 cached / $0.50 per 1M. Thinking ladder `low/high/max` —
inherited from the GLM base. Serverless in practice; the model object still carries
`supportsServerless: false` on top of a public Fireworks deployment, so trust the live
route over the metadata. Function calling is **officially unsupported** (Fireworks model
page), yet works through pi's tool path — see Behavioral properties.

## What it is

Paper Instruments, released 2026-10-14. Not a new model: a LoRA (rank 64, alpha 64) on
**`zai-org/GLM-5.3-Flash`**, covering KDA and sparse-attention projections, dense MLPs,
shared experts, and routed experts. 320B total / 18B active, 1M context, multimodal
input, trained at a 131K window with 250-turn agent trajectories. Training is CISPO with
a modified two-policy objective plus rollout routing replay, over purely synthetic
environments: 4 domains (finance, law, consulting, operations), 19 practice areas, 88
environment types, rubric-graded deliverables. The team is reported at five people and
~$300K of post-training.

Note the base: Matt rejected GLM 5.3 Flash for the default seat on 2026-11-04
("specifically terrible"). That rejection was about day-to-day coding, and this
fine-tune does not contradict it — it is worse than its base on both coding rows PI
itself reports.

## Vendor claims & methodology

PI's Table 8, all models at their highest reasoning setting, all numbers self-run unless
marked otherwise:

| Benchmark | Ultramarine | GLM 5.3 Flash (base) | Fable 5 | DeepSeek V4.1 Flash |
|---|---:|---:|---:|---:|
| JobBench | **62.9** | 56.3 | 57.4 | 60.4 |
| PI Knowledge Work (internal) | **59.3** | 52.0 | 57.8 | 47.9 |
| FrontierFinance | **53.3** | 50.7 | 49.2 | 46.0 |
| AutomationBench | 50.2 | 48.8 | 46.2 | **51.3** |
| DiligenceBench (PI's own) | 50.6 | 48.2 | **52.9** | 50.3 |
| APEX-Agents 1.1 | 57.0 | 52.8 | **63.6** | 39.5 |
| Terminal-Bench 2.1 | 83.2 | **84.3** | 84.3 | 90.6 |
| DeepSWE 1.1 | 61.5 | **63.4** | 69.9 | 74.2 |

Headline cost claim: **$0.13/task** on PI Knowledge Work against Fable 5 at $8.19,
GPT-5.6 Sol at $2.09, Opus 5.5 at $6.96, and GPT-6 Sol at $1.26.

The methodology caveats are load-bearing. Two of the six knowledge-work rows are PI's own
benchmarks, judged by a model PI chose (GPT-5.6 Terra on the internal suite, GPT-5.5 on
DiligenceBench), and Ultramarine was trained on the same four domains with the same rubric
grading — the 59.3 vs 57.8 headline is a home-game comparison. Comparators come from
mixed sources (leaderboard, vendor self-report, and PI's own runs) within the same table.
The largest single gap runs against the model: APEX-Agents 1.1, −6.6 to Fable 5, on a
harness PI did not write.

## Neutral evals

**None.** Artificial Analysis has no entry; BenchLM lists it tracked-unranked; no
independent reproduction exists as of 2026-12-01. PI's own support case is a claimed
r = 0.81 correlation between its internal suite and the AA Intelligence Index across 24
runs — a correlation between rankings, not an audit, and one that says nothing about
whether a model trained on those domains is advantaged on them. Its one honest
independent anchor is that it beats its base model on all six knowledge-work rows
(+4.1 mean, +7.3 on the internal suite, +1.4 on AutomationBench) while generating 6.5%
fewer output tokens.

## Local evals (our pi harness, 2026-12-01)

`evals/model-duel`, `max`, 1 rep: **5/5 on the runnable routine tasks, 2/2 on the hard
pack** — same pass profile as Muse Spark Open and the DeepSeek control. The two Zig
tasks failed for everyone: `zig` is not on PATH in this environment (eval-pack defect,
see the eval README note), so they carry no signal.

Cost across 9 runs: **$0.057 total**, and **$0.0035/run on the five routine tasks** —
cheaper than DeepSeek V4.1 Flash's $0.0047 on the identical five-task run the same day,
and the lowest per-accepted-task cost recorded here since DeepSeek's own August read. It
thinks more to get there (16 turns / 19 tools on `ts-lease-fencing` vs Muse's 14/19 at
8x the price) and stays modest on tokens: 5.5K output on the hardest hard-pack task.

## Behavioral properties

Tools work through the `anthropic-messages` path despite the "function calling: not
supported" label — 6 to 25 tool calls per run, all four editing tasks completed. Treat
that as undocumented behavior on a route that can change without notice; anything
load-bearing needs a probe on the day it runs. Vision works (`vision-slug-bug` passed
1/1, 25s), which is expected from the GLM 5.3 Flash base. Nothing yet on abstention or
hallucination — do not seat it as a verifier on spec, and note the base model's family is
under-review for exactly that. Since the whole model is a LoRA add-on over a hosted base,
it inherits base-model churn: a GLM 5.3 Flash update or a dropped deployment removes it.

## Pros

Cheapest per accepted task measured here ($0.0035/run, under the default's same-day
$0.0047) at parity on the local packs;
1M context, vision, and serverless on a real route; genuinely better than its base on
every knowledge-work row the vendor reports; deliverable-shaped work (Excel, decks,
Word) is the one thing this guide has no measured local pack for.

## Cons

Zero independent evaluation. The headline comparison is against PI's own rubric-graded
suite on the domains it trained on. Worse than its base on both coding rows, and the base
is already rejected for coding. Function calling unsupported by the vendor and only
working by accident of routing. A LoRA on a moving hosted base — no independent version
control.

## Verdict

**Unseated challenger for the knowledge-work niche, not a coding model.** The guide
routes GDPval-class document work to Qwen3.8-Max on an unverified vendor claim; this is a
cheaper claim in the same shape ($0.13/task vs Sol's $2.09) with better-constructed
evidence about its own base. Before any routing: build one local deliverable pack
(a memo, a spreadsheet, a slide deck graded blind) and duel it against Qwen3.8-Max and
DeepSeek. Until then it stays a cheap curiosity. Re-check if AA ever scores it, or if PI
publishes the internal suite.
