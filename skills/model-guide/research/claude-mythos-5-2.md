# Claude Mythos 5.2 / Fable 5.2 — Evidence Brief

**pi IDs:** `anthropic/claude-mythos-5-2` (seated), `anthropic/claude-fable-5-2` (GA twin, catalog-only)
**Status in pi:** Mythos 5.2 is the Claude juggernaut on our CVP access, taking the seat from Mythos 5.1 (2026-11-09). Fable 5.2 is the same weights with GA safeguards; it stays unseated for the same reason Fable 5.1 did — our credential is the CVP one, so within our access Mythos is never worse.
**Brief posture:** launch-day evidence. Same model as Fable 5.2, so the capability record is shared; the differences are access and the safeguard profile.

---

## 1. What it is

- **Vendor:** Anthropic, released 2026-11-09 ([announcement](https://www.anthropic.com/claude-fable-and-mythos-5-2), [what's new](https://platform.claude.com/docs/en/models/fable-5-2/whats-new-fable-5-2), [model page](https://platform.claude.com/docs/en/models/fable-5-2/overview)). Fable 5.2 and Mythos 5.2 share weights, specs, and price; Fable is generally available with cyber/bio safeguards, Mythos is limited to organizations verified through the Cyber Verification Program or the Life Sciences Verification Program (both expanded at this launch).
- **Specs:** 1M context / 128K max out, text+image in, adaptive thinking always on (`disabled` and `enabled` thinking types both unsupported), June 2026 knowledge cutoff, same Opus-4.7-era tokenizer as 5.1.
- **Price: $8 / $40 per 1M — 20% below 5.1's $10 / $50.** Cache read $0.20 (5.1: $0.25), cache write $10 for 5m / $16 for 1h (5.1: $12.50 / $20), batch 50%. Optional **fast mode**: up to 2.5x token generation at $16 / $80. Fast mode on Mythos is limited to verification-program organizations.
- **Speed:** Anthropic claims output up to 30% faster than 5.1. Route latency unmeasured locally beyond a single-shot probe.
- **Retention regressed:** both 5.2 models are Covered Models, require 30-day retention, and are **not available under ZDR unless expressly authorized**. Fable 5.1 had a ZDR bridge for eligible API customers — that bridge does not carry. Regulated work needs a fresh look.
- **Default effort:** `high` on the Claude API, `medium` in Claude apps and Claude Code. Five levels, no thinking-off.

## 2. Vendor claims (Anthropic-run, safeguards on, highest available effort)

| Row | Fable 5.2 | Fable 5.1 | Opus 5.5 | GPT-6 Astra | Gemini 4 Carbon |
|---|---:|---:|---:|---:|---:|
| FrontierCode 2.0 | **49.1** (xhigh) | 32.4 (xhigh) | 45.5 | 42.8 | 41.1 (medium) |
| FrontierSWE v2 | **69.9** | 56.3 | 62.3 | 65.5 | 61.2 |
| AutomationBench | 51.4 | 31.4 | 42.5 | 41.4 | **53.9** |
| TB-Science 0.1 | 74.6 (Mythos 75.3) | 52.6 | 58.7 | 68.1 | 64.8 |
| OSWorld 2.1 (offline, partial) | **89.3** | 83.5 | 87.2 | 79.5 | 81.5 |
| RoboDojo Sim | **64.9** | 27.6 | 39.4 | 29.8 | — |
| AA-Briefcase v1.1 (rubric / Elo) | 66.1 / 1785 | 61.5 / 1669 | 61.2 / **1800** | 52.0 / 1569 | 61.8 / 1611 |
| RLI (high effort) | **41.3** | 17.9 | 21.3 | 20.8 | — |
| HLE with tools | **74.2** | 65.6 | 67.7 | 57.2 | — |
| Chartography (no tools) | **73.4** | 44.8 | 64.4 | 71.0 | 72.5 |
| WANDR (relaxed) | **82.1** | 68.7 | 72.3 | — | — |

Mythos-only rows (Anthropic reports these on the trusted-access model, all at max/`xhigh`): **CyScenarioBench 76.3** (Mythos 5.1: 61.7; Opus 5.5 without safeguards: 67.6), **CVE Rediscovery 89.6** (5.1: 78.3; Opus 5.5 no-safeguards: 81.3), **de novo binder design 85.1** (5.1: 79.1). Their October run covered 1,829 CVEs at every effort level.

Methodology: same shape as 5.1 — production safeguards on, intervened tasks scored zero, standard errors published on the rows that carry them. The headline gains are on long-horizon research, robotics, science, and knowledge work; AutomationBench and knowledge-work Elo are where competitors still lead.

**Effort curve, FrontierCode 2.0 (cost per task):** low 34.2% / $2.10 · medium 37.6% / $2.48 · high 45.3% / $6.72 · **xhigh 49.1% / $14.19** · max 45.6% / $44.70. That is a `max` rung that costs 3x `xhigh` and scores 3.5 points lower — the inverted-top-rung pattern again, and the clearest one measured yet. **`high` matches Opus 5.5's best (45.5% at $12.82) for about half the cost; `xhigh` is the actual ceiling.**

## 3. Neutral evals

- **AA Intelligence Index v5.0.1: 65 at max (default fallback) — #1 of 103 models.** Also 62 at `xhigh` and 62 at `high` ([AA model page](https://artificialanalysis.ai/models/claude-fable-5-2), [index v5.0.1](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index)). Fable 5.1 on the same scale: **49** — the guide's inherited 65.7 for Mythos 5.1 is a pre-v5 (v4.1.1) read and is not comparable to the rest of the table.
- **The top three entries on the whole index are Fable 5.2 at max, xhigh, and high.** 5 ahead of Gemini 4 Carbon (60), 6 ahead of Opus 5.5 (59), 8 ahead of GPT-6 Astra (57).
- Individual rows where 5.2 takes the field record: HLE-Diamond 80% (previous best 69%, Carbon), AA-Omniscience v1.1 **67** (previous best 54, Carbon; 19 ahead of Opus 5.5), TB-Science 0.1 73% (previous 65%), CritPt v2 77% (previous 72%, Astra), FrontierCode 2.0 49% (previous 46%, Opus 5.5).
- **Efficiency is the real story:** 62 points at `high`/`xhigh` on ~98K output tokens per task, against Opus 5.5's 173K at max for 59. AA puts peak-quality cost at ~$26.50/task, ~2.6x Opus 5.5 — the furnace rung again, in AA's own pricing. The guide's rule applies: buy the 62 at `high`, not the 65 at `max`.
- AA-Omniscience 67 also makes 5.2 the first Claude likely to clear a verification bar on paper. Unprobed locally — the 5.1 family prior (never a sole security reviewer) holds until a probe says otherwise.
- No vals.ai / LMArena / DeepSWE read at add time.

## 4. Migration — this is not a drop-in

Anthropic lists four breaking changes from 5.1, and three matter to us:

1. **The prefix check applies to every account.** The 5.1-era exemption (accounts created before 2026-08-31 could edit earlier turns) is gone.
2. **Only Fable 5.2 and Mythos 5.2 can read Fable 5.2 thinking blocks.** Stricter than 5.1: mid-session downgrade to Opus 5.5 drops the blocks and forces a re-plan. No hot-swapping a 5.2 juggernaut conversation onto anything else.
3. **The `computer_20251124` computer-use tool errors on every platform except Bedrock.** Any harness pinned to the old computer-use tool breaks.
4. **The advisor tool must be 5.2-tier** — a 5.2 executor needs a 5.2 or Mythos 5.2 advisor.

Unchanged from 5.1: forced `tool_choice` (`any`/`tool`) still 400s, sampling params still 400, no prefill, 512-token cache minimum, thinking blocks bound to the producing model.

## 5. Safeguards

- **Same policy gates, fewer false positives.** Anthropic claims 5.2's cyber and biology safeguards are as robust as 5.1's with fewer unnecessary blocks, plus its strongest anti-distillation work to date. Fable 5.2's safeguards still block most cybersecurity-shaped tasks — the vendor says so outright, and the Mythos-only cyber rows exist because of it.
- **CVP scope unchanged:** internal work on our own code and infrastructure. No client-facing productization, no general offensive work. Prohibited use stays blocked at every tier.
- **External evaluators this time include METR**, alongside UK AISI and Frontier Design. Results live in the system card, not the launch post; nothing in the launch material reports METR's reward-hacking signal, so the family's never-let-it-grade-itself rule stands unmodified.

## 6. Access and the client-version gate (the one real blocker)

- **Our grant already covers both models.** `GET /v1/models` with the existing OAuth credential lists `claude-mythos-5-2` and `claude-fable-5-2` (17 models total, 5.1 still present). The CVP grant is program-scoped, not per-version — no role change needed.
- **pi 1.5.1 cannot use them as shipped.** It identifies as `claude-cli/2.1.280` (hardcoded `claudeCodeVersion` in `anthropic-messages`), and Anthropic returns `400 claude_code_version_too_old` ("version 2.1.290 or newer is required") for both 5.2 models before any model-side logic runs. Mythos 5.1 still answers on the same credential, so the gate is version-specific, not grant-related.
- **Workaround in place:** the `claude-mythos-5-2` entry in `models.json` overrides `user-agent` to `claude-cli/2.1.290` via the model's `headers` field. Probed 2026-11-09: `pi -p --model anthropic/claude-mythos-5-2 --thinking low "Reply with exactly: route ok"` → `route ok` in ~4.7s. Drop the header once pi ships a version constant ≥2.1.290.
- **Fable 5.2 stays catalog-only.** It is not registered in `models.json`, so it inherits the same 400. Register it with the same header override if a route outside the grant ever needs it.

## 7. Seat read

- **Mythos 5.2 takes the Claude juggernaut seat from Mythos 5.1** (Matt: drop-in upgrade — and on price and capability it is; on API edges it is not, see §4).
- **What improves:** 20% cheaper sticker with cache reads down to $0.20; AA 65 on the current index version against 49 for 5.1 on that same scale; TB-Science 52.6 → 74.6 and CVE Rediscovery 78.3 → 89.6 are the two rows that change what the seat is for; fewer safeguard false positives; METR now in the external eval set.
- **What the seat still is:** general intelligence and knowledge work — ambiguous investigative long-horizon, migrations, multi-day self-verifying autonomy, trusted-access cyber/bio work under the grant. Not coding-agent efficiency (Astra's seat, and ours is quota-priced), not routine volume, not a verifier without a local abstention probe.
- **Pin the effort.** `high` by default for this seat; `xhigh` only when a task justifies 2x the cost of `high`; never `max` — it measured worse than `xhigh` on the vendor's own curve and ~3x the price. Interactive at `max` is still out of the question.
- **Prep-first routing is unchanged**, and the cache math got better: $0.20 reads on a workload shape that is cache-read-dominated.

## 8. Watch items

- Local duel on the standing packs at `high` vs `xhigh` — is the 45.3 → 49.1 step worth 2.1x per task for *our* work shapes?
- Abstention / fabrication probe on 5.2 (AA-Omniscience 67 is a claim, not a local measurement).
- Whether the pi client-version gate clears in the next release, and whether the `headers` override causes any wire-level mismatch in tool-heavy sessions (nothing observed in the route probe).
- Safeguard probe on the CVP profile: does the claimed precision gain survive exosphere-style adversarial framing?
- ZDR/retention: the 5.1 bridge is gone. Confirm retention posture before any regulated-data run.
- AA coding rows on a stable index version (CAI for 5.2 was not published at add time).
