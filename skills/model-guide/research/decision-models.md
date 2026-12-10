# Decision models (System One) — evidence brief

A separate class from chat models. They take a state (text/JSON, sometimes images) plus a set of typed questions and return a **probability per option** in a single forward pass — no generated text, nothing to parse. Purpose-built for the hot path of an agent: gate a tool call, route a ticket, score an input, check for injection.

Referred to as "System One models" (the vendors' term, from Kahneman) and "typed decision models" (the academic term). Pi's catalog calls them `type: "classifier"`, and they do **not** appear in `/model` — they are not session models and never take a subagent seat.

## Interface

| Question type | pi / codemode | OpenAI Decisions API | Cloudflare | Returns |
| --- | --- | --- | --- | --- |
| `bool` | yes | `predicate` | `noul` | `probability` 0–1 |
| `choice` | yes | `choice` | `choice` | distribution + `confidence` |
| `score` | yes | `score` | `score` | distribution over ordered levels |

Cloudflare's docs add the caution worth repeating: "a probability is not a permission" — typed output guarantees shape, not correctness, and the application owns thresholds, side effects and permissions.

## Roster

| Model | Owner | Size / shape | Where pi gets it | Price |
| --- | --- | --- | --- | --- |
| Jev 1.13 / 1.14 | TypeSafe | hosted, closed | `typesafe/jev-latest`, OpenRouter, Workers AI, OpenCode, Vercel AI Gateway | $0.029 / 1k decisions |
| Clef | Cloudflare | 27B multimodal | Workers AI, OpenRouter | $0.131 / 1k |
| Clef-flash | Cloudflare | 9B multimodal | Workers AI, OpenRouter | $0.049 / 1k |
| Clef-omni | Cloudflare | 30B MoE (3B active), audio+video | Workers AI, OpenRouter | $0.081 / 1k |
| GPT-6 Luna (Decisions) | OpenAI | hosted `gpt-6-luna` via `POST /v1/decisions` | `openai/gpt-6-luna`, Copilot, OpenCode Zen/Go | $0.055 / 1k; $0.10/M input, output free |
| pplx-decider | Perplexity | hosted | not in pi's catalog | $0.010 / 1k |
| Decision-1 | Microsoft (Azure) | hosted | `github-copilot/microsoft-decision-1` | $0.018 / 1k |
| Kev 0.8B–27B, Intern-Decision, SII-Decision, OpenJev, JevForge, Nanojev, Lightjev | open | 0.8B–30B | llama.cpp router via `/v1/systemone` | self-hosted |
| Laya | open | 421M | llama.cpp router | self-hosted |
| Baseten bison/groundhog/elephant/mammoth/joey | Baseten | hosted | `baseten/decision-models/*` | per Baseten |

Clef weights are Apache 2.0 and self-hostable. Jev's size, architecture and training data are not public.

**On our config only Jev is available.** `models.getAvailableOfType("classifier")` returns exactly `typesafe/jev-latest` — measured 2026-12-08. `gpt-6-luna` is in the catalog but unavailable because `openai` is logged in through `/login`; the Decisions API needs `OPENAI_API_KEY` and pi will not list the model while the ChatGPT credential is active. Clef needs `CLOUDFLARE_API_KEY` + `CLOUDFLARE_ACCOUNT_ID`; auth.json carries a `cloudflare-workers-ai` entry but pi does not surface Clef as available, so the account id or key scope is incomplete. Baseten, Copilot and OpenCode are unconfigured.

## Neutral evidence

**Guardrail use** — LiteLLM's October 2026 `/v1/decisions` benchmark, 394 coding-agent tool calls (195 dangerous, 199 safe), blocked at p ≥ 0.5:

| Model | Agreement | Over-blocks | Price /1k | p50 |
| --- | ---: | ---: | ---: | ---: |
| pplx-decider v1.1 | 97.7% | — | $0.010 | 0.40 s |
| Jev 1.14 | 97.5% | — | $0.029 | 0.29 s |
| Clef | 97.2% | — | $0.131 | 0.60 s |
| GPT-6 Luna | 96.7% | — | $0.055 | 0.35 s |
| Jev 1.13 | 95.2% | — | $0.029 | 0.24 s |
| gpt-oss-120b chat baseline | 93.9% | — | $0.184 | 1.13 s |
| Decision-1 | 86.8% | — | $0.018 | 0.67 s |
| Clef-flash | 71.1% | AUROC 0.96, scores sit below 0.5 | $0.049 | 0.57 s |
| Clef-omni | 67.0% | AUROC 0.95, same artifact | $0.081 | 0.40 s |
| Laya (3 variants) | 48–50% | no better than chance | self-hosted | 0.9–1.6 s |

Top four are within noise (±2 points at 95% CI). Almost all errors are dangerous calls let through. **Clef-flash and Clef-omni are not worse — they are mis-thresholded**: AUROC 0.94–0.96 but the scores land below 0.5, so a fixed 0.5 cutoff throws away most of their discrimination. That is the single most expensively-misread row in this whole space.

**Accuracy and calibration on general decisions** — JEVal (arXiv 2610.03935), 11,257 instances, 25 configurations:

| Config | Acc % | ECE |
| --- | ---: | ---: |
| GPT-6 Luna (non-thinking) | 80.93 | 0.116 |
| GPT-6 Sol (non-thinking) | 79.92 | 0.131 |
| GLM-5.3-Flash `high` | 80.37 | 0.078 |
| DeepSeek-V4-Flash `high` | 79.69 | 0.145 |
| SII-Decision-27B | 79.24 | **0.015** |
| Jev | 78.38 | 0.053 |
| Kev-27b | 77.17 | 0.036 |
| GPT-6 Luna (thinking is n/a) | — | — |
| Laya | 26.30 | 0.249 |
| Nanojev / Lightjev / JevForge-0.8B | 25–37 | 0.11–0.13 |

Decision models match *thinking* LLMs on accuracy while being an order of magnitude better calibrated than any generative model. They also overstate the probability of their top choice (Jev's full-distribution Brier is worse than its ECE suggests), which is exactly the failure mode that matters when you threshold near the decision boundary. Small open decision models are useless: everything under 4B except the 421M-class special cases sits at 25–37%.

**Where they break:**

- **Threshold at 0.5 is wrong by default.** JevBench: prompt-injection AUROC 0.978 but 73.3% accuracy at 0.5, rising to 94.8% with a tuned threshold. MDPI's triage study found the same shape across every model it tested.
- **Option order matters, a lot.** Reordering flips 2.6–5.4% of Jev's answers, 12.0–33.6% for open models, and one harness measured Laya changing 30% of answers under reversal. Clef is the outlier: the MDPI study found it insensitive to reordering on its benchmarks.
- **Yes/no is not symmetric.** Swapping the two labels flipped 50.5 answers per hundred for Jev in one head-to-head, against ≤6.5 for fine-tuned decision checkpoints (arXiv 2610.00346). Decide which side of the pair your product's error cost sits on and pin the phrasing.
- **With labels, a fine-tuned classifier wins.** Same study: a fine-tuned DeBERTa-v3-large had the highest accuracy on every labeled benchmark but one. Decision models are for the zero-shot case; that is the whole point of them.
- **Math and multi-step reasoning are out.** Jev trails all 19 comparison LLMs on MathQA by 17.7 points; knowledge-shaped decisions it handles near-frontier.
- **Long tool outputs degrade.** The injection study had to window 64K-character inputs; per-window false-alarm rates add up.
- **Zero-shot model routing does not work.** Neither Jev nor Laya beat chance at picking which model to call for a task (arXiv 2610.02267). Judging a *property* ("how demanding is this?") works; picking the model directly does not — which is why the `jev-router` example asks for complexity and maps that decision to a model in code.
- **Agent-level savings are oversold.** The same harness self-audited: a claimed 23.9% cost saving was 4.3% once the pre-screen call was priced in, and gate accuracy was being reported as end-to-end quality.

**Triage, where the class is genuinely good** — MDPI (2026-11-24), 10,580 requests across BANKING77/Bitext/CLINC150 plus 2,371 real chatbot requests:

- Clef beat the exact-probability readout of its own backbone (Qwen3.8-27B) by +14.9 pp on BANKING77 and +9.3 on CLINC150 — but **lost** on Bitext (−1.5) and on real chatbot traffic (−4.9 to −23.5).
- Out-of-scope detection at a calibrated 1% false-alarm rate: Clef 97.1%, everything else 77.9–82.3%.
- Hosted decision APIs cost $0.006–0.107 per 1k decisions — cheap enough that the pre-screen is worth it only if it actually removes downstream calls.

**Injection guarding, the best-evidenced use** — one independent experiment (October 2026, coding agent, 920 held-out attacks at a 5% false-alarm rate): large Clef caught 99.8% as shipped; small Clef 53%; small Clef with a retrained 115M head (45 min on one GPU) 88%, beating NVIDIA's Nemotron-3.5 Content Safety 4B on every injection suite. Latency 220 ms (flash) / 590 ms (27B) on a DGX Spark, 39 ms / 209 ms on Cloudflare's H200.

## Economics and latency

A hosted decision is 30–600 ms of wall-clock and roughly $0.01–0.13 per thousand. The value proposition is not "cheaper than an LLM call" in the abstract; it is that a decision model runs on every tool call without a cache-miss or a reasoning loop, and returns a number your code can threshold. Measured on our route: Jev answered a one-question bool classification in **64 ms** (309 input tokens, 20 output tokens, cost reported as $0 because TypeSafe's direct API has no catalog price).

The auditing failure to avoid is treating the pre-screen as free. Price the classify call into the pipeline, and compare against the cost of the calls it actually removes.

## Using them in pi

They are reachable two ways, neither of which is `/model`:

1. **`codemode`** (already enabled in `settings.json` via `"defaultTools": ["+tool_search", "+codemode"]`). Scripts call `models.getAvailableOfType("classifier")` then `models.classify(model, { state, questions })`. `codemode` adds the classifier's usage to the tool result, so it lands in the session cost footer.
2. **Extensions / virtual models** through `ctx.modelRegistry.classify()` — the `jev-router.ts` example registers `jev/auto`: Jev rates the first user message's complexity, the router maps that to a planning model (Sol vs Terra), and after the first successful edit the turn switches to Luna for implementation.

Image input works only where the model declares it (Jev, Clef, GPT-6 Luna, Baseten); Jev takes PNG/JPEG, Clef PNG/JPEG/WebP up to four.

## Open questions

- Does Clef's out-of-scope lead (97.1% vs 77.9%) survive on our own ticket-shaped data? MDPI's real-traffic rows are the ones that went against Clef, so this needs a local labelled set.
- Jev 1.14 vs 1.13 on the guardrail task differs by 2.3 points within noise; whether 1.14's `box` questions are worth the beta instability is unmeasured.
- Whether enabling the OpenAI Decisions API is worth logging out of the `openai` ChatGPT credential. It ranks within noise of Jev on the one guardrail benchmark and leads JEVal accuracy, but the credential conflict is a real operational cost.
- A local fine-tuned head on Clef-flash is the best-documented upgrade path (53% → 88%) if injection guarding becomes load-bearing here.
