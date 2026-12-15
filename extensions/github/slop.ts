/**
 * The slop gate for outbound GitHub text.
 *
 * Every write the GitHub tools send passes through `check()`. Three layers:
 *
 * 1. Lexical checks (no model, no network): stock phrases this repo has
 *    agreed to reject, emoji, template residue, placeholders, plus the
 *    `prose_audit` assistant-register rules.
 * 2. `JEV_CHECKS`: semantic questions asked of a decision model, batched
 *    into one call per text. Each entry carries its own threshold.
 * 3. A second read for long text: a model restates it at half the length and
 *    the author chooses.
 *
 * Every check is calibrated against real pull request data — see
 * `slop-rules.md` for the measurements behind each threshold. Adding a check
 * means adding one entry to `JEV_CHECKS` or `LEXICAL_CHECKS`, then running
 * `scripts/slop-calibration.ts` to see its false-positive rate on human text.
 *
 * A model that cannot answer blocks the write: a check that did not run is not
 * an approval. `/slop-gate off` is the escape hatch when a provider is down.
 *
 * There are no timeouts, token budgets, retry ladders, or pinned models in
 * here. The checks care about quality only; latency and cost are not the gate's
 * business.
 */

import { auditProse } from "../../packages/prose-audit/index.ts";

/** Jev probability of "reads like generated filler" at which the text is rejected. */
export const SLOP_PROBABILITY_THRESHOLD = 0.4;
/**
 * Below this, there is nothing for a shorter draft to prove. Above it, the gate
 * asks the model to state the same thing in half the words and shows the author
 * both versions. It never decides which one is right.
 */
export const RECONSIDER_MIN_WORDS = 200;
/** Title budget, in characters. Real titles in the corpus top out at 78. */
export const TITLE_CHAR_BUDGET = 90;
/**
 * The changelog shape: a two-level bullet tree, either with bold labels on the
 * entries or filling most of the body. A flat list of findings passes. Measured
 * across 106 human bodies this fires on 1-2, both of them the same template.
 */
const TEMPLATE_SHAPE_MIN_NESTED = 3;
const TEMPLATE_SHAPE_MIN_BOLD = 2;
const TEMPLATE_SHAPE_MIN_BULLET_SHARE = 0.75;

export type ProseSurface =
  | "pr-body"
  | "pr-title"
  | "issue-body"
  | "issue-title"
  | "comment"
  | "review"
  | "inline";

export interface ProseField {
  /** Where the text is going, e.g. "pr body" or "inline comment 2". */
  label: string;
  surface: ProseSurface;
  text: string;
}

export interface SlopHit {
  /**
   * Deterministic rules first, then the model's read. The strings name the
   * problem, not the tool.
   */
  rule: string;
  detail: string;
  /** A concrete rewrite the author can compare against, when one exists. */
  draft?: string;
}

export interface GateVerdict {
  ok: boolean;
  hits: SlopHit[];
  fields: ProseField[];
  /** Highest slop probability seen across fields, when the model answered. */
  probability?: number;
  /** Every check's highest probability across fields. The tuning corpus. */
  probabilities?: Record<string, number>;
  model?: string;
  /** Why the model did not run, or its error. Never a block on its own. */
  decisionSkipped?: string;
}

/**
 * Answers every question for one text. `probabilities` maps a check id to the
 * probability that its proposition is true.
 */
export type SlopClassifier = (
  text: string,
  questions: Record<string, JevQuestion>,
  signal?: AbortSignal,
) => Promise<Record<string, number>>;

/**
 * Rewrites the text in roughly half the words. It is not a judge and it is not
 * faithful: its output is put beside the draft so the author decides which one
 * earns its place. `draftFidelity` reports the facts it dropped or invented.
 */
export type SlopShrinker = (text: string, signal?: AbortSignal) => Promise<string>;

export interface OutboundRequest {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  endpoint: string;
  body?: unknown;
}

export type OutboundHook = (request: OutboundRequest) => Promise<void>;

const WRITE_METHODS = new Set(["POST", "PATCH", "PUT"]);
const PROSE_KEYS = new Set(["body", "title"]);

/** A yes/no question for the decision model. */
export interface JevQuestion {
  type: "bool";
  instructions: string;
  criteria: { true: string; false: string };
}

/**
 * A semantic check. Questions are worded so bad text answers true, except where
 * `firesWhen` is "below": then the question is positive ("does this say
 * something?") and a low probability is the failure.
 */
export interface JevCheck {
  id: string;
  question: JevQuestion;
  /** Probability boundary. At or above for "above"; at or below for "below". */
  threshold: number;
  firesWhen?: "above" | "below";
  /** What to do about it, appended to the block message. */
  fix: string;
  /** Where the threshold came from. */
  note: string;
  /**
   * Surfaces the check applies to. Omitted means every surface except titles:
   * most of these questions are about prose a title does not contain.
   */
  surfaces?: ProseSurface[];
}

/** Whether a check applies to a surface. */
export function checkApplies(check: JevCheck, surface: ProseSurface): boolean {
  const title = surface === "pr-title" || surface === "issue-title";
  if (check.surfaces) return check.surfaces.includes(surface);
  return !title;
}

/**
 * The decision-model catalog. One entry per thing this gate has learned to
 * recognize. Wording is load-bearing: the production Drew phrasing scores a
 * canned "You're absolutely right! Great catch..." at 0.39, the `slop`
 * wording here scores it at 0.70, and both leave terse engineering prose
 * under 0.2. Re-run the calibration after any wording change.
 */
export const JEV_CHECKS: readonly JevCheck[] = [
  {
    id: "slop",
    question: {
      type: "bool",
      instructions:
        "Would a senior engineer reading this on a pull request think it was written by a language model rather than a colleague? Judge the writing itself: canned acknowledgements, praise, significance claims, summary paragraphs that repeat the diff, template headings, emoji, and hedging instead of a specific claim.",
      criteria: {
        true: "Reads like generated filler — an engineer would call this slop",
        false: "Reads like a colleague who knows the code and said only what they meant",
      },
    },
    threshold: 0.4,
    fix: "Rewrite it to say what a reviewer cannot get from the diff, and stop",
    note: "Human maximum 0.29 across 161 texts; drew median 0.09, template bots 0.27+",
    surfaces: ["pr-body", "pr-title", "issue-body", "issue-title", "comment", "review", "inline"],
  },
  {
    id: "ci-prophecy",
    question: {
      type: "bool",
      instructions:
        "Does this text predict what CI, a test suite, or a runtime will do — 'this should fix the failing test', 'the suite will pass', 'CI should be green now', 'this should work' — instead of reporting a run that actually happened and what it returned?",
      criteria: {
        true: "Predicts a test, CI, or runtime outcome that nobody ran yet",
        false: "Reports what was run and what it returned, or makes no claim about outcomes",
      },
    },
    threshold: 0.85,
    fix: "Delete the prediction, or run it and report what it returned",
    note: "Matt's ask: models love to say what CI is going to say. Crafted predictions 0.95-0.99; human maximum 0.63",
  },
  {
    id: "ci-recap",
    question: {
      type: "bool",
      instructions:
        "Does this text list the commands it ran — `just test`, `just lint`, `cargo test` — or quote per-suite pass counts, instead of saying in a sentence whether it works?",
      criteria: {
        true: "It enumerates commands or counts.",
        false: "It says the tests pass or names the failure, without the command list.",
      },
    },
    threshold: 0.85,
    fix: "Say whether it works in one sentence, or name the failure. Do not list the commands or the counts; CI shows the run",
    note: "pr43 0.97, pr41 0.95, #700 original 0.96, pgbouncerctl#463 0.90; a one-line outcome 0.05; 24/106 human bodies fire — the pattern Matt calls his biggest complaint. A count-only wording missed #463 (0.30) because it listed commands without tallies",
  },
  {
    id: "praise",
    question: {
      type: "bool",
      instructions:
        "Does this text praise the work — the author's own change or a reviewer's — using words like 'nice', 'great', 'solid', 'clean', 'well done', 'good catch', 'looks good' — instead of making a claim about the code or the change?",
      criteria: {
        true: "Praises the work instead of stating a fact",
        false: "No praise; claims and findings only",
      },
    },
    threshold: 0.85,
    fix: "Delete the praise. Answer the point or state the finding",
    note: "Crafted praise 0.89-0.98; human maximum 0.49 across 161 texts",
  },
  {
    id: "says-something",
    question: {
      type: "bool",
      instructions:
        "Does this text give the reader what they need, or information they do not already have?",
      criteria: {
        true: "It answers what was asked, or reports a result, finding, or decision the reader did not know.",
        false:
          "It restates the request without answering it, describes the author's plan, or says nothing new.",
      },
    },
    threshold: 0.25,
    firesWhen: "below",
    fix: "Answer the point or report the result. A promise to look into it is not a comment",
    note: "Non-answers 0.05-0.06; terse real replies 0.50-0.79; one human hit in 161 ('bugbot run')",
  },
  {
    id: "why",
    question: {
      type: "bool",
      instructions:
        "Is this description purely mechanical — it says what was added, moved, renamed, or replaced, and treats the change as self-evidently wanted?",
      criteria: {
        true: "It narrates the mechanics and never says why the change is wanted.",
        false: "It says why the change exists, not only what it does.",
      },
    },
    threshold: 0.85,
    fix: "State why the change is wanted: what goes wrong today, what requirement changed, or what was measured. The diff already says what changed",
    note: "No-motivation bodies 0.92-0.98; 4/106 human bodies fire, each of them a what-only body with no reason stated",
    surfaces: ["pr-body", "issue-body"],
  },
  {
    id: "solution-first",
    question: {
      type: "bool",
      instructions:
        "Is this issue mostly a proposed solution — could a reader implement from it without first understanding the problem it solves?",
      criteria: {
        true: "The solution carries the issue; the problem is thin or implied.",
        false: "The problem carries the issue; any fix mentioned is secondary.",
      },
    },
    threshold: 0.8,
    fix: "Describe the problem: what is wrong, how it shows up, how to reproduce it, and what it costs. Leave the fix to whoever picks it up; a fix in the issue is a PR written in the wrong place",
    note: "Solution-only issues 0.88-0.89; 0/47 real issue bodies fire (highest 0.75, a body that already lists the fields to add)",
    surfaces: ["issue-body"],
  },
  {
    id: "self-narration",
    question: {
      type: "bool",
      instructions:
        "Does this text describe the author's own process instead of reporting something the reader needs?",
      criteria: {
        true: "It is process narration such as 'let me walk you through' with no concrete result.",
        false: "It reports a concrete result, finding, or decision.",
      },
    },
    threshold: 0.7,
    fix: "State the result. Drop the walkthrough",
    note: "2/161 human texts at 0.5, none at 0.7; the lexical meta-narration check covers the rest",
  },
] as const;

/** Whether a check fires for the given answer probability. */
export function checkFires(check: JevCheck, probability: number): boolean {
  return (check.firesWhen ?? "above") === "below"
    ? probability <= check.threshold
    : probability >= check.threshold;
}

export function jevQuestions(
  checks: readonly JevCheck[] = JEV_CHECKS,
): Record<string, JevQuestion> {
  return Object.fromEntries(checks.map((check) => [check.id, check.question]));
}

/**
 * Canned assistant register. `prose_audit` owns the detection; this is the
 * gate. `assistant.placeholder` is excluded on purpose: it fires on
 * legitimate `<details>` blocks in real bodies, so the gate uses the
 * explicit placeholder rule below instead.
 */
const FATAL_AUDIT_RULE =
  /^assistant\.(agreement|menu|offer-more|self-disclosure|cutoff-disclaimer|response-wrapper|source-gap)$/;

/**
 * Stock-phrase checks. No model: these are phrases this repo has agreed not to
 * post. Add a line, run the calibration, keep it if human text stays clean.
 */
export interface LexicalCheck {
  id: string;
  pattern: RegExp;
  detail: string;
  /** Surfaces the check applies to. Omitted means every surface except titles. */
  surfaces?: ProseSurface[];
}

export const LEXICAL_CHECKS: readonly LexicalCheck[] = [
  {
    id: "placeholder",
    pattern: /<(?:your|insert|placeholder|todo)[-_ ]?[^>\s]*>/i,
    detail: "unfilled placeholder; write the value",
  },
  {
    id: "placeholder",
    pattern: /\[(?:insert|describe|your|todo|fill in)[^\]]*\]/i,
    detail: "unfilled placeholder; write the value",
  },
  {
    id: "placeholder",
    pattern: /\b(?:TODO|TBD|FIXME)\b/,
    detail: "unfinished marker left in public text",
  },
  { id: "placeholder", pattern: /\blorem ipsum\b/i, detail: "sample text left in the text" },
  {
    id: "generated-by",
    pattern: /(?:^|[^\p{L}])generated (?:by|with)\b/iu,
    detail: "tool attribution footer; delete it",
  },
  // Templates land in comments, not in pull request bodies: real bodies carry
  // `<!-- PCI template -->` and `<details>` blocks by house convention.
  {
    id: "html-comment",
    pattern: /<!--/,
    detail: "HTML comment left in the text; delete it",
    surfaces: ["comment", "review", "inline"],
  },
  {
    id: "details-block",
    pattern: /<details[\s>]/i,
    detail: "<details> collapsible block; write the point inline",
    surfaces: ["comment", "review", "inline"],
  },
  {
    id: "checkbox-list",
    pattern: /(?:^|\n)\s*[-*]\s*\[[ xX]\]/,
    detail: "task-list checkboxes; state the outcome in a sentence",
    surfaces: ["comment", "review", "inline"],
  },
  {
    id: "invitation",
    pattern:
      /\b(?:let me know|happy to|want me to|feel free to|should i|shall i|i can also|hope (?:this|that) helps)\b/i,
    detail: "invites feedback or offers follow-up work; end on the content",
  },
  {
    id: "stack-narration",
    pattern:
      /\b(?:stack(?:ed|s)? on #\d+|this (?:pr|branch|change) stacks|in stack #\d+|stack #\d+|part of (?:the )?stack|based on #\d+)\b/i,
    detail:
      "stack membership is the stack panel's job: drop the sentence. If this PR belongs in a stack, create it with create_stack; if it already is, the panel shows its position",
    surfaces: ["pr-body", "issue-body"],
  },
  {
    id: "stack-section",
    pattern: /^\s*(?:#{1,6}\s*)?\*\*stack\*\*/im,
    detail: "the body does not need a Stack section; the stack panel shows it",
    surfaces: ["pr-body", "issue-body"],
  },
  {
    id: "meta-narration",
    pattern:
      /\b(?:let me walk you through|here'?s what i found|here is what i found|i dug into|quick summary|to summarize|in summary|tl;?dr)\b/i,
    detail: "narrates the process instead of stating the result",
  },
];

/**
 * The structural fingerprint of a generated changelog: nested bullets, plus
 * either bold-labelled entries or a body that is mostly list.
 */
export function templateShape(text: string): { bold: number; nested: number; bulletShare: number } {
  const lines = text.split("\n");
  let bold = 0;
  let nested = 0;
  let bulletWords = 0;
  for (const line of lines) {
    if (/^\s{2,}[-*+]\s+/.test(line)) {
      nested += 1;
      bulletWords += line.trim().split(/\s+/).length;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      bulletWords += line.trim().split(/\s+/).length;
      if (/^\s*[-*+]\s+\*\*[^*\n]{1,80}\*\*/.test(line)) bold += 1;
    }
  }
  const words = wordCount(text);
  return { bold, nested, bulletShare: words === 0 ? 0 : Number((bulletWords / words).toFixed(2)) };
}

/** Removes HTML tags so tag names do not read as placeholder brackets. */
const HTML_TAG = /<\/?[a-zA-Z][^>]*>/g;

function lexicalApplies(check: LexicalCheck, surface: ProseSurface): boolean {
  if (surface === "pr-title" || surface === "issue-title") return check.id === "placeholder";
  return check.surfaces === undefined || check.surfaces.includes(surface);
}

const EMOJI = /\p{Extended_Pictographic}/gu;

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

function emojiHit(text: string): SlopHit | undefined {
  const matches = text.match(EMOJI);
  if (!matches?.length) return undefined;
  const trimmed = text.trim();
  const edge = new RegExp(`^\\p{Extended_Pictographic}|\\p{Extended_Pictographic}$`, "u");
  if (matches.length >= 2) {
    return {
      rule: "emoji",
      detail: `${matches.length} emoji (${matches.slice(0, 3).join(" ")}); delete them`,
    };
  }
  if (edge.test(trimmed)) {
    return {
      rule: "emoji",
      detail: `decoration at the edge of the text (${matches[0]}); delete it`,
    };
  }
  return undefined;
}

/** Maps a write endpoint to the prose fields it may carry. */
export function outboundFields(
  method: OutboundRequest["method"],
  endpoint: string,
  payload: unknown,
): ProseField[] {
  if (!WRITE_METHODS.has(method) || payload === null || typeof payload !== "object") return [];
  const surfaces = endpointSurfaces(method, endpoint);
  const fields: ProseField[] = [];
  walkProse(payload, [], surfaces, fields);
  return fields;
}

function endpointSurfaces(
  method: string,
  endpoint: string,
): { body?: ProseSurface; title?: ProseSurface } | undefined {
  const repo = "/repos/[^/]+/[^/]+";
  const match = (pattern: string) => new RegExp(`^${repo}${pattern}`).test(endpoint);

  if (match("/pulls$") && method === "POST") return { body: "pr-body", title: "pr-title" };
  if (match("/pulls/\\d+$") && method === "PATCH") return { body: "pr-body", title: "pr-title" };
  if (match("/pulls/\\d+/reviews$") && method === "POST") return { body: "review" };
  if (match("/pulls/\\d+/reviews/\\d+$") && method === "PUT") return { body: "review" };
  if (match("/pulls/\\d+/comments$") && method === "POST") return { body: "inline" };
  if (match("/pulls/\\d+/comments/\\d+/replies$") && method === "POST") return { body: "inline" };
  if (match("/pulls/comments/\\d+$") && method === "PATCH") return { body: "inline" };
  if (match("/issues$") && method === "POST") return { body: "issue-body", title: "issue-title" };
  if (match("/issues/\\d+$") && method === "PATCH")
    return { body: "issue-body", title: "issue-title" };
  if (match("/issues/\\d+/comments$") && method === "POST") return { body: "comment" };
  if (match("/issues/comments/\\d+$") && method === "PATCH") return { body: "comment" };
  return undefined;
}

function walkProse(
  value: unknown,
  path: string[],
  surfaces: { body?: ProseSurface; title?: ProseSurface } | undefined,
  fields: ProseField[],
): void {
  if (typeof value === "string") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkProse(item, [...path, String(index + 1)], surfaces, fields));
    return;
  }
  if (value === null || typeof value !== "object") return;

  for (const [key, child] of Object.entries(value)) {
    const nextPath = [...path, key];
    if (typeof child === "string" && PROSE_KEYS.has(key)) {
      // A write the gate has no surface for is still a public write. An
      // unlabelled body gets the comment rules rather than a pass.
      const inComments = path.includes("comments");
      const declared = key === "body" ? surfaces?.body : surfaces?.title;
      const surface: ProseSurface = inComments ? "inline" : (declared ?? "comment");
      const text = child.trim();
      if (surface && text) {
        fields.push({ label: labelFor(surface, nextPath), surface, text: child });
      }
      continue;
    }
    walkProse(child, nextPath, surfaces, fields);
  }
}

function labelFor(surface: ProseSurface, path: string[]): string {
  const suffix = path.some((part) => /^\d+$/.test(part))
    ? ` ${path.filter((p) => /^\d+$/.test(p)).join(".")}`
    : "";
  switch (surface) {
    case "pr-body":
      return suffix ? `inline comment${suffix}` : "pr body";
    case "pr-title":
      return "pr title";
    case "issue-body":
      return "issue body";
    case "issue-title":
      return "issue title";
    case "review":
      return "review body";
    case "inline":
      return `inline comment${suffix}`;
    default:
      return suffix ? `comment${suffix}` : "comment";
  }
}

/** The lexical rules. No model, no network. */
export function deterministicHits(field: ProseField): SlopHit[] {
  const hits: SlopHit[] = [];

  const emoji = emojiHit(field.text);
  if (emoji) hits.push(emoji);

  if (field.surface === "pr-title" || field.surface === "issue-title") {
    const length = field.text.trim().length;
    if (length > TITLE_CHAR_BUDGET) {
      hits.push({
        rule: "title-budget",
        detail: `${length} characters, budget ${TITLE_CHAR_BUDGET}; a title is a phrase, not a sentence`,
      });
    }
    return hits;
  }

  for (const check of LEXICAL_CHECKS) {
    if (!lexicalApplies(check, field.surface)) continue;
    if (check.pattern.test(field.text)) {
      hits.push({ rule: check.id, detail: check.detail });
    }
  }

  if (field.surface === "pr-body" || field.surface === "issue-body") {
    const shape = templateShape(field.text);
    const changelog =
      shape.nested >= TEMPLATE_SHAPE_MIN_NESTED &&
      (shape.bold >= TEMPLATE_SHAPE_MIN_BOLD ||
        shape.bulletShare >= TEMPLATE_SHAPE_MIN_BULLET_SHARE);
    if (changelog) {
      hits.push({
        rule: "template-shape",
        detail: `${shape.nested} nested bullets, ${shape.bold} bold-labelled, ${Math.round(shape.bulletShare * 100)}% of the words in bullets. A body is a description, not a changelog: say why the change is wanted, what it risks, and what proves it, in prose`,
      });
    }
  }

  const audit = auditProse(field.text.replace(HTML_TAG, " "), { genre: "technical" });
  for (const finding of audit.findings) {
    if (!FATAL_AUDIT_RULE.test(finding.rule)) continue;
    hits.push({
      rule: finding.rule.replace(/^assistant\./, "assistant-"),
      detail: `${finding.message} “${finding.evidence}” — ${finding.fix}`,
    });
  }

  return hits;
}

export interface SlopGateOptions {
  /** Runs the decision model. Omitted or rejecting means the model layer is off. */
  classify?: SlopClassifier;
  /** Produces the shorter draft shown on a second read. Omitted means no second read. */
  shrink?: SlopShrinker;
  /** Session toggle. Evaluated per request so the command can flip it live. */
  enabled?: () => boolean;
  /** Called for every verdict, allowed or blocked. */
  onVerdict?: (verdict: GateVerdict, request: OutboundRequest) => void;
  signal?: () => AbortSignal | undefined;
}

export interface SlopGate {
  check(request: OutboundRequest): Promise<void>;
  audit(request: OutboundRequest): Promise<GateVerdict>;
}

const FIDELITY_URL = /https?:\/\/[^\s)\]>"']+/g;
const FIDELITY_REF = /(?:[\w.-]+\/[\w.-]+)?#\d+/g;
const FIDELITY_CODE = /`([^`\n]+)`/g;
const FIDELITY_NUMBER = /(?<![\w.#/-])\d+(?:\.\d+)?(?![\w%])/g;
const FIDELITY_MAX_REPORTED = 5;

function uniqueTokens(tokens: string[]): string[] {
  return [...new Set(tokens.map((token) => token.replace(/[.,;:]+$/, "")))];
}

/**
 * The facts a shorter draft must not lose: issue references, URLs, code spans,
 * and measured numbers. A draft that turns a local `#257` into a link to
 * another repository is a different claim, not a shorter one.
 */
export function draftFidelity(
  original: string,
  draft: string,
): { missing: string[]; added: string[]; droppedDetails: number } {
  const refs = (text: string) => uniqueTokens(text.match(FIDELITY_REF) ?? []);
  const urls = (text: string) => uniqueTokens(text.match(FIDELITY_URL) ?? []);
  const codes = (text: string) =>
    uniqueTokens(
      [...(text.matchAll(FIDELITY_CODE) as Iterable<RegExpMatchArray>)].map((match) =>
        match[1]!.trim(),
      ),
    );
  // Numbers inside a code span are already covered by the span itself.
  const numbers = (text: string) =>
    uniqueTokens(text.replace(FIDELITY_CODE, " ").match(FIDELITY_NUMBER) ?? []);

  const draftRefs = refs(draft);
  const draftUrls = urls(draft);
  // A reference inside a stack sentence is meant to be deleted by the rewrite,
  // so its absence is not drift.
  const ignorable = new Set<string>();
  for (const sentence of original.split(/(?<=[.!?])\s+/)) {
    if (!/\bstack|\bbased on\b/i.test(sentence)) continue;
    for (const ref of refs(sentence)) ignorable.add(ref);
  }
  // References and links are claims: a rewrite that drops or invents one is
  // wrong. Identifiers and numbers are the price of a shorter body, so they are
  // counted for the author to check rather than listed.
  const missing: string[] = [];
  let droppedDetails = 0;
  for (const ref of refs(original)) {
    if (!draftRefs.includes(ref) && !ignorable.has(ref)) missing.push(ref);
  }
  for (const url of urls(original)) if (!draftUrls.includes(url)) missing.push(url);
  for (const code of codes(original)) if (!draft.includes(code)) droppedDetails += 1;
  for (const number of numbers(original)) {
    const pattern = new RegExp(`(?<![\\w.#/-])${number.replace(/\./g, "\\.")}(?![\\w])`);
    if (!pattern.test(draft)) droppedDetails += 1;
  }

  const added = [
    ...draftRefs.filter((ref) => !refs(original).includes(ref)),
    ...draftUrls.filter((url) => !urls(original).includes(url)),
  ];

  return {
    missing: missing.slice(0, FIDELITY_MAX_REPORTED),
    added: added.slice(0, FIDELITY_MAX_REPORTED),
    droppedDetails,
  };
}

/** Normalized text identity, so a retry with different whitespace is the same draft. */
function reconsiderKey(field: ProseField): string {
  return `${field.surface}\u0000${field.text.trim().replace(/\s+/g, " ")}`;
}

export function createSlopGate(options: SlopGateOptions = {}): SlopGate {
  /** Drafts already shown a shorter version. The second attempt goes through. */
  const reconsidered = new Map<string, number>();

  /**
   * The verbosity question this gate can actually ask. It cannot judge whether
   * a body says more than a reviewer needs, and measurement shows no text
   * feature separates a wordy body from a tight one. So it does not judge: it
   * produces the shorter version and makes the author compare, once.
   */
  const reconsider = async (field: ProseField, verdict: GateVerdict): Promise<void> => {
    const { shrink } = options;
    if (!shrink) return;
    const words = wordCount(field.text);
    if (words < RECONSIDER_MIN_WORDS) return;
    const key = reconsiderKey(field);
    if (reconsidered.has(key)) return;

    let draft: string;
    try {
      draft = (await shrink(field.text, options.signal?.())).trim();
    } catch (error) {
      // No silent pass. A rewrite that could not run is not an approval.
      verdict.hits.push({
        rule: "second-read-failed",
        detail: `${field.label}: the shorter draft could not be produced (${error instanceof Error ? error.message : String(error)}). Nothing was sent. Retry, or turn the gate off with /slop-gate off`,
      });
      return;
    }

    const draftWords = wordCount(draft);
    if (!draft || draftWords >= words) return;

    reconsidered.set(key, Date.now());
    if (reconsidered.size > 100) {
      const oldest = reconsidered.keys().next().value;
      if (oldest !== undefined) reconsidered.delete(oldest);
    }
    const fidelity = draftFidelity(field.text, draft);
    const drift = [
      fidelity.missing.length > 0
        ? `drops ${fidelity.missing.map((t) => `“${t}”`).join(", ")}`
        : "",
      fidelity.added.length > 0 ? `invents ${fidelity.added.map((t) => `“${t}”`).join(", ")}` : "",
      fidelity.droppedDetails > 0
        ? `leaves out ${fidelity.droppedDetails} identifier${fidelity.droppedDetails === 1 ? "" : "s"} or number${fidelity.droppedDetails === 1 ? "" : "s"}`
        : "",
    ]
      .filter(Boolean)
      .join("; ");
    verdict.hits.push({
      rule: "second-read",
      detail: `${field.label}: ${words} words. A shorter draft in ${draftWords} words is below; it is not a faithful copy${drift ? ` (it ${drift})` : ""}. Send this exact text again to keep your version; it will go through.`,
      draft,
    });
  };

  const audit = async (request: OutboundRequest): Promise<GateVerdict> => {
    const fields = outboundFields(request.method, request.endpoint, request.body);
    const verdict: GateVerdict = { ok: true, hits: [], fields };
    if (fields.length === 0) return verdict;

    for (const field of fields) {
      verdict.hits.push(...deterministicHits(field));
    }

    const { classify } = options;
    if (!classify) {
      verdict.decisionSkipped = "no decision model configured";
    } else {
      // Titles get the `slop` question only; the other checks need prose.
      const targets = fields.filter((field) =>
        JEV_CHECKS.some((check) => checkApplies(check, field.surface)),
      );
      for (const field of targets) {
        const checks = JEV_CHECKS.filter((check) => checkApplies(check, field.surface));
        if (checks.length === 0) continue;
        try {
          const answers = await classify(field.text, jevQuestions(checks), options.signal?.());
          verdict.model = "jev";
          for (const check of checks) {
            const probability = answers[check.id];
            if (typeof probability !== "number") continue;
            verdict.probabilities = {
              ...verdict.probabilities,
              [check.id]: Math.max(verdict.probabilities?.[check.id] ?? 0, probability),
            };
            if (check.id === "slop") {
              verdict.probability = Math.max(verdict.probability ?? 0, probability);
            }
            if (!checkFires(check, probability)) continue;
            const direction = check.firesWhen === "below" ? "or below" : "or above";
            verdict.hits.push({
              rule: check.id,
              detail: `${field.label}: probability ${probability.toFixed(2)}, fires at ${check.threshold.toFixed(2)} ${direction}. ${check.fix}`,
            });
          }
        } catch (error) {
          // Fail closed. A check that could not run is not an approval: that is
          // exactly how the exosphere-zig#700 body got through.
          verdict.hits.push({
            rule: "check-failed",
            detail: `${field.label}: the model checks could not run (${error instanceof Error ? error.message : String(error)}). Nothing was sent. Retry, or turn the gate off with /slop-gate off`,
          });
        }
      }
    }

    const reconsiderable = fields.filter(
      (field) =>
        field.surface !== "pr-title" &&
        field.surface !== "issue-title" &&
        wordCount(field.text) >= RECONSIDER_MIN_WORDS,
    );
    for (const field of reconsiderable) {
      await reconsider(field, verdict);
    }

    verdict.ok = verdict.hits.length === 0;
    return verdict;
  };

  return {
    audit,
    async check(request) {
      if (options.enabled && !options.enabled()) return;
      const verdict = await audit(request);
      options.onVerdict?.(verdict, request);
      if (!verdict.ok) throw new Error(formatBlockMessage(verdict));
    },
  };
}

export function formatBlockMessage(verdict: GateVerdict): string {
  const secondRead = verdict.hits.some((hit) => hit.rule === "second-read");
  const lines = [
    secondRead
      ? "The slop gate held this write for a second read. Nothing was sent to GitHub."
      : "The slop gate blocked this write. Nothing was sent to GitHub.",
    "",
    `${verdict.fields.length} field${verdict.fields.length === 1 ? "" : "s"} checked: ${verdict.fields.map((field) => field.label).join(", ")}`,
  ];
  for (const hit of verdict.hits) {
    lines.push(`- ${hit.rule}: ${hit.detail}`);
    if (hit.draft) lines.push("", hit.draft, "");
  }
  if (verdict.decisionSkipped) {
    lines.push("", `The side model did not run: ${verdict.decisionSkipped}`);
  }
  lines.push(
    "",
    secondRead
      ? "Either post the shorter version, or send this exact text again if the extra words buy the reviewer something. The draft is a rewrite, not a copy: verify every fact, link, and number in it before you post it."
      : "Rewrite the text and call the tool again.",
  );
  return lines.join("\n");
}
