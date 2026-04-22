import { createLogger } from '../logger'
import {
  callOpenclawDefaultModelChatCompletion,
  getOpenclawDefaultModelTarget,
} from '../providers/openclaw-completions'
import type { CallSignal, FundProfile, RedFlagHit, SentimentScores } from './index'

const log = createLogger('SignalAnalyzer')

export interface AnalyzeInput {
  fund: FundProfile | null
  founderName: string
  callDate: string
  transcript: string
}

export type AnalyzeResult = Omit<CallSignal, 'id' | 'fundId' | 'fundName' | 'founderName' | 'callDate' | 'transcriptExcerpt' | 'createdAtMs'>

const MAX_EXCERPT_CHARS = 20_000

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max)}\n\n…[truncated ${text.length - max} chars]`
}

function clampScore(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(0, Math.min(10, Math.round(n * 10) / 10))
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback
}

function parseRedFlags(raw: unknown): RedFlagHit[] {
  return asArray(raw)
    .map((item): RedFlagHit | null => {
      if (!item || typeof item !== 'object') return null
      const quote = asString((item as any).quote)
      const reason = asString((item as any).reason)
      if (!quote && !reason) return null
      return { quote, reason }
    })
    .filter((item): item is RedFlagHit => item !== null)
    .slice(0, 8)
}

function parsePrompts(raw: unknown): string[] {
  return asArray(raw)
    .map(item => asString(item))
    .filter(Boolean)
    .slice(0, 8)
}

function parseSentiment(raw: unknown): SentimentScores {
  const obj = (raw && typeof raw === 'object') ? (raw as any) : {}
  return {
    enthusiasm: clampScore(obj.enthusiasm, 5),
    thesisAlignment: clampScore(obj.thesisAlignment ?? obj.alignment, 5),
    concern: clampScore(obj.concern, 5),
  }
}

function stripCodeFence(text: string): string {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (match) return match[1].trim()
  return text.trim()
}

function buildFundBlock(fund: FundProfile | null): string {
  if (!fund) {
    return 'No fund thesis loaded. Use neutral VC-grade judgment.'
  }
  const lines = [
    `Fund: ${fund.name}`,
    fund.thesis ? `Thesis: ${fund.thesis}` : '',
    fund.stage ? `Stage: ${fund.stage}` : '',
    fund.checkSize ? `Check size: ${fund.checkSize}` : '',
    fund.sectors?.length ? `Sectors: ${fund.sectors.join(', ')}` : '',
    fund.redFlags ? `Red flags / anti-thesis: ${fund.redFlags}` : '',
    fund.notes ? `Notes: ${fund.notes}` : '',
  ].filter(Boolean)
  return lines.join('\n')
}

const SYSTEM_PROMPT = `You are a senior VC partner's analyst. You are given:
1. A fund's investment thesis and filters.
2. A transcript of a call between a founder and someone at the fund.

Produce a structured report for the VC. Focus on:
- How well the founder aligns with this fund's thesis.
- Sentiment signals from the founder (enthusiasm, evasiveness, concern-inducing moments).
- Specific red flags (with direct quotes where possible).
- Fact-finding prompts the VC should use in the next conversation to resolve open risks.
- Short coaching for the VC on how to run the next meeting.

Return ONLY a single JSON object, no prose, no code fence. Schema:
{
  "rating": number (0-10, fit for this fund),
  "sentiment": { "enthusiasm": 0-10, "thesisAlignment": 0-10, "concern": 0-10 },
  "redFlags": [ { "quote": "...", "reason": "..." } ],
  "factFindingPrompts": [ "question 1", "question 2" ],
  "coachingForVc": "1-3 sentences",
  "summary": "3-5 sentence executive summary"
}
If the transcript is too short or unrelated, still return the schema with best-effort values and summary="Insufficient signal".`

function emptyResult(summary: string): AnalyzeResult {
  return {
    rating: 0,
    sentiment: { enthusiasm: 0, thesisAlignment: 0, concern: 0 },
    redFlags: [],
    factFindingPrompts: [],
    coachingForVc: '',
    summary,
  }
}

export async function analyzeTranscript(input: AnalyzeInput): Promise<AnalyzeResult> {
  const target = getOpenclawDefaultModelTarget()
  if (!target) {
    throw new Error('OpenClaw default model not configured. Open Settings and pick a model first.')
  }

  const transcript = truncate(input.transcript.trim(), MAX_EXCERPT_CHARS)
  if (!transcript) {
    return emptyResult('Empty transcript')
  }

  const userBlock = [
    buildFundBlock(input.fund),
    '',
    `Founder: ${input.founderName || 'Unknown'}`,
    `Call date: ${input.callDate || 'Unknown'}`,
    '',
    'Transcript:',
    transcript,
  ].join('\n')

  let raw: string
  try {
    raw = await callOpenclawDefaultModelChatCompletion(
      [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userBlock },
      ],
      { maxTokens: 1200, temperature: 0.3 },
    )
  } catch (e: any) {
    log.error(`LLM call failed: ${e.message}`)
    throw e
  }

  let parsed: any
  try {
    parsed = JSON.parse(stripCodeFence(raw))
  } catch (e: any) {
    log.warn(`Failed to parse model JSON, falling back. Raw: ${raw.slice(0, 300)}`)
    return { ...emptyResult('Model returned non-JSON output'), summary: raw.slice(0, 600) }
  }

  return {
    rating: clampScore(parsed.rating, 5),
    sentiment: parseSentiment(parsed.sentiment),
    redFlags: parseRedFlags(parsed.redFlags),
    factFindingPrompts: parsePrompts(parsed.factFindingPrompts),
    coachingForVc: asString(parsed.coachingForVc),
    summary: asString(parsed.summary) || 'No summary produced.',
    model: target.model,
  }
}
