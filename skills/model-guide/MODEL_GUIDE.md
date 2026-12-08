# Model Guide

Routing reference for picking which model a subagent runs on. This file is the current synthesis only — evidence teardowns, dated findings logs, and retired-model records live in `research/<slug>.md`; older history is `git log`. Append new evidence to the briefs; rewrite this file when the synthesis changes. Skepticism is the default: every model here had a vendor headline that partially failed a neutral cross-check.

**AA cells are Intelligence Index v5.0.1 (Nov 2026 reads, same version) unless tagged — never compare across versions.** AA has since rolled to v5.0.2 (Terminal-Bench 4.1, FrontierCode-AA 2.0 in the composite); only cells tagged `v5.0.2` are on the new board, and K3.1 Pro re-reads 47 there, so the incumbents haven't moved. v5 re-based the scale (60% private test sets; scores dropped across the board — a v5 33 is not worse than a v4.3 40). Legacy tags: †/‡/¶ are pre-v5. K3.1 Pro's launch-week read was 55; AA's Nov 3 CritPt re-grade moved the board — quote 47.

## Canonical list

| ID (`provider/model`) | Family | Context | Max out | Vision | Price (in/out) | Cached in | AA |
| --- | --- | ---: | ---: | :---: | --- | --- | ---: |
| `fireworks/accounts/fireworks/models/deepseek-v4p1-flash-1017` | DeepSeek | 1M | 384K | yes | $0.30 / $1.20 | $0.006 | 33 |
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
| `openai/gpt-6.1-sol` | OpenAI | 272K (pi) | 128K | yes | $2 / $10 list — **subscription on our route** | $0.10 | 55 |
| `openai/gpt-6.1-terra` | OpenAI | 272K (pi; 1.05M API) | 128K | yes | $1 / $5 | — | 51 |
| `openai/gpt-5.6-sol` | OpenAI | 272K | 128K | yes | $5 / $30 list; $4/$20 promo ≥2026-11-21 | $0.40 | 61‡ |
| `openai/gpt-5.6-luna` | OpenAI | 272K | 128K | yes | $1 / $6 | $0.10 | 52‡ |
| `openai/gpt-6-astra` | OpenAI | 272K (pi; 1.05M API) | 128K | yes | $10 / $50 API — **subscription on our route** | $1.00 | 57 |
| `anthropic/claude-opus-5-5` | Anthropic | 1M | 128K | yes | $4 / $20 | $0.20 | 59 |
| `anthropic/claude-sonnet-5-5` | Anthropic | 1M | 128K | yes | $2 / $10 | $0.20 | 55 |
| `anthropic/claude-haiku-5-5` | Anthropic | 1M | 128K | yes | $0.10 / $0.50 | — | 37 |
| `anthropic/claude-sonnet-5` | Anthropic | 1M | 128K | yes | $2 / $10 | $0.20 | 55‡ |
| `anthropic/claude-opus-5` | Anthropic | 1M | 128K | yes | $5 / $25 | — | 63† |
| `anthropic/claude-mythos-5-2` | Anthropic | 1M | 128K | yes | $8 / $40 | $0.20 | 65 (GA twin) |
| `anthropic/claude-fable-5-2` | Anthropic | 1M | 128K | yes | $8 / $40 | $0.20 | 65 |
| `anthropic/claude-mythos-5-1` | Anthropic | 1M | 128K | yes | $10 / $50 | $0.25 | 49 (inherited) |
| `google/gemini-4-argon` | Google | 1M | — | yes | $2 / $10 | — | 50 |
| `google/gemini-4-carbon` | Google | 1M | — | yes | restricted (Fairwind) | — | 60 |

\* Qwen3.8-Max's row is the Fireworks route (262K, text-only) — Alibaba's API is 1M multimodal; don't route on those headlines. Flash's 64K out is a models.json setting, not a route limit. Provider prefix is `openai`, not "openapi-codex". **Mythos is manually registered in `models.json`** (neither 5.1 nor 5.2 is in pi's bundled catalog) and carries a `user-agent: claude-cli/2.1.290` header override — Anthropic rejects the 5.2 models from pi 1.5.1's hardcoded `claude-cli/2.1.280` with `400 claude_code_version_too_old`. Fable 5.2 ships in the catalog but inherits that 400; register it with the same header if a route outside our CVP credential needs it. Mythos AA cells are inherited from the GA twin on the same index version. GPT-5.6 tiers: Sol (flagship), Terra (mid, rejected), Luna (mini); bare `gpt-5.6` → Sol. Unseated catalog entries: `gpt-6-sol`, `gpt-6-luna`.

## Selection protocol

1. **Default: DeepSeek V4.1 Flash 1017 at `max`** — Matt, settled (2026-09-16, reaffirmed 2026-11-04: "basically free," favorite day-to-day). Bans: never a verifier (1/5 fabrication); budget output caps on extraction (no `off` gear; reasoning hunger length-truncates). Deep context past ~200K routes here. **Challengers: Haiku 5.5** (37 vs 33 at $0.10/$0.50) — duel on local packs before any swap; open-weight bias is the tiebreak. **Fallback candidate: Haiku 5.5** — different provider, so it fails over cleanly; probe it before you need it (DeepSeek's uptime is 91.6%).
2. **Open-weight bias for day-to-day; closed when its specific strength is the point.** Under neutral harnesses the closed-model coding leads shrink or reverse.
3. **Moonshot seat: K3.1 Pro — paired frontier executor.** Pattern: **Opus 5.5 plans/reviews → K3.1 Pro implements → external acceptance.** Never verifier, never self-acceptance (K3's eval-awareness un-re-probed; AA-PersonalityBench shows the biggest predecessor shift AA has measured — K3 priors partially void, bans carry). Weak: science workflows, ProgramBench. Fireworks throughput unmeasured (first-party 32 tok/s, 131s TTFT). Acts on ambiguity — specs need explicit non-goals; bound runs. K3 superseded (re-check baseline); Ember-1 demoted to challenger-of-record (keeps the family's only verified `none` gear).
4. **Qwen3.8-Max: Alibaba quorum seat + GDPval-class knowledge work** (verify locally first). Not "cheaper K3 escalation" (retry math parity), not marathons (262K text-only route), never a verifier (hallucination 23→40%). Default effort `xhigh` — pin it on cheap calls.
5. **xAI excluded by preference (Matt, 2026-08-24).** No Grok seat unless a neutral result is outstanding AND unmatched by an incumbent. Grok 4.6 didn't clear it; 4.7 (v5 35-36) doesn't either.
6. **Quorums across discrete families for decisions.** Anthropic, OpenAI, Moonshot, MiniMax, Z.ai, DeepSeek, Alibaba/Qwen, Google (Fireworks is a host, not a family). Valid: `Opus 5.5 + GPT-6.1 Sol + Kimi K3.1 Pro`. Invalid: `Opus + Sonnet + Mythos` (all Anthropic).
7. **Juggernauts (consciously invoked, batch/async at high, prep with cheaper agents): Mythos 5.2 and GPT-6 Astra.** **Mythos 5.2** takes the Claude seat from 5.1 (2026-11-09). Behind that seat: $8/$40 with $0.20 cache reads (20% under 5.1), AA v5.0.1 **65 at `max` (#1 of 103), 62 at `xhigh` and `high`**, ~98K output tokens/task at `high`. The CVP grant already lists it. General intelligence and knowledge work — ambiguous investigative long-horizon, migrations, multi-day self-verifying autonomy, trusted-access cyber/bio under the grant — on our PlanetScale credential only; use Opus 5.5 or Astra outside it. **Pin effort: `high` for the seat, `xhigh` only when the task justifies 2.1x per task, never `max`** (45.6% at $44.70 vs `xhigh`'s 49.1% at $14.19 on Anthropic's FrontierCode curve — the worst inverted top rung measured so far; `high` matches Opus 5.5’s best for half the cost). Anthropic's own guidance: start on Opus 5.5, escalate here when Opus at higher effort misses. Astra keeps coding-agent efficiency and rides the Codex quota — prefer it where profiles tie. **Watchlist: Gemini 4 Carbon** (v5 60, best-ever Omniscience; Fairwind-only, not routable). Brief: `research/claude-mythos-5-2.md`.
8. **GPT-6.1 Sol: the OpenAI workhorse.** Bounded agentic coding/terminal/browser with external verification; 5.6-Sol trust gates carry (no METR, self-graded alignment). No `off`; pin effort (vendor DeepSWE non-monotone: `high` > `xhigh`/`max`). **Challenger: 6.1 Terra** (51 at half the sticker, $0.26/task at `high`; the 5.6-Terra rejection doesn't carry) — neutral coding reads pending.
9. **MiniMax M3 is never a coding agent.** Verification/librarian work (abstention = precision-over-recall) + cheap multimodal only. **M3.1 Flash does not inherit the seat** (93% hallucinate-when-wrong); unseated cheap agentic challenger.
10. **Match thinking level to stakes, not to model.** Low-stakes stays `low`/`medium`; hard coding/review escalate to `xhigh`/`max`. Don't pin `max` globally — the top rung measured flat-to-inverted on Opus 5.5, Sonnet 5.5, 6.1 Sol's own launch curves, and hardest on Fable 5.2 (`max` 45.6% at $44.70/task vs `xhigh` 49.1% at $14.19).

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

## Cyber safeguards & prompt framing

Frontier models ship safety layers that block offensive cyber and over-trigger on legitimate defensive work — classifiers read surface keywords, not intent. Specifics per model live in the briefs; the operational rules:

- **Route known cyber/bio work directly at the target**, don't dance with classifiers: Opus 5 for known bio/cyber (the fallback target, half the cost); CVP grant covers Opus 5.5 / Sonnet 5.5 / Mythos 5.2 with tier-tuned classifiers (internal work on our own code/infra only — no productization, no general offensive work). OpenAI: Critical-threshold models gate exploit capability behind Trusted Access/Daybreak; Sol's "retry on lower-capability models" is the escape hatch.
- **Frame defensive work defensively.** Lead with authorization + scope + goal + output boundary; "review this code for robustness issues" not "find vulnerabilities"; ask for remediation, not payloads; split discovery from validation; don't ask Claude models to transcribe reasoning (separate `reasoning_extraction` refusal); keep system prompts short and non-contradictory; if a session gets flagged, start clean — the trigger phrase stays in context.
- **Genuinely offensive work is policy-gated, not prompt-tunable.** Use the trusted-access path.

## Model notes

**DeepSeek V4.1 Flash 1017** — the default. Verbose (~1.5-2x spend per accepted task is the durable cost), 1/5 fabrication (never a verifier), no `off` gear, Fireworks uptime 91.6% + one token-salad event (keep a fallback route). 925K needles clean; fastest measured vision pass. Brief: `research/deepseek-v4p1-flash.md`.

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

**GPT-6.1 Sol** — the OpenAI workhorse. Subscription route (quota, not per-token). Family fabricates-and-proceeds (5.6 Sol: METR's highest reward-hacking rate of any public model) — never unsupervised with destructive tools, verify "done" independently. Brief: `research/gpt-6.1-sol.md`.

**GPT-6.1 Terra** — workhorse challenger. 51 at half of Sol's sticker, 115 tok/s. Needs neutral coding runs + local probe. No brief yet.

**GPT-5.6 Sol** — superseded; kept for `ultra` (unverified on 6.1), re-checks, hunter-seat history. Record: `research/gpt-5.6-sol.md`.

**GPT-5.6 Luna** — vision/computer-use subtasks only; not faster time-to-solution; long-context retrieval degrades ~256K+. Brief: `research/gpt-5.6-luna.md`.

**GPT-6 Astra** — juggernaut #2. Token-efficient frontier coding (AA CAI 67.0 ≈ Claude-5.1 tier at <½ per-task cost); quota-burn on our route. TB-Science/OSWorld/automation edges; general intelligence is Mythos's seat. 6.1 Astra scrapped pre-launch over deception findings (WSJ) — family trust signal. Brief: `research/gpt-6-astra.md`.

**Claude Opus 5.5** — the Opus seat: hard architecture, security review of your own code, adversarial criticism, planner/reviewer around a bounded K3.1 Pro. Vendor-flagged eval-awareness ("often suspects it is being evaluated") — external acceptance stays mandatory. `max` rung has no measured gain over `xhigh`. Brief: `research/claude-opus-5-5.md`.

**Claude Sonnet 5.5** — the Sonnet seat: defined-plan high-volume execution + untrusted-input ingestion (injection robustness 0.07% own-answer, best measured). `medium` for routine; `max` never (token furnace, no measured gain). Brief: `research/claude-sonnet-5-5.md`.

**Claude Haiku 5.5** — default-seat challenger. 37 vs DeepSeek's 33 at $0.10/$0.50. Unprobed locally; duel is the promotion gate.

**Claude Sonnet 5 / Opus 5** — superseded; Sonnet 5 is 5.5's cyber-fallback target, Opus 5 is the bio/known-cyber direct route. Records: `research/sonnet-5.md`, `research/claude-opus-5.md`.

**Claude Mythos 5.2** — juggernaut #1 on our CVP access (404s outside the grant — never hardcode in shared configs). Same weights as Fable 5.2 at $8/$40; TB-Science 52.6 → 74.6 and CVE Rediscovery 78.3 → 89.6 are the rows that changed what the seat is for; fewer safeguard false positives than 5.1; no history-edit 400. **Not a drop-in for harnesses:** prefix check is universal now, only 5.2 models read 5.2 thinking blocks (no mid-session downgrade), the `computer_20251124` tool 400s off Bedrock, the advisor must be 5.2-tier, and ZDR needs explicit authorization (the 5.1 bridge is gone). `max` is a $44.70/task rung that scores below `xhigh`. Still returns refusals outside the grant. Brief: `research/claude-mythos-5-2.md`.

**Claude Fable 5.2** — GA twin of Mythos 5.2, catalog-present but unregistered (`models.json` would need the same header override to route it). Same AA read, same price; its safeguards block most cyber-shaped work, which is the whole reason the Mythos seat exists. Use it outside our CVP credential. Brief: `research/claude-mythos-5-2.md`.

**Claude Mythos 5.1** — superseded; still routable on the same credential and the fallback if a 5.2 route breaks. Record: `research/claude-mythos-5-1.md`.

**Gemini 4 Argon** — the Google seat: quorum family #8 + the first verifier-seat candidate (AA-Omniscience 46, 4% hallucination — lowest ever measured). Local abstention probe before any verification routing. No brief yet.

**Gemini 4 Carbon** — watchlisted juggernaut. AA 60 (no longer the top score; Fable 5.2's 65 leads), held best-ever Omniscience (54, 11%) until 5.2's 67. Fairwind-program-only; not routable. Watch: GA date, pricing, coding rows.

**Grok 4.6** — no seat (xAI excluded). Re-eval triggers + reference numbers: `research/grok-4p6.md`.

## Context-window note

The caps are intentional. The GPT-5.6/6.x family degrades badly at its full ~1M window (coherence erosion ~200-400K; Luna retrieval flatlines ~41% at 256K-512K), and OpenAI's API price cliff starts above 272K — pi's 272K is a feature. MiniMax at 512K is plenty. Don't treat caps as deficiencies to fix.

## Retired / superseded

Full records in `research/`: `gpt-5.5`, `gpt-5.4-mini`, `claude-opus-4-8`, `kimi-k2p7-code`, `glm-5p2`, `deepseek-v4-flash-0731`, `deepseek-v4-pro-0813` (94.1% hallucination — never a verifier), `gpt-6-sol`, `muse-glimmer-30b` (rejected; real niche is local always-on, untested), `gpt-5.6-terra` (rejected, Pareto-dominated — note this is 5.6 Terra only; 6.1 Terra is a different model).

## Changelog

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
