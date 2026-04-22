export interface FundProfile {
  id: string
  name: string
  thesis: string
  stage: string
  checkSize: string
  sectors: string[]
  redFlags: string
  notes: string
  source: 'manual' | 'airtable'
  airtableRecordId?: string
  createdAtMs: number
  updatedAtMs: number
}

export interface SentimentScores {
  enthusiasm: number
  thesisAlignment: number
  concern: number
}

export interface RedFlagHit {
  quote: string
  reason: string
}

export interface CallSignal {
  id: string
  fundId: string | null
  fundName: string
  founderName: string
  callDate: string
  transcriptExcerpt: string
  rating: number
  sentiment: SentimentScores
  redFlags: RedFlagHit[]
  factFindingPrompts: string[]
  coachingForVc: string
  summary: string
  model?: string
  createdAtMs: number
}

export interface AirtableConfigView {
  apiKey: string
  hasApiKey: boolean
  baseId: string
  tableName: string
  viewName: string
}

export interface AirtableConfigPatch {
  apiKey?: string
  clearApiKey?: boolean
  baseId?: string
  tableName?: string
  viewName?: string
}

export interface AnalyzeCallInput {
  fundId?: string
  founderName: string
  callDate: string
  transcript: string
}
