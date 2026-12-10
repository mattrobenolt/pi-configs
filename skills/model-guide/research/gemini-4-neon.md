# Gemini 4 Neon — evidence brief

Google DeepMind, released 2026-11-18. GA on the Gemini API at launch (also Antigravity, Gemini app, Enterprise Agent Platform). Fourth Gemini 4 model in seven weeks (Argon → Carbon → Hydrogen → Neon).

Route: `google/gemini-4-neon` via `google-generative-ai`. `models.json` cost $3/$15, cache read $0.15, 1M context, 65K max output, catalog declares text+image input (AA and Google both list video and speech input as well; unverified through pi). Thinking ladder `low`/`medium`/`high`/`xhigh` — no `off`, `minimal`, or `max`.

## The family, since the names mean nothing

The Gemini 4 launch names are codenames with no ordering — not alphabetical, not periodic-table, not price. Launch order is the only real structure:

| Name | Launched | AA (v5.0.2) | Price | Route | What it is |
| --- | --- | ---: | --- | --- | --- |
| Argon | 2026-10-13 | 50 | $4/$20 standard | GA | The first Gemini 4 frontier model. Superseded on score and now on price. |
| Carbon | 2026-10-28 | 60 | $4/$20 standard | Fairwind only | The cyber-defender-program frontier model. Better at hard physics than Neon; nobody can call it. |
| Hydrogen | 2026-11-12 | 51 `high` / 54 `xhigh` | $1.50/$7.50 | GA, free tier too | Carbon distillate for fast everyday agentic work, successor to 3.8 Flash by role. Introduced the `xhigh` rung. |
| Neon | 2026-11-18 | 60 `high` / 62 `xhigh` | $3/$15 | GA | Current flagship. Supersedes Argon as a seat, Carbon as a product, Hydrogen as a quality point. |

**The $2/$10 promo ended 2026-11-30.** Argon and Carbon were advertised at half price through the launch window; they bill at $4/$20 standard now. Neon at $3/$15 is the cheapest frontier-grade Gemini per token, which is the opposite of the relationship a reader would guess from "Argon is the old mid-tier one." Verify prices against `models.json` before quoting them again.

So the honest answer to "is Neon the only good one": yes, for routing. Argon keeps a job only on calibration (4% hallucination, best measured — and it is now the most expensive per token of the three callable models). Hydrogen is a coherent cheap tier but sits on the same price/quality line as Neon, so it creates no routing decision: the default is 5x cheaper and every escalation model is 8-15 index points above it. Carbon is reference material.

## What it is

A mid-tier frontier model that is not mid-tier on the neutral board. At `high` it reads AA 60, which is above Opus 5.5 (59), 6.2 Sol (57), Sonnet 5.5 (55), and K3.1 Pro (47); at `xhigh` it reads 62. It is the strongest *routable* model outside Mythos 5.2 / Fable 5.2 (65) and the Astra line. That, not the marketing, is why it earns a seat: the previous Google entries were a mid-pack quorum vote (Argon 50) and a model nobody can call (Carbon, Fairwind-only).

## Vendor claims and methodology

Google's launch claims (`blog.google`, 2026-11-18; eval page `deepmind.google/models/evals-methodology/gemini-4-neon/`):

- AA Intelligence Index #3 overall at 61 (`xhigh`) behind Fable 5.2 and GPT-6.2 Astra, both at `max`.
- Vals Index #2 at 70.9%. Agent Arena Index #2 at 1336 over 4,200+ sessions, #2 on steerability.
- SWE-sweep: 12.8% on the mini-SWE harness collapsing to a claim of 39.0% "state of the art" under Antigravity.
- #1 on Zapier AutomationBench (56.3%) and Andon Labs Vending-Bench 2 ($16,843).
- Best-in-class on Terminal-Bench Science (70.5%), RiemannBench (84.0%), HLE-Diamond (71.3%).
- "Lowest fabrication rate yet in internal Antigravity testing."

Methodology problems, in order of importance:

1. **The coding headline is harness-coupled.** Google reports 39.0% on SWE-sweep in Antigravity against 12.8% on mini-SWE. A 3x spread between harnesses on the same model is a statement about Antigravity's scaffolding, not about Neon. Competitive rows in Google's table are harness-swapped too (Antigravity vs Claude Code vs Codex) and self-computed.
2. **"#3 overall" quotes `xhigh`; the shipped default is `high` (60).** Same trick as every launch this season — the headline rung is the one nobody leaves on.
3. **The peer numbers are mixed-sourced.** Google's comparison table puts its own Antigravity runs next to other vendors' self-reported best-of settings. Metarix's teardown calls it directly: "treat the table as a vendor claim with mixed sourcing, not a controlled head-to-head."
4. **Fabrication claim is internal and un-reproducible.** No third-party row behind it.

## Neutral evals

Artificial Analysis, v5.0.2 board, read 2026-11-18/19:

| Effort | AA Index | Cost/task | Time/task | TTFT | Out tok/task | Speed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `xhigh` | 62 | $6.44 | 25.3 min | 57-61 s | 283M (index total) | 93 tok/s |
| `high` (default) | 60 | $3.74 | 14.8-15.0 min | 31-41 s | 123M | 100-102 tok/s |
| `medium` | 55 | $1.90 | 8.1 min | 20-25 s | 62.9M | 103 tok/s |
| `low` | 44 | $0.88 | 3.6 min | 14-15 s | 28.3M | 100 tok/s |

The `xhigh` rung buys +2 index for 1.7x per-task cost and 17 s more TTFT. AA's own summary of the model is "amongst the leading models in intelligence, but somewhat expensive... notably slow per task and very verbose" — 142K output tokens per index task against a 58.4K median.

Per-benchmark, Neon vs the two models it is actually competing with here (AA, v5.0.2 unless noted):

| Row | Neon `xhigh` | Neon `high` | Carbon `high` | Argon `high` | Read |
| --- | ---: | ---: | ---: | ---: | --- |
| AA-Briefcase v1.1 | 1697 | 1631 | 1611 | 1483 | leads; presentation-quality 1771 Elo, #1 overall |
| AutomationBench-AA | 79.3% | 79.2% | — | 77.5% | #2 measured behind Astra |
| Terminal-Bench 4.1 | 65.2% | 63.6% | — | 58.1% | in the Opus 5.5 band (65.8), Antigravity-run |
| FrontierCode-AA 2.0 | 44.4% | 43.3% | 40.6% | 25.7% | 3rd behind Fable/Astra |
| AA-Omniscience | 55 | 54 | — | 46 | 60.47% accuracy, **85.58% non-hallucination** |
| GDP.pdf | 28.0% | **33.4%** | 28.4% | 21.8% | inverted: `high` beats `xhigh` |
| HLE-Diamond | 71.3% | 68.4% | 69.1% | 56.7% | strong |
| CritPt v2 (hard) | 60.5% | 59.0% | **69.0%** | 52.5% | **Carbon still owns hard physics** |
| TB-Science 0.1 | 70.0% | 65.7% | 64.8% | 52.9% | best measured |
| FrontierPhysics | — | 24.6% | — | — | weak |
| Harvey LAB-AA v1.1 | — | 5.8% | — | — | weak (legal research) |
| MLCR-AA | — | 31.7% | — | — | weak |

Two rows matter more than the index. First, **non-hallucination 85.58%** — a different league from DeepSeek's 35.9%, though short of Argon's 96%. Neon is the first Google model here that answers and abstains in roughly the right proportions without being relegated to the verification-only bucket. Second, **the effort ladder is not monotone on quality**: GDP.pdf is 5.4 points better at `high` than `xhigh`, and CritPt is best at `medium` (61.5). Treat `xhigh` as "more deliberation on agentic and science loops," not as free points.

## Route and behavioral properties

- **No `off`/`minimal` gear, and pi does not paper over it.** Measured on our config: with `reasoning: "off"` the model ignores it, burns the whole output budget thinking, returns `stopReason: "length"` and no text. With `reasoning: "low"` it works but takes ~55 s. Same failure family as DeepSeek V4.1 Flash — an all-reasoning completion count is the signature. Never set a small output cap on this route.
- **Slow to first token, by design of the default.** 41 s at `high`, 57 s at `xhigh` (AA). For interactive single-request work, end-to-end mean is 79 s at `high` and 160 s at `xhigh`. This is a batch/async model that happens to have a chat API.
- **Verbose.** 142K output tokens per AA index task; `xhigh` generated 283M tokens across the index suite. The cost lever here is the effort pin, not the sticker.
- **Cache economics are the best on the board.** $0.15/M cached input — a 95% discount, better than the Anthropic 5.2 ratio. Long agent sessions with a stable prefix are much cheaper than the $3/M sticker implies.
- **Catalog entry declares text+image input only.** AA and Google list speech and video. Do not route video/speech through pi until that is probed.

## Local signals

- Matt, 2026-12-08, after ~three weeks of real use: "really good." `google/gemini-4-neon` has been in `settings.json` → `enabledModels` and has run as the session model across `exosphere-zig`, `baskingspot/*`, `site`, and `flake-env` since 2026-11-18 — including a 481-turn exosphere-zig session and a 266-turn tls session. Not a paper model.
- The one documented local failure is the truncation-with-no-text case above (no reasoning-off gear, budget-burning). It is a configuration hazard, not a capability one.
- No local A/B pack has been run against it. The claim that it beats the default on routine work is untested and, at $3.74/task vs $0.0047, uninteresting — it is an escalation model, never a volume default.

## Pros

- AA 60 at the default `high` — above every routable non-juggernaut incumbent, and 10 points above the Google seat it replaces.
- Cheapest path to that index band: $3.74/task at `high` vs Opus 5.5 at $12.61 (`max`, CAI) and Fable 5.2 at $15.47.
- Knowledge-work row is genuinely distinctive: AA-Briefcase 1697 with the #1 presentation-quality score, Vals #2, GDP.pdf leading Carbon. This overlaps Sonnet 5.5's deliverable role at a lower per-task cost.
- Best non-hallucination rate of any model we would actually route besides Argon — usable as a second-opinion/soft-verifier, not a design-parameter counter.
- 95% cache discount, 1M context, multimodal input.
- GA and public. No access program, no grant, no header override, no quota. It is the only frontier-ish model on this list you can just call.

## Cons

- Slow TTFT (41-57 s) and slow time-per-task. Speed is a routing criterion here, not a tiebreak (cf. Inkling 2 Small).
- Verbose: 142K out tokens/task, 2.4x the median.
- No `off`/`minimal`/`max`; `off` silently burns budget and returns nothing.
- `xhigh` is a 1.7x cost rung for +2 index and it *loses* rows to `high`.
- Coding-agent claims are Antigravity-shaped. The mini-SWE row (12.8%) is the honest lower bound for what a plain API + pi harness gets.
- Hard physics/science reasoning is still Carbon's: CritPt v2 hard 60.5% vs 69.0%. FrontierPhysics 24.6%, Harvey LAB 5.8%.
- Still not a verifier. 85.58% non-hallucination means ~14% of wrong answers are stated confidently — fine for a second opinion, not for a gate.

## When to use / when not

Use: Google quorum vote (family #8, and now a vote worth weighting); knowledge-work deliverables where presentation quality matters; agentic coding escalation when the alternative is paying Opus/Fable prices; long-context multimodal analysis; anything needing a cheap strong third opinion on a decision. Batch it, `high` as the default pin.

Don't use: interactive single-turn work (41 s TTFT); routine volume ($3.74 per index task against cents on the default — an escalation model, never a default); hard physics/science reasoning (route Carbon or a juggernaut); as the acceptance gate on its own output; with `reasoning: off` or a small max-tokens cap; video/speech through pi until probed.

## Open questions

- Does the plain-API coding row land nearer mini-SWE's 12.8% or Antigravity's 39.0% on a local pack? This is the one measurement that would change the seat's weight.
- Is the effort curve on our route the same as AA's? Local `low` measured 55 s wall-clock for a trivial shrink task, which is worse than AA's 3.6 min/task would suggest for a small job — the ladder may be priced differently through the direct API.
- Video/speech input through pi: catalog says no. Unprobed.
- Whether `high` is the peak for coding the way it is for GDP.pdf, or `xhigh` earns its 1.7x there. TB 4.1 says `xhigh` (65.2 vs 63.6); FrontierCode says `xhigh` (44.4 vs 43.3). Probably yes for agentic, no for one-shot analysis.
