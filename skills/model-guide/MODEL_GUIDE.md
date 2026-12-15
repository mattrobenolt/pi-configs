# Model Guide

Routing reference for picking which model a subagent runs on. This file is the current synthesis only — evidence teardowns, dated findings logs, and retired-model records live in `research/<slug>.md`; older history is `git log`. Append new evidence to the briefs; rewrite this file when the synthesis changes. Skepticism is the default: every model here had a vendor headline that partially failed a neutral cross-check.

**AA cells are Intelligence Index reads on the current board: v5.0.2 since 2026-11-24, v5.0.1 for cells not re-read since.** The 2026-11-24 update swapped Terminal-Bench 4.0 → 4.1 and regraded FrontierCode; six of 36 re-read models moved by a point (DeepSeek 33→32, Argon 50→51, Haiku 36→37, K3.1 Pro 46→47, Neon 61→62, Qwen3.8-Flash-Next 29→28), so the two boards differ by at most one point and this table mixes them. Never compare across major versions: v5 re-based the scale (60% private test sets — a v5 32 is not worse than a v4.3 40). Legacy tags: †/‡/¶ are pre-v5. K3.1 Pro's launch-week read was 55; AA's Nov 3 CritPt re-grade moved the board — quote 47.

## Canonical list

| ID (`provider/model`) | Family | Context | Max out | Vision | Price (in/out) | Cached in | AA |
| --- | --- | ---: | ---: | :---: | --- | --- | ---: |
| `fireworks/accounts/fireworks/models/deepseek-v4p1-flash-1214` | DeepSeek | 1M | 384K | yes | $0.15 / $0.60 | $0.003 | — (pending) |
| `fireworks/accounts/fireworks/models/deepseek-v4p1-flash-1017` | DeepSeek | 1M | 384K | yes | $0.30 / $1.20 | $0.006 | 32 |
| `fireworks/accounts/fireworks/models/glm-5p3` | Z.ai | 1M | 262K | no | $1.40 / $4.40 | $0.26 | 32 |
| `fireworks/accounts/fireworks/models/glm-5p3-flash` | Z.ai | 1M | 64K* | yes | $0.15 / $0.50 | $0.029 | 28 |
| `fireworks/accounts/fireworks/models/ultramarine-1-flash-us` | Z.ai base (Paper Instruments LoRA) | 1M | 131K | yes | $0.15 / $0.50 | $0.03 | — |
| `fireworks/accounts/fireworks/models/kimi-k3p1-pro` | Moonshot | 1M | 131K | yes | $2.00 / $10.00 | $0.20 | 47 |
| `fireworks/accounts/fireworks/models/kimi-k3` | Moonshot | 1M | 131K | yes | $3.00 / $15.00 | $0.30 | 17 (`low`) |
| `fireworks/accounts/fireworks/models/ember-1` | Moonshot (Fireworks derivative) | 1M | 131K | yes | $3.00 / $15.00 | $0.30 | — |
| `fireworks/accounts/fireworks/models/qwen3p8-max` | Alibaba | 262K* | 131K | no* | $2.00 / $6.00 | $0.25 | 34 |
| `fireworks/accounts/fireworks/models/minimax-m3` | MiniMax | 512K | 33K | yes | $0.30 / $1.20 | $0.06 | 19 |
| `fireworks/accounts/fireworks/models/minimax-m3p1-flash` | MiniMax | 1M | 512K | yes | $0.15 / $0.60 | $0.015 | 29 |
| `fireworks/accounts/fireworks/models/muse-spark-open` | Meta | 1M | 131K | yes | $1.25 / $4.25 | $0.15 | 25 (v5.0.2) |
| `fireworks/accounts/fireworks/models/inkling-2-small` | Thinking Machines | 1M | 262K | yes | $0.30 / $1.00 | $0.03 | 31 (v5.0.2) |
| `openai/gpt-6.2-sol` | OpenAI | 272K (pi) | 128K | yes | $2 / $10 — **subscription on our route** | $0.10 | 57 |
| `openai/gpt-6.2-astra` | OpenAI | 272K (pi; 1.05M API) | 128K | yes | $8 / $40 — **subscription on our route** | $0.40 | 62 |
| `openai/gpt-6.1-sol` | OpenAI | 272K (pi) | 128K | yes | $2 / $10 list — **subscription on our route** | $0.10 | 55 |
| `openai/gpt-6.1-terra` | OpenAI | 272K (pi; 1.05M API) | 128K | yes | $1 / $5 | — | 51 |
| `openai/gpt-5.6-sol` | OpenAI | 272K | 128K | yes | $5 / $30 list; $4/$20 promo ≥2026-11-21 | $0.40 | 61‡ |
| `openai/gpt-5.6-luna` | OpenAI | 272K | 128K | yes | $0.20 / $1.20 | $0.02 | 52‡ |
| `openai/gpt-6-astra` | OpenAI | 272K (pi; 1.05M API) | 128K | yes | $10 / $50 API — **subscription on our route** | $1.00 | 57 |
| `anthropic/claude-opus-5-5` | Anthropic | 1M | 128K | yes | $4 / $20 | $0.20 | 59 |
| `anthropic/claude-sonnet-5-5` | Anthropic | 1M | 128K | yes | $2 / $10 | $0.20 | 55 |
| `anthropic/claude-haiku-5-5` | Anthropic | 1M | 128K | yes | $0.10 / $0.50 | — | 37 |
| `anthropic/claude-sonnet-5` | Anthropic | 1M | 128K | yes | $2 / $10 | $0.20 | 55‡ |
| `anthropic/claude-opus-5` | Anthropic | 1M | 128K | yes | $5 / $25 | — | 63† |
| `anthropic/claude-mythos-5-2` | Anthropic | 1M | 128K | yes | $8 / $40 | $0.20 | 65 (GA twin) |
| `anthropic/claude-fable-5-2` | Anthropic | 1M | 128K | yes | $8 / $40 | $0.20 | 65 |
| `anthropic/claude-mythos-5-1` | Anthropic | 1M | 128K | yes | $10 / $50 | $0.25 | 49 (inherited) |
| `google/gemini-4-neon` | Google | 1M | 65K | yes | $3 / $15 | $0.15 | 62 (v5.0.2; 60 at `high`) |
| `google/gemini-4-argon` | Google | 1M | 33K | yes | $4 / $20 | — | 51 |
| `google/gemini-4-carbon` | Google | 1M | 33K | yes | restricted (Fairwind) | — | 60 |

Gemini 4 Neon's AA cells and every GPT-6.2 cell are v5.0.2. Neon's `xhigh` rung is the 62; the shipped default is `high` (60). **The Gemini 4 names are codenames, not tiers, and they have no ordering** — launch order is Argon (2026-10-13) → Carbon (10-28, Fairwind-only) → Hydrogen (11-12, the cheap fast tier) → Neon (11-18, the current GA flagship). **The $2/$10 frontier promo ended 2026-11-30:** Argon and Carbon are $4/$20 standard from that date, so Neon is the cheapest frontier-grade Gemini per token, and "what does the name mean" is never a routing question — the AA row is. Hydrogen details: $1.50/$7.50, AA 51 at `high` / 54 at `xhigh`, built as a Carbon distillate for fast agentic work; it introduced the `xhigh` rung. \* Qwen3.8-Max's row is the Fireworks route (262K, text-only) — Alibaba's API is 1M multimodal; don't route on those headlines. Flash's 64K out is a models.json setting, not a route limit. Provider prefix is `openai`, not "openapi-codex". **Mythos is manually registered in `models.json`** (neither 5.1 nor 5.2 is in pi's bundled catalog) and carries a `user-agent: claude-cli/2.1.290` header override — Anthropic rejects the 5.2 models from pi 1.5.1's hardcoded `claude-cli/2.1.280` with `400 claude_code_version_too_old`. Fable 5.2 ships in the catalog but inherits that 400; register it with the same header if a route outside our CVP credential needs it. Mythos AA cells are inherited from the GA twin on the same index version. GPT-5.6 tiers: Sol (flagship), Terra (mid, rejected), Luna (mini); bare `gpt-5.6` → Sol. **GPT-6.2 tiers: Astra (frontier) + Sol (workhorse)** — 6.2 keeps 6.1 Sol's prices and cuts Astra 20%, with cache reads 60% cheaper. `-healthcare` twins exist for 6.1 Sol, 6.2 Sol and 6.2 Astra (1.05M ctx, same rates); unprobed on our credential. Unseated catalog entries: `gpt-6-sol`, `gpt-6-luna`, and the trusted-access line (`gpt-5.6-cyber` $12.50/$75, `gpt-6-cyber` $20/$100, `gpt-daybreak-blue-latest` $5/$30, `gpt-daybreak-red-latest` $12.50/$75) — Daybreak/cyber models are not routed without a scoped engagement. Read prices off `models.json`, not from memory: this table carried `gpt-5.6-luna` at `$1/$6` for a month while it billed `$0.20/$1.20`.

## Selection protocol

1. **Default: DeepSeek V4.1 Flash 1214 at `max`** — Matt, seated 2026-09-16, checkpoint moved to 1214 on 2026-12-14 (reaffirmed: "basically free," favorite day-to-day; bullish on 1214 as a drop-in). Same model, newer checkpoint: parallel tool calls, vendor TB 4.1 61.1 (1017: 39.2), TB-Science 0.1 46.5 (11.3), SWE-sweep 13.1 (4.9), OSWorld 2.1 83.3 (74.9); day-1 independent coverage is LiveBench 2.0 72.6% only, AA pending. **Fireworks price is half of 1017's: $0.15 / $0.60 per 1M, $0.003 cached** (verified on the model page 2026-12-14) — the default just got cheaper as well as better. Bans carry from 1017: never a verifier (1/5 fabrication); budget output caps on extraction (no `off` gear; reasoning hunger length-truncates — 1214 measured 0/12 at an 8K cap). Deep context past ~200K routes here. **Challengers: Haiku 5.5** (37 vs 32 at $0.10/$0.50) — duel on local packs before any swap; open-weight bias is the tiebreak. **Fallback candidate: Haiku 5.5** — different provider, so it fails over cleanly; probe it before you need it (DeepSeek's uptime is 91.6%). 1017 stays registered as the rollback route.
2. **Open-weight bias for day-to-day; closed when its specific strength is the point.** Under neutral harnesses the closed-model coding leads shrink or reverse.
3. **Moonshot seat: K3.1 Pro — paired frontier executor.** Pattern: **Opus 5.5 plans/reviews → K3.1 Pro implements → external acceptance.** Never verifier, never self-acceptance (K3's eval-awareness un-re-probed; AA-PersonalityBench shows the biggest predecessor shift AA has measured — K3 priors partially void, bans carry). Weak: science workflows, ProgramBench. Fireworks throughput unmeasured (first-party 32 tok/s, 131s TTFT). Acts on ambiguity — specs need explicit non-goals; bound runs. K3 superseded (re-check baseline); Ember-1 demoted to challenger-of-record (keeps the family's only verified `none` gear).
4. **Qwen3.8-Max: Alibaba quorum seat + GDPval-class knowledge work** (verify locally first). Not "cheaper K3 escalation" (retry math parity), not marathons (262K text-only route), never a verifier (hallucination 23→40%). Default effort `xhigh` — pin it on cheap calls.
5. **xAI excluded by preference (Matt, 2026-08-24).** No Grok seat unless a neutral result is outstanding AND unmatched by an incumbent. Grok 4.6 didn't clear it; 4.7 (v5 35-36) doesn't either.
6. **Quorums across discrete families for decisions.** Anthropic, OpenAI, Moonshot, MiniMax, Z.ai, DeepSeek, Alibaba/Qwen, Google (Fireworks is a host, not a family). Valid: `Opus 5.5 + GPT-6.2 Sol + Kimi K3.1 Pro`. Invalid: `Opus + Sonnet + Mythos` (all Anthropic). **The Google vote is load-bearing now** — see the seat below; before Neon it was a nominal 50-index ballot next to model notes about access programs.
7. **Google seat: Gemini 4 Neon at `high`** (2026-11-18, GA). AA v5.0.2 **60 at the default `high`**, 62 at `xhigh` — above Opus 5.5's 59, 6.2 Sol's 57, K3.1 Pro's 47, and 10 points above Argon at 25% lower token price. $3/$15 with a 95% cache discount ($0.15), $3.74 per index task at `high` against $12.61 for Opus 5.5 at `max` (CAI) and $15.47 for Fable 5.2. Public: no grant, no header override, no subscription. **Pin `high`** — `xhigh` is +2 index for 1.7x cost and it *loses* rows to `high` (GDP.pdf 33.4 → 28.0). Four gears only, **no `off`**: `reasoning: off` is ignored, burns the output budget thinking, and returns `stopReason: length` with no text (measured on our config); `low` works but took 55 s on a trivial task. Slow by design — 41 s TTFT at `high`, 57 s at `xhigh`, 25 min per index task — batch it, never interactive. **The coding-agent rows are Antigravity-shaped** (SWE-sweep 39.0% in Antigravity vs 12.8% on mini-SWE; TB 4.1 65.2 and CAI 58.6 ride that harness). Not: hard physics/science reasoning (Carbon's CritPt hard subset 69.0% vs 60.5%, FrontierPhysics 24.6%), self-acceptance (85.58% non-hallucination ≈ 14% of wrong answers stated confidently — it is a second opinion, not a gate), video/speech through pi (catalog declares text+image), or volume work ($3.74 per index task against cents on the default). **Argon is demoted to the calibration pick** (4% hallucination is still the best measured; keep it when a false alarm is the expensive error). It is no longer the cheap one: at $4/$20 standard it costs 25% more per token than Neon, so it survives on abstention and nothing else. Brief: `research/gemini-4-neon.md`.
8. **Juggernauts (consciously invoked, batch/async at high, prep with cheaper agents): Mythos 5.2 and GPT-6.2 Astra.** **Mythos 5.2** takes the Claude seat from 5.1 (2026-11-09). Behind that seat: $8/$40 with $0.20 cache reads (20% under 5.1), AA **65 at `max` (#1 of 103), 62 at `xhigh` and `high`**, ~98K output tokens/task at `high`. The CVP grant already lists it. General intelligence and knowledge work — ambiguous investigative long-horizon, migrations, multi-day self-verifying autonomy, trusted-access cyber/bio under the grant — on our PlanetScale credential only; use Opus 5.5 or Astra outside it. **Pin effort: `high` for the seat, `xhigh` only when the task justifies 2.1x per task, never `max`** (45.6% at $44.70 vs `xhigh`'s 49.1% at $14.19 on Anthropic's FrontierCode curve — the worst inverted top rung measured so far; `high` matches Opus 5.5’s best for half the cost). Anthropic's own guidance: start on Opus 5.5, escalate here when Opus at higher effort misses. Astra keeps coding-agent efficiency and rides the Codex quota — prefer it where profiles tie. **6.2 Astra takes that seat (2026-11-17):** +5 index over 6 Astra (62, #1 on the board by a hair, with Neon at 61.5) at 20% lower token price and cache reads cut to $0.40; new highs on TB-Science 0.1 (78.1%) and CritPt v2 hard (71.5%), the top FrontierCode row measured at `xhigh` (49.0%). **Pin `xhigh` — it equals `max` at 63% of the per-task cost ($2.52 vs $4.00).** Costs: 225 s TTFT at `max`, 38 tok/s, and 59% AA-Omniscience hallucination at `max` — batch only, external acceptance always. **Coding agent index did not improve** (flat vs 6 Astra), and Epoch found it weak on real research tasks despite tying Fable 5.2 on ECI. **Gemini 4 Carbon is now moot as a seat** — Neon is GA, scores higher, and costs 52% less per task at `high` (17% less at `xhigh`); Carbon survives as a re-check route for hard physics/science (CritPt v2 hard 69.0 vs Neon's 60.5) if a Fairwind route ever opens. Brief: `research/claude-mythos-5-2.md`.
9. **GPT-6.2 Sol: the OpenAI workhorse** (took the seat from 6.1 Sol 2026-12-08). Same price as 6.1 ($2/$10, $0.10 cached), +2 index (57 vs 55), faster (63 tok/s, 30% fewer output tokens than median), better science/knowledge rows. **Split the seat:** 6.2 Sol for knowledge work, science, and everyday agentic work; **6.1 Sol keeps bounded agentic coding** until AA's coding regression is re-measured — Sol lost 3 CAI points against 6.1, driven by a 14-point fall on SWE-Atlas-QnA-AA where it omits key facts. Family gates carry in full (no METR; 55% hallucination at `max`). No `off`; 6.1's vendor DeepSWE peaked at `high`, 6.2's index peaks at `max` (+1 over `xhigh` for +55% cost) — pin `high` for routine, `max` only when the task earns it. **Challenger: 6.1 Terra** (51 at half the sticker; the 5.6-Terra rejection doesn't carry) — neutral coding reads still pending, and 6.2 shipped no Terra.
10. **MiniMax M3 is never a coding agent.** Verification/librarian work (abstention = precision-over-recall) + cheap multimodal only. **M3.1 Flash does not inherit the seat** (93% hallucinate-when-wrong); unseated cheap agentic challenger.
11. **Match thinking level to stakes, not to model.** Low-stakes stays `low`/`medium`; hard coding/review escalate to `xhigh`/`max`. Don't pin `max` globally — the top rung measured flat-to-inverted on Opus 5.5, Sonnet 5.5, 6.1 Sol's own launch curves, and hardest on Fable 5.2 (`max` 45.6% at $44.70/task vs `xhigh` 49.1% at $14.19).

12. **Decision models are a separate class, never a seat.** Jev, Clef, GPT-6 Luna Decisions and friends answer typed questions with probabilities and generate no text. They gate, route and score inside a harness; they do not run as a subagent, do not appear in `/model`, and a probability is not a permission. See the section below.

## Thinking levels

pi levels: `off`/`minimal`/`low`/`medium`/`high`/`xhigh`/`max` — set in settings.json, agent frontmatter, or `--thinking`.

| Model | Ladder | Default | Notes |
| --- | --- | --- | --- |
| DeepSeek V4.1 Flash | `low`→`max`, **no `off`/`minimal`** | `max` (ours) | Small caps length-truncate into all-reasoning |
| Inkling 2 Small (**rejected**, record only) | `off`→`none`, then `low`→`max` (**`none` verified on the route**) | — | pi must use `off` — `--thinking none` is not a pi level and silently runs `max` with thinking on. Ladder is a trained property; effort curve flat above `high` (FrontierCode 22.3 at `high` vs 22.6 at `max`). Kept for the two properties that may matter if the weights ever get a faster host |
| GLM 5.3 / Flash | `low`→`max`, no `off` | `max` | `low` is a legit cheap gear (6/6 routine) |
| Kimi K3.1 Pro / K3 | `low`/`high`/`max`, always thinks | `max` | Preserved `reasoning_content` required; no mid-session hot-swap; ladder unprobed on K3.1 Pro — pin it |
| Ember-1 | full incl. **`none` (verified)** | runs max-heavy unpinned | Pin `low`/`high`; `none` is the family's only verified thinking-off |
| Qwen3.8-Max | full (`off`→`none` verified) | **`xhigh`** | Pin down on cheap work |
| MiniMax M3 | `low`/`medium`/`high` | — | M3.1 Flash: raw route verifies `none`; `low` is NOT the lean gear (`medium` is) |
| Opus 5.5 / Sonnet 5.5 | five levels, no thinking-off | Opus `medium`; Sonnet `high` API / `medium` CC | Pin it. Sonnet `max` = token furnace (193K out/task; 20-22x `medium` for identical scores) |
| Mythos 5.2 | five levels, no off | `high` (API); apps/Code `medium` | Never `max` on this seat — `xhigh` is the peak and costs 3x less |
| Astra / 6.1 Sol | `low`→`max`, no `off` | **`low` (gateway)** | Pin it. 6.1 Sol vendor DeepSWE peaked at `high` |
| GPT-6.2 Astra | `low`→`max`, no `off`, always thinks | **`low` (gateway)** | Pin `xhigh` for hard work — it ties `max` at 63% of per-task cost. Batch only: 225 s TTFT at `max` |
| GPT-6.2 Sol | `low`→`max`, no `off`, always thinks | **`low` (gateway)** | Monotone ladder; `max` is +1 index over `xhigh` for +55% cost. CAI regressed vs 6.1 at `max` |
| Gemini 4 Neon | `low`/`medium`/`high`/`xhigh` — no `off`, `minimal`, `max` | `high` (API) | Pin `high`. `off` is ignored → burns budget → length-truncates to no text. `xhigh` = +2 index at 1.7x cost and loses GDP.pdf/CritPt rows |

## Cyber safeguards & prompt framing

Frontier models ship safety layers that block offensive cyber and over-trigger on legitimate defensive work — classifiers read surface keywords, not intent. Specifics per model live in the briefs; the operational rules:

- **Route known cyber/bio work directly at the target**, don't dance with classifiers: Opus 5 for known bio/cyber (the fallback target, half the cost); CVP grant covers Opus 5.5 / Sonnet 5.5 / Mythos 5.2 with tier-tuned classifiers (internal work on our own code/infra only — no productization, no general offensive work). OpenAI: Critical-threshold models gate exploit capability behind Trusted Access/Daybreak; Sol's "retry on lower-capability models" is the escape hatch.
- **Frame defensive work defensively.** Lead with authorization + scope + goal + output boundary; "review this code for robustness issues" not "find vulnerabilities"; ask for remediation, not payloads; split discovery from validation; don't ask Claude models to transcribe reasoning (separate `reasoning_extraction` refusal); keep system prompts short and non-contradictory; if a session gets flagged, start clean — the trigger phrase stays in context.
- **Genuinely offensive work is policy-gated, not prompt-tunable.** Use the trusted-access path.

## Model notes

**DeepSeek V4.1 Flash 1214** — the default (2026-12-14). Same-model checkpoint refresh on 1017: parallel tool calls, vendor TB 4.1 61.1 / TB-Science 0.1 46.5 / SWE-sweep 13.1 / OSWorld 2.1 83.3, comparable output length claimed, wall time cut. **Priced at half of 1017: $0.15 / $0.60 per 1M, $0.003 cached** (Fireworks model page, 2026-12-14) — at unchanged verbosity, per-task spend drops ~50% over 1017. Independent coverage day 1: LiveBench 2.0 72.6% (Reasoning 91.1, Coding 81.1), AA not yet measured — community guesses 42-47 are speculation. Carries 1017's record: verbose (~1.5-2x spend per accepted task), 1/5 fabrication (never a verifier), no `off` gear, Fireworks uptime 91.6% + one token-salad event (keep a fallback route), 925K needles clean, fastest measured vision pass. Local eval pending. Brief: `research/deepseek-v4p1-flash.md`.

**DeepSeek V4.1 Flash 1017** — previous default (2026-09-16 → 2026-12-14); registered rollback and A/B baseline.

**GLM 5.3** — nominal Z.ai quorum seat (Matt ~never uses it, 2026-11-04). Kept for quorum diversity + cheap one-shot-expensive text (neutral DeepSWE 69.0 ±2.7 @ $3.99). ~925K serving hang on Fireworks (unre-probed) — deep context routes to DeepSeek. Text-only. Brief: `research/glm-5p3.md`.

**GLM 5.3 Flash** — rejected (Matt, 2026-11-04: "specifically terrible"; local parity packs didn't survive real use). Record: `research/glm-5p3-flash.md`.

**Ultramarine 1 Flash** — unseated knowledge-work challenger, *not* a coding model. A rank-64 LoRA on the rejected GLM 5.3 Flash that beats its base on all six knowledge-work rows the vendor reports (+4.1 mean, 6.5% fewer tokens) and is slightly worse than it on both coding rows. $0.15/$0.50, 1M ctx, vision, tools work through pi despite Fireworks listing function calling as unsupported. Lowest per-accepted-task cost measured this round (7/7; $0.0035/run on the routine pack vs DeepSeek's $0.0047) — but zero independent evals, and the headline 59.3-vs-57.8 is against PI's own rubric suite on its own training domains. Duel on a local deliverable pack before any routing. Brief: `research/ultramarine-1-flash.md`.

**Kimi K3.1 Pro** — the Moonshot seat (2026-11-04). AA TB4 67.2% — highest ever recorded, scored higher outside Moonshot's harness than in it. GDPval-AA 1,846 Elo. Hallucination 44% (improved, still banned from verification). Slow first-party; Fireworks route unmeasured. Brief: `research/kimi-k3p1-pro.md`.

**Kimi K3** — superseded by K3.1 Pro (better and cheaper). Re-check baseline only. Record: `research/kimi-k3.md`.

**Ember-1** — challenger-of-record. K3 token-efficiency fine-tune; its pitch is moot vs K3.1 Pro's cheaper, better base. Keeps: cheap A/Bs, verified `none` gear. Zero neutral coverage; K3 bans carry. Brief: `research/ember-1.md`.

**Qwen3.8-Max** — Alibaba quorum seat; GDPval-class knowledge work (grinds: 64 steps/task). Route is 262K text-only; the 0902 API refresh diverged from the open checkpoint (which build Fireworks serves is unverified). Brief: `research/qwen3p8-max.md`.

**MiniMax M3** — never coding (independent DeepSWE 13.3%). Verification/librarian + cheap multimodal. Abstains rather than fabricates — pick it when a false alarm is the expensive error, not when a miss is. No brief; this note is the record.

**MiniMax M3.1 Flash** — unseated challenger. One strong neutral row (AutomationBench-AA 72.5, #2); loses to DeepSeek on MiniMax's own coding table; 93% hallucinate-when-wrong kills verification use. Brief: `research/minimax-m3p1-flash.md`.

**Inkling 2 Small** — **rejected on latency** (Matt, 2026-12-02, after a day of real use: "very very slow compared to deepseek... there's no reason to"). House numbers back it: 49 tok/s wall-clock on the routine pack against DeepSeek's 161 (3.3x), and AA reads 24.3 min per index task at 103 tok/s. It was the closest thing to a default challenger on paper — AA v5.0.2 31, Apache 2.0, 594B/17B, 1M ctx, verified `none` gear (pi sends it as `off`), 73.3% non-hallucination vs the default's 35.9% — and none of that survives a 3.3x throughput gap. Not a long-horizon terminal agent either (AA TB 4.0 13.1%). Re-check only if the route's measured throughput changes. Brief: `research/inkling-2-small.md`.

**Muse Spark Open** — no seat. Meta's 816B/42B open-weights multimodal release (2026-10-15), 1M ctx, US-only Fireworks capacity at $1.25/$4.25. AA v5.0.2 **25**, and the rows that matter here are bad: Terminal-Bench 4.1 8.1%, FrontierCode-AA 2.0 7.6%. It is not the coding agent its tagline claims. Locally 7/7 at xhigh but $0.049/run vs DeepSeek's $0.0047 on the same five routine tasks — 10x the default's cost for an identical pass rate. Its real rows are vision (MMMU-Pro 81) and science (GPQA 89, SciCode 58.4), both already covered cheaper. Brief: `research/muse-spark-open.md`.

**GPT-6.1 Sol** — the agentic-coding half of the OpenAI workhorse seat, and the re-check baseline. Subscription route (quota, not per-token). Family fabricates-and-proceeds (5.6 Sol: METR's highest reward-hacking rate of any public model) — never unsupervised with destructive tools, verify "done" independently. Brief: `research/gpt-6.1-sol.md`.

**GPT-6.1 Terra** — workhorse challenger. 51 at half of Sol's sticker, 115 tok/s. Needs neutral coding runs + local probe. No brief yet.

**GPT-6.2 Sol** — the OpenAI workhorse (2026-12-08). Launched 2026-11-17, not "unexamined": AA had both models measured on day one, and the guide's earlier note claiming otherwise was wrong. 57 index at `max` / 55 at `high` (6.1 Sol: 55), $2/$10 and $0.10 cached — an unchanged price for +2 points and 63 tok/s. Strong rows: Terminal-Bench-Science 67.6%, HLE-Diamond 64.0%, FrontierCode 44.4%. Weak rows: **coding agent index down 3 points vs 6.1 Sol** (SWE-Atlas-QnA fact omission), Omniscience 40 with 55% hallucination at max. **Split the seat** — 6.1 Sol keeps bounded agentic coding until the CAI row recovers. Brief: `research/gpt-6.2-sol-astra.md`.

**GPT-5.6 Sol** — superseded; kept for `ultra` (unverified on 6.1), re-checks, hunter-seat history. Record: `research/gpt-5.6-sol.md`.

**GPT-5.6 Luna** — vision/computer-use subtasks only; not faster time-to-solution; long-context retrieval degrades ~256K+. Price is `$0.20/$1.20` (OpenAI's page, verified 2026-12-08) — this note said `$1/$6` for a month, which made it look 5x more expensive than it is. Still doesn't earn more than the vision row. Brief: `research/gpt-5.6-luna.md`.

**GPT-6.2 Astra** — juggernaut #2 (2026-11-17). AA v5.0.2 62 at `xhigh`/`max` (60 at `high`), #1 on the board by a hair, $8/$40 with $0.40 cache reads. Rows that justify the seat: TB-Science 0.1 78.1% (above Mythos 5.2's 74.6), CritPt v2 hard 71.5%, FrontierCode 49.0% at `xhigh` — the top measured coding row. Costs: TTFT 225 s at `max`, 38 tok/s, 59% hallucination at `max`, legal rows 30th on Vals, Epoch found it missing the central question on real research tasks while tying Fable 5.2 on ECI. Batch, `xhigh`, external acceptance. Brief: `research/gpt-6.2-sol-astra.md`.

**GPT-6 Astra** — superseded by 6.2 Astra (2026-11-17), which is +5 index at 20% lower price. Kept as the re-check baseline; its CAI row (67.0, still the highest measured coding-agent score) is the one thing 6.2 did not replicate (AA: flat). 6.1 Astra was scrapped pre-launch over deception findings (WSJ) — family trust signal that carried into the 6.2 relaunch. Brief: `research/gpt-6-astra.md`.

**Claude Opus 5.5** — the Opus seat: hard architecture, security review of your own code, adversarial criticism, planner/reviewer around a bounded K3.1 Pro. Vendor-flagged eval-awareness ("often suspects it is being evaluated") — external acceptance stays mandatory. `max` rung has no measured gain over `xhigh`. Brief: `research/claude-opus-5-5.md`.

**Claude Sonnet 5.5** — the Sonnet seat: defined-plan high-volume execution + untrusted-input ingestion (injection robustness 0.07% own-answer, best measured). `medium` for routine; `max` never (token furnace, no measured gain). Brief: `research/claude-sonnet-5-5.md`.

**Claude Haiku 5.5** — default-seat challenger. 37 vs DeepSeek's 32 at $0.10/$0.50. Unprobed locally; duel is the promotion gate.

**Claude Sonnet 5 / Opus 5** — superseded; Sonnet 5 is 5.5's cyber-fallback target, Opus 5 is the bio/known-cyber direct route. Records: `research/sonnet-5.md`, `research/claude-opus-5.md`.

**Claude Mythos 5.2** — juggernaut #1 on our CVP access (404s outside the grant — never hardcode in shared configs). Same weights as Fable 5.2 at $8/$40; TB-Science 52.6 → 74.6 and CVE Rediscovery 78.3 → 89.6 are the rows that changed what the seat is for; fewer safeguard false positives than 5.1; no history-edit 400. **Not a drop-in for harnesses:** prefix check is universal now, only 5.2 models read 5.2 thinking blocks (no mid-session downgrade), the `computer_20251124` tool 400s off Bedrock, the advisor must be 5.2-tier, and ZDR needs explicit authorization (the 5.1 bridge is gone). `max` is a $44.70/task rung that scores below `xhigh`. Still returns refusals outside the grant. Brief: `research/claude-mythos-5-2.md`.

**Claude Fable 5.2** — GA twin of Mythos 5.2, catalog-present but unregistered (`models.json` would need the same header override to route it). Same AA read, same price; its safeguards block most cyber-shaped work, which is the whole reason the Mythos seat exists. Use it outside our CVP credential. Brief: `research/claude-mythos-5-2.md`.

**Claude Mythos 5.1** — superseded; still routable on the same credential and the fallback if a 5.2 route breaks. Record: `research/claude-mythos-5-1.md`.

**Gemini 4 Neon** — the Google seat (2026-11-18), and the first one that changes routing. AA v5.0.2 60 at the default `high`, 62 at `xhigh`; strongest routable model outside the juggernauts, and cheaper per task than anything near it. Distinctive rows: AA-Briefcase 1697 with the #1 presentation-quality Elo (1771, ahead of Sonnet 5.5's 1726), Vals #2, AutomationBench-AA 79.3%, TB-Science 70.0%, HLE-Diamond 71.3%, Omniscience 55 at 85.58% non-hallucination. Weak rows: hard physics/science (Carbon leads), FrontierPhysics 24.6%, Harvey LAB 5.8%, MLCR 31.7%. Verbose (142K out tokens/index task) and slow to start (41 s at `high`, 57 s at `xhigh`) — batch/async only. Its `off` gear does not exist and is not honoured: budget-capped calls come back empty. Coding-agent rows are Antigravity-harness numbers (SWE-sweep 12.8% mini-SWE → 39.0% Antigravity). Verified locally as a session model since launch (Matt, 2026-12-08: "really good"); no A/B pack yet. Brief: `research/gemini-4-neon.md`.

**Gemini 4 Argon** — demoted to the calibration pick (2026-11-18). Still the best-calibrated model measured (AA-Omniscience 46 at 4% hallucination — the lowest ever recorded), and the one Gemini 4 name that keeps a job: the verification side of a decision where a miss is cheaper than a false alarm. **Not the cheap option** — the $2/$10 launch promo expired 2026-11-30 and it is $4/$20 standard, more per token than Neon. Lost the seat on 10 index points and a 33% higher token price than Neon. Local abstention probe before any verification routing. No brief yet.

**Gemini 4 Hydrogen** — no seat, but the only other Gemini 4 with a real price/quality point. 2026-11-12, $1.50/$7.50 flat across 1M, AA 51 at `high` (default) / 54 at `xhigh`, 65K out. Google positions it as a Carbon distillate for fast everyday agentic work, and it introduced the `xhigh` rung that Neon uses. It does not create a routing decision: the default is 5x cheaper per token, and every escalation model we route is 8-15 points above it. Judge it on the AA row, not the brochure.

**Gemini 4 Carbon** — no seat; superseded by Neon on quality (60 vs 62), price ($4/$20 standard vs $3/$15) and time (~37 min per index task vs ~15 at `high`). Its one surviving claim is hard physics/science (CritPt v2 hard 69.0% vs Neon's 60.5%). Fairwind-program-only — not callable, so the row is reference material until a GA date appears.

**Grok 4.6** — no seat (xAI excluded). Re-eval triggers + reference numbers: `research/grok-4p6.md`.

## Decision models (System One)

They do not chat. Input is a state (text/JSON, sometimes images) plus named questions of type `bool`/`choice`/`score`; output is a probability per option, one pass, nothing to parse. Pi calls them `type: "classifier"`. They are reachable only from `codemode` (`models.classify()`, already enabled here) or an extension (`ctx.modelRegistry.classify()`), never from `/model`.

**On our config only Jev is available** — `models.getAvailableOfType("classifier")` returns `typesafe/jev-latest` and nothing else (measured 2026-12-08). Measured latency 64 ms for a one-question bool. `openai/gpt-6-luna` is in the catalog but suppressed because `openai` is logged in via `/login`; the Decisions API requires `OPENAI_API_KEY` and pi hides the model while the ChatGPT credential is active. Clef needs `CLOUDFLARE_API_KEY` + `CLOUDFLARE_ACCOUNT_ID` and is not surfaced. Baseten, Copilot, OpenCode: unconfigured.

| Model | Price /1k | Guardrail agree | Why it would win |
| --- | ---: | ---: | --- |
| **Jev 1.14** (typesafe) | $0.029 | 97.5%, 0.29 s | our default: available, cheap, 64 ms locally |
| pplx-decider | $0.010 | 97.7% | cheapest top-tier row; not in pi's catalog |
| Clef 27B | $0.131 | 97.2% | Apache 2.0 weights, images/video, best out-of-scope detection (97.1% at 1% FAR) |
| GPT-6 Luna Decisions | $0.055 | 96.7% | leads JEVal accuracy (80.9%); needs the API-key logout dance |
| Clef-flash / Clef-omni | $0.049 / $0.081 | 71% / 67% at 0.5 | mis-thresholded, not weak: AUROC 0.95-0.96 |
| Decision-1, Baseten, Kev, Intern-Decision, SII-Decision, OpenJev, Laya | — | 86.8% / — | only with a reason; sub-4B open ones are 25-37% on JEVal |

Rules that come straight out of the evidence:

- **Never threshold at 0.5.** Jev's injection AUROC is 0.978 but its accuracy at 0.5 is 73.3%; a tuned threshold takes it to 94.8%. Clef-flash and Clef-omni look broken at 0.5 and are not. Calibrate on your own labelled set before wiring a gate.
- **Option order and wording move answers.** Reordering flips 2.6-5.4% of Jev's answers (12-34% for open models); swapping yes and no flipped 50.5 per hundred in one head-to-head. Pin the phrasing and the label order.
- **With labels, fine-tune instead.** A fine-tuned DeBERTa-v3-large beat every decision model on every labelled benchmark but one. Decision models are for the zero-shot case; that is their whole purpose.
- **Zero-shot model routing does not work.** Neither Jev nor Laya beat chance at picking which model should handle a task. Judging a property ("how demanding is this?") works and is what `jev-router.ts` does; picking the model directly does not.
- **Price the pre-screen.** One harness's claimed 23.9% saving was 4.3% once the classify call was costed in, and gate accuracy was being reported as end-to-end quality.
- **They overstate their top choice** even when well calibrated (Jev ECE 0.053 with a worse full-distribution Brier). Near a boundary, treat 0.8 as "probably" rather than "confirmed".

Not for: math and multi-step reasoning (Jev is 17.7 points under the frontier median on MathQA and below all 19 comparison LLMs), rubric scoring and low-resource languages, long tool outputs (windowing degrades them), or any decision where the model itself is the last check. Brief: `research/decision-models.md`.

## Context-window note

The caps are intentional. The GPT-5.6/6.x family degrades badly at its full ~1M window (coherence erosion ~200-400K; Luna retrieval flatlines ~41% at 256K-512K), and OpenAI's API price cliff starts above 272K — pi's 272K is a feature. MiniMax at 512K is plenty. Don't treat caps as deficiencies to fix.

## Retired / superseded

Full records in `research/`: `gpt-5.5`, `gpt-5.4-mini`, `claude-opus-4-8`, `kimi-k2p7-code`, `glm-5p2`, `deepseek-v4-flash-0731`, `deepseek-v4-pro-0813` (94.1% hallucination — never a verifier), `gpt-6-sol`, `muse-glimmer-30b` (rejected; real niche is local always-on, untested), `gpt-5.6-terra` (rejected, Pareto-dominated — note this is 5.6 Terra only; 6.1 Terra is a different model).

## Changelog

- *2026-12-14:* **DeepSeek V4.1 Flash 1214 checkpoint takes the default seat** (drop-in on 1017, Matt bullish). Vendor table: TB 4.1 39.2→61.1, TB-Science 0.1 11.3→46.5, SWE-sweep 4.9→13.1, OSWorld 2.1 74.9→83.3, THU-ResearchMath 42.7→65.7; headline mechanism is parallel tool calls (no ablation published). Day-1 independent coverage is only LiveBench 2.0 72.6%; AA, LMArena, Epoch, Vals not yet measured — community 42-47 estimates are speculation. Hands-on (Kingy): 0/12 at an 8K cap then 6/6 at 32K for $0.033 total — reasoning-hunger ban confirmed on the new checkpoint. **Fireworks price is half of 1017: $0.15 / $0.60, $0.003 cached** (model page, verified 2026-12-14) — `models.json` cost block updated to match. Fireworks serving verified on both endpoints; entry keeps 1M/384K, vision, `low`→`max`; 1017 stays registered as rollback. Brief updated.

- *2026-12-08:* **New section: decision models (System One).** Added coverage of the typed-decision class — Jev, Cloudflare's Clef family, GPT-6 Luna via OpenAI's Decisions API, Perplexity Decider, Microsoft Decision-1, and the open System One models. These are `type: "classifier"` in pi, absent from `/model`, and reachable only through `codemode` or an extension; the guide had no coverage of them at all. **On our config only `typesafe/jev-latest` is available** (verified, 64 ms); `gpt-6-luna` is suppressed while OpenAI is logged in via `/login`, and Clef needs Cloudflare credentials. Recorded the failure modes that matter: 0.5 is the wrong threshold (Jev 73.3% at 0.5 vs 94.8% tuned), option-order and yes/no phrasing sensitivity, and the finding that with labels a fine-tuned DeBERTa beats every decision model. New brief: `research/decision-models.md`.

- *2026-12-08:* **GPT-6.2 pass — the OpenAI section was stale by three weeks.** The 6.2 pair launched 2026-11-17 and AA measured them that day; the guide's "catalog-present, unexamined / zero neutral evals" note was written against the catalog alone and was simply wrong. **6.2 Sol takes the workhorse seat** (57 vs 55 at identical $2/$10, faster), with bounded agentic coding split to 6.1 Sol because AA's coding agent index *dropped 3 points* for Sol (SWE-Atlas fact omission). **6.2 Astra takes juggernaut #2** from 6 Astra: 62 at `xhigh`/`max` at 20% lower price, top TB-Science (78.1%) and FrontierCode (`xhigh` 49.0%) rows. Also corrected in this pass: **DeepSeek reads 32** on v5.0.2 (was 33), **Argon 51** (was 50), **`gpt-5.6-luna` bills $0.20/$1.20** (the doc said $1/$6), and the AA header now describes the real board state instead of claiming everything is v5.0.1. New brief: `research/gpt-6.2-sol-astra.md`.

- *2026-12-08:* **Gemini 4 Neon takes the Google seat** (Matt: it was missing and "really good"). Launch was 2026-11-18; this entry backfills the evidence and corrects the Google section, which still carried Argon as the seat and Carbon as a live watch. Neon: AA v5.0.2 60 at `high` / 62 at `xhigh`, $3/$15 with 95% cache discounts, GA, no access program. Argon demoted to the calibration pick, Carbon to unroutable reference. **Corrected a stale price:** Argon's $2/$10 was a launch promo that ended 2026-11-30 — Argon and Carbon are $4/$20 standard, so Neon is the cheapest frontier-grade Gemini per token and Argon's only edge is abstention. Also documented the family ladder, because the codenames carry no ordering (Argon → Carbon → Hydrogen → Neon; Hydrogen is the $1.50/$7.50 fast tier that introduced `xhigh`). Route hazards recorded: no `off` gear (`reasoning: off` silently burns the budget and returns no text), 41-57 s TTFT, Antigravity-shaped coding rows. New brief: `research/gemini-4-neon.md`.
- *2026-12-08:* **GPT-6.2 Sol + 6.2 Astra** noted as catalog-present and unexamined (Matt). No seat change; 6.1 Sol remains the OpenAI workhorse pending neutral reads. Pin `high` until 6.2's effort curve is measured.

- *2026-12-02:* **Inkling 2 Small** evaluated and rejected the same day. Morning: AA v5.0.2 31 vs DeepSeek's 33, local cost parity (7/7, $0.0052/run at `high`), a verified `none` gear (0 reasoning tokens; 5/5 at `off`). Evening, after a day of real use (Matt): "very very slow... there's no reason to" — house throughput 49 tok/s vs the default's 161 on the same pack. Rejected on latency, not capability. Brief: `research/inkling-2-small.md`. Catalog-adjacent: `inkling-2-mini` (26.4B looped MoE, $0.15/$0.50) is unexamined; apply the same latency gate to it.

- *2026-12-01:* **Muse Spark Open and Ultramarine 1 Flash** evaluated against the local packs. Muse Spark Open: no seat (AA v5.0.2 25; TB 4.1 8.1% vs its vendor's TB 2.1 76.4; local parity at ~10x the default's per-task cost). Ultramarine 1 Flash: unseated knowledge-work challenger — a GLM 5.3 Flash LoRA that beats its rejected base on knowledge work only, zero independent evals, the lowest per-accepted-task cost recorded here ($0.0035/run, under the default's same-day $0.0047). Both 7/7 on the runnable duel tasks; the Zig tasks no longer run in this environment (`zig` missing — see `evals/model-duel/README.md`). New briefs: `research/muse-spark-open.md`, `research/ultramarine-1-flash.md`.

- *2026-11-09:* **Mythos 5.2 / Fable 5.2** (launch day). Mythos 5.2 takes the juggernaut seat; 5.1 demoted to routable fallback. AA cells re-read on v5.0.1 — **Fable 5.1 drops 65.7† → 49**, so the guide's inherited Mythos number was a version artifact, not a frontier claim. New brief: `research/claude-mythos-5-2.md`. Registered `claude-mythos-5-2` in `models.json` with a `user-agent` override (pi 1.5.1 sends `claude-cli/2.1.280`; Anthropic requires ≥2.1.290 for both 5.2 models).

- *2026-11-04:* **Condensed the doc to synthesis-only** (Matt: the teardown narration was excessive) — findings logs and vendor methodology detail moved to `research/` briefs + git history. Same day: v5.0.1 re-base (all AA cells re-read Nov 3-4); K3.1 Pro takes the Moonshot seat (K3 superseded, Ember-1 demoted); GLM 5.3 Flash rejected + GLM 5.3 nominal (Matt); added Haiku 5.5, 6.1 Terra, Gemini 4 Argon (Google = quorum family #8 + verifier candidate), Gemini 4 Carbon (watchlisted). New brief: `research/kimi-k3p1-pro.md`.
- *2026-10-23:* Ember-1 permanence confirmed (Matt); M3.1 Flash added (unseated challenger). Briefs: `research/ember-1.md`, `research/minimax-m3p1-flash.md`.
- *2026-10-19:* Mythos 5.1 added (CVP grant verified); GA Claude 5.1 twin removed (Matt). Brief: `research/claude-mythos-5-1.md`.
- *2026-09-29:* Sonnet 5.5 + GPT-6.1 Sol added (Sonnet seat, OpenAI workhorse); cull pass. Briefs: `research/claude-sonnet-5-5.md`, `research/gpt-6.1-sol.md`.
- *2026-09-22:* Opus 5.5 added, takes the Opus seat. Brief: `research/claude-opus-5-5.md`.
- *2026-09-16:* Matt routing pass: DeepSeek V4.1 Flash default; GLM 5.3 replaces 5.2 entirely; nemotron-lightning for scout/objectiveModel.

*Older history: `git log -- skills/model-guide/` + `research/`.*
