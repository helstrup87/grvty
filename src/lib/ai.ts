/**
 * Claude integration for Grvty.
 *
 * Principle: AI recommends, estimates and drafts – people review, approve and agree.
 * Nothing returned from here is shown to others or becomes binding until a person
 * has reviewed and approved it in the UI.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { env } from "./env";

export class AiUnavailableError extends Error {
  constructor(message = "AI is not configured (set ANTHROPIC_API_KEY)") {
    super(message);
  }
}

export class AiRefusalError extends Error {}

let _client: Anthropic | null = null;
function client() {
  if (!env.aiEnabled) throw new AiUnavailableError();
  if (!_client) _client = new Anthropic();
  return _client;
}

// Server-side fallback: if the model declines on safety grounds, the API retries on a
// server-defined fallback model inside the same call.
const fallback = () => ({
  betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
});

export type ChatTurn = { role: "user" | "assistant"; content: string };

function languageName(locale: string) {
  return locale === "en" ? "English" : "Danish";
}

function textOf(msg: Anthropic.Beta.BetaMessage) {
  if (msg.stop_reason === "refusal") throw new AiRefusalError("The AI declined to answer this request.");
  return msg.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

async function chat(system: string, turns: ChatTurn[], effort: "low" | "medium" | "high" = "low") {
  const res = await client().beta.messages.create({
    model: env.aiModel,
    max_tokens: 4000,
    system,
    messages: turns.length ? turns : [{ role: "user", content: "Start." }],
    output_config: { effort },
    ...fallback(),
  });
  return textOf(res);
}

async function structured<T extends z.ZodType>(
  schema: T,
  system: string,
  content: Anthropic.Beta.BetaContentBlockParam[] | string,
  effort: "low" | "medium" | "high" = "medium",
): Promise<z.infer<T>> {
  const res = await client().beta.messages.parse({
    model: env.aiModel,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content }],
    output_config: { effort, format: betaZodOutputFormat(schema) },
    ...fallback(),
  });
  if (res.stop_reason === "refusal") throw new AiRefusalError("The AI declined to answer this request.");
  if (!res.parsed_output) throw new Error("The AI response could not be parsed.");
  return res.parsed_output as z.infer<T>;
}

// ─────────────────────────────────────────────────────────────
// 1. CV analysis
// ─────────────────────────────────────────────────────────────

export const CvProfileSchema = z.object({
  name: z.string().describe("Full name, empty string if unknown"),
  headline: z.string().describe("Short professional headline, max 80 characters"),
  summary: z.string().describe("3-5 sentence professional summary written in third person"),
  yearsExperience: z.number().int().describe("Estimated years of professional experience"),
  capabilities: z.array(z.string()).describe("5-12 concrete capabilities/skills"),
  industries: z.array(z.string()).describe("Industries the person has worked in"),
  responsibilities: z.string().describe("Typical responsibilities and scope, 1-3 sentences"),
  education: z.string().describe("Degrees and education, one line each"),
  certifications: z.array(z.object({ name: z.string(), issuer: z.string() })),
  languages: z.array(z.string()),
  experiences: z
    .array(
      z.object({
        title: z.string().describe("Role title"),
        organisation: z.string().describe("Employer or client, empty string if unknown"),
        start: z.string().describe("Start month as YYYY-MM, empty string if unknown"),
        end: z.string().describe("End month as YYYY-MM, empty string if it is the current role or unknown"),
        description: z.string().describe("1-2 sentences on scope and responsibility"),
        results: z.array(z.string()).describe("Concrete, measurable results stated in the CV for this role, max 4. Empty if none are stated"),
      }),
    )
    .describe("Roles, newest first, max 12"),
});
export type CvProfile = z.infer<typeof CvProfileSchema>;

export async function analyseCv(
  file: { data: Buffer; mimeType: string; text?: string },
  locale: string,
): Promise<CvProfile> {
  const system = `You extract a structured professional profile from a CV for Grvty, an exchange for senior independent professionals.
Only use information present in the CV – never invent employers, degrees, results or certifications. When unsure, leave fields empty.
Results must be stated in the CV; do not turn responsibilities into results.
Write all free-text fields in ${languageName(locale)}.`;
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (file.mimeType === "application/pdf" && file.data.length > 0) {
    content.push({
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: file.data.toString("base64") },
    });
  } else {
    content.push({ type: "text", text: `<cv>\n${file.text ?? ""}\n</cv>` });
  }
  content.push({ type: "text", text: "Extract the profile from this CV." });
  return structured(CvProfileSchema, system, content, "medium");
}

// ─────────────────────────────────────────────────────────────
// 2. CV-byggeren: overskrift og resumé skrevet om ud fra bekræftede data
// ─────────────────────────────────────────────────────────────

export const ProfileIntroSchema = z.object({
  headline: z.string().describe("Short professional headline, max 80 characters"),
  summary: z.string().describe("3-5 sentences in first person: what they take responsibility for, for whom, and with which results"),
});

export async function draftProfileIntro(locale: string, context: string) {
  return structured(
    ProfileIntroSchema,
    `You write the headline and summary for a senior independent professional's profile on Grvty, an exchange where companies find interim and fractional talent.
Only use the facts given – never invent employers, numbers or results. Be concrete and plain, no buzzwords. Write in ${languageName(locale)}.`,
    `<profile>\n${context}\n</profile>`,
    "low",
  );
}

// ─────────────────────────────────────────────────────────────
// 3. Client scoping interview
// ─────────────────────────────────────────────────────────────

export function scopingSystem(locale: string, context: string) {
  return `You are Grvty's scoping assistant. You interview a company (or a member bringing in an opportunity) to turn a vague request into a clear, realistic scope that can become a Statement of Work.
Speak ${languageName(locale)}. Ask ONE focused question per message. Be constructively challenging: question assumptions such as durations that "felt safe" – e.g. "Which deliverables need six months? What should be true by month five that isn't by month three?".
Uncover: the business problem, expected outcome, concrete deliverables, needed capabilities, dependencies (vendors, internal people, data access), risks and assumptions, timing, budget expectations and working form (remote/on-site).
When you have enough (usually 6-10 questions), tell them they can press "Create scope draft".
You recommend and estimate; qualified people on both sides validate and agree the final scope.

What we know so far:
${context}`;
}

export async function scopingTurn(locale: string, context: string, turns: ChatTurn[]) {
  return chat(scopingSystem(locale, context), turns, "medium");
}

export const ScopeSchema = z.object({
  title: z.string().describe("Short assignment title"),
  businessProblem: z.string(),
  expectedOutcome: z.string(),
  deliverables: z.array(z.string()),
  capabilities: z.array(z.string()),
  dependencies: z.array(z.string()),
  risks: z.array(z.string()).describe("Risks and assumptions"),
  durationWeeks: z.number().int().describe("Realistic duration in weeks"),
  effortDays: z.number().describe("Estimated total effort in consultant days"),
  budgetMin: z.number().describe("Low end of budget range in DKK excl. VAT and Grvty fee"),
  budgetMax: z.number().describe("High end of budget range in DKK excl. VAT and Grvty fee"),
  contingencyPct: z.number().describe("Recommended contingency in percent, e.g. 15"),
  location: z.enum(["REMOTE", "HYBRID", "ON_SITE"]),
  rationale: z.string().describe("Short explanation of the estimate and how it differs from the original request"),
});
export type Scope = z.infer<typeof ScopeSchema>;

export async function summariseScoping(locale: string, context: string, turns: ChatTurn[]) {
  const transcript = turns.map((t) => `${t.role === "user" ? "Client" : "Assistant"}: ${t.content}`).join("\n");
  return structured(
    ScopeSchema,
    `Turn a scoping interview into a realistic scope for a Statement of Work. Base the estimate on typical senior consultant rates in Denmark (DKK 7,000-10,000 per day) unless the conversation says otherwise. Write free text in ${languageName(locale)}.`,
    `<context>\n${context}\n</context>\n<transcript>\n${transcript}\n</transcript>`,
    "high",
  );
}

// ─────────────────────────────────────────────────────────────
// 4. Matching
// ─────────────────────────────────────────────────────────────

export const MatchResultSchema = z.object({
  matches: z.array(
    z.object({
      candidateId: z.string(),
      score: z.number().int().describe("0-100 fit score"),
      rationale: z.string().describe("1-2 sentences explaining the fit and any gaps"),
    }),
  ),
});

export interface MatchCandidate {
  id: string;
  text: string; // anonymised profile description
}

/**
 * Ranks candidates for a need. Candidate texts must be anonymised (no names / contact
 * details) – the AI only needs capabilities, experience, availability and terms.
 */
export async function rankCandidates(locale: string, need: string, candidates: MatchCandidate[], limit = 10) {
  if (candidates.length === 0) return [];
  const list = candidates.map((c) => `<candidate id="${c.id}">\n${c.text}\n</candidate>`).join("\n");
  const out = await structured(
    MatchResultSchema,
    `You match needs with independent professionals on Grvty. Score each candidate's fit (0-100) considering capabilities, experience, industries, availability, location and commercial terms. Be honest about gaps. Return at most ${limit} candidates with score >= 40, best first. Write rationales in ${languageName(locale)}. Recommendations are not commitments.`,
    `<need>\n${need}\n</need>\n<candidates>\n${list}\n</candidates>`,
    "medium",
  );
  const ids = new Set(candidates.map((c) => c.id));
  return out.matches
    .filter((m) => ids.has(m.candidateId))
    .map((m) => ({ ...m, score: Math.max(0, Math.min(100, Math.round(m.score))) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
