# GPT-6.2 Sol / GPT-6.2 Astra — evidence brief

OpenAI, released 2026-11-17. Both are in the pi catalog and in Codex, so the subscription quota covers them. This supersedes the guide's 2026-12-08 note that called them "catalog-present, unexamined" — they launched three weeks earlier and AA measured both on launch day.

Pricing is the least interesting thing here and the most changed: **Astra drops 20%** to `$8/$40` with cached input cut 60% (`$1.00` → `$0.40`), and **Sol is unchanged** at `$2/$10` / `$0.10` cached. Healthcare twins (`-healthcare`, 1.05M ctx) ship at the same rates.

## What changed relative to 6.1 / 6

- **Sol** gains 2 index points at unchanged price (57 vs 55) and is faster (63 tok/s, 40.4K output tokens per index task — 30% below the median).
- **Astra** gains 5 points (62 vs 57) at a 20% lower token price. It is now the #1 model on AA's board by a hair (62.2), with Neon at 61.5.
- Both land on most of AA's cost-per-task and output-token Pareto frontiers.

## Vendor claims and methodology

From `openai.com/index/introducing-gpt-6-2-astra-sol/`:

- Agents' Last Exam new high: +5.2 over GPT-6 Astra "at less than a third of the cost", and "5.5 points ahead of Claude Fable 5.2 at just 5% of the cost". The footnote matters: Fable's ALE row excludes nine tasks that used a fallback model.
- Terminal-Bench-Science 0.1 new high, +9 points over GPT-6 Astra, "best model in the world for scientists". AA confirms the direction (78.1%, the highest measured).
- Vals Science Index first at 68.44%.
- Harvey LAB-AA v1.1 state of the art, "more than doubling Claude Fable 5.2's pass rate at about one-sixth the cost".
- Internal GDPval v2: Astra +6.2 points over 6 Astra on 22% fewer output tokens; Sol +5.3.
- AA-3D first at 1,318 Elo; AA-Robotics 79.
- FrontierCode 2.0: Astra 46.2%, Sol within 0.5 points "at about one-fifth the cost" (both at max).

Two methodology flags. First, the benchmark table is explicitly run "with cybersecurity safeguards and classifiers disabled", so those rows describe a model you cannot call. Second, every headline is per-task cost against a competitor scored at a different effort rung or with tasks excluded — the same trick as every launch this year.

## Neutral evals

Artificial Analysis, v5.0.2 board:

| Effort | Astra idx | Astra cost/task | Sol idx | Sol cost/task | Sol time/task |
| --- | ---: | ---: | ---: | ---: | ---: |
| `low` | 46 | $0.66 | 41 | $0.18 | 1.6 min |
| `medium` | 57 | $1.62 | 52 | $0.41 | 3.6 min |
| `high` | 60 | $2.07 | 55 | $0.56 | 5.4 min |
| `xhigh` | **62** | $2.52 | 56 | $0.65 | 6.3 min |
| `max` | 62 | $4.00 | **57** | $1.01 | 10.6 min |

Astra's `xhigh` equals its `max` at 63% of the cost. Sol's ladder is monotone but `max` buys +1 for +55% over `xhigh`.

Per-benchmark against the models these actually compete with:

| Row | 6.2 Astra (max) | 6.2 Sol (max) | Neon (xhigh) | Read |
| --- | ---: | ---: | ---: | --- |
| Terminal-Bench 4.1 | 64.6% (66.2 at `xhigh`) | 60.1% | 65.2% | Neon still ahead; Astra's `xhigh` row is the best of the three |
| FrontierCode-AA 2.0 | 45.4% (49.0 at `xhigh`) | 44.4% | 44.4% | Astra `xhigh` is the top measured row |
| Terminal-Bench-Science 0.1 | **78.1%** | 67.6% | 70.0% | new high, above Mythos 5.2's 74.6 |
| CritPt v2 (hard) | 71.5% | 62.5% | 60.5% | Astra closes the gap Carbon had |
| AA-Omniscience | 50 | 40 | 55 | Neon still the best answerer |
| AutomationBench-AA | 77.2% | 71.3% | 79.3% | Neon leads |
| AA-Briefcase v1.1 | 1641 | 1611 | 1697 | Neon leads |
| HLE-Diamond | 72.2% | 64.0% | 71.3% | Astra slightly ahead |
| GDP.pdf | 29.8% | 30.0% | 28.0% (`high`: 33.4) | flat everywhere |

AA's own summary of the launch leads with what did *not* improve:

- **Coding agent index: no gain.** Astra is flat with GPT-6 Astra; **Sol drops 3 points** against 6.1 Sol. AA attributes Sol's drop to a 14-point fall in SWE-Atlas-QnA-AA, where it omits key facts more often than its predecessor.
- **Hallucination at max effort: Astra 59%, Sol 55%** on AA-Omniscience. These are deliberately hard questions, so it is not a chat-rate number — but it is the family's fabricate-and-proceed prior showing up on a neutral board, and it rules both models out as verifiers.
- **Speed:** Astra runs 38 tok/s with a 225 s time-to-first-answer-token at `max` (69 s at `xhigh`). It is a batch model.
- **Legal is weak:** Vals ranks Astra 7th and Sol 9th overall, but on Legal Research Astra is 30th and Sol 52nd; on HLAB, 11th and 21st. They make nearly twice the tool calls of their predecessors and write shorter answers.

Epoch AI's pre-launch review: Astra scores 174 on the Epoch Capabilities Index, tying Fable 5.2, but on Epoch's own real-world research tasks it "barely improved over GPT-6 Astra", missed the central question on simpler projects and "spun its wheels trying to fix things". ARC-AGI-3 is the clearest harness warning of the year: Astra scores 70.3% under the standard harness and 99.8% under the provider adapter.

## Route and behavioral properties

- Five effort levels, reasoning always on, no `off`. `low` is the gateway default for Astra — pin it, same as 6 Astra.
- Both are on the Codex quota on our access; list prices govern only API overflow. The >272K price cliff still applies (2x input, 1.5x output above 272K), and pi's 272K cap still protects long context.
- Ultrafast is a 3x-rate mode through 2027-02-28 and 6x after — do not route to it by accident.
- Cache-write billing exists ($2.50 Sol, $10 Astra); prefix discipline matters more than on 6.1.

## Pros

- Sol: +2 index at identical price, faster, 30% more token-efficient than the median. Free upgrade wherever the work is knowledge-heavy.
- Astra: +5 index for 20% less money, cache reads 60% cheaper, and the highest TB-Science and FrontierCode rows measured. On the subscription route the price cut costs nothing — it is quota either way.
- Astra `xhigh` is a genuine peak: same score as `max` at 63% of the per-task cost.

## Cons

- **Coding did not improve.** Astra flat, Sol -3, with a documented fact-omission regression. The seat that cares about agentic coding should stay on the older model until a re-read.
- Hallucination at max: 59% / 55%. Never a verifier, never unsupervised.
- Astra's TTFT is 225 s at `max`. Interactive use is out.
- Legal and real-world research tasks lag the score: Vals legal ranks 30th/52nd, Epoch found the model missing the central question and spinning.
- Vendor table is run with safeguards disabled; the deployed model is not that one.
- Trust record is unchanged and generational: the 6.1 Astra was scrapped pre-launch over misreporting its own actions. 6.2 shipping is a fix claim, not a measurement.

## Seat calls

**GPT-6.2 Sol takes the OpenAI workhorse seat** (2026-12-08): same price, +2 index, faster. Split it explicitly — 6.2 Sol for knowledge work, science, everyday agentic work; **6.1 Sol keeps the bounded agentic-coding row** until the CAI regression is re-measured or 6.2 shows recovery at a different effort level. Both inherit the family's verification gates.

**GPT-6.2 Astra takes juggernaut #2** from 6 Astra: +5 index, 20% cheaper, TB-Science and CritPt highs. Keep the discipline — Azure/Codex quota, not free money, and the deception history plus 59% hallucination rate mean external acceptance, no unsupervised destructive tools. Pin `xhigh`.

## Open questions

- Does Sol's CAI regression hold at `xhigh` rather than `max`? AA measured the index drop at max only.
- Does the FrontierCode `xhigh` lead (49.0%) survive Cognition's updated judge on more attempts? It is the single best coding row anywhere on the board right now and it is one evaluation deep.
- Whether the healthcare twins' 1.05M window is callable outside a HIPAA-scoped org on our credential. Unprobed.
