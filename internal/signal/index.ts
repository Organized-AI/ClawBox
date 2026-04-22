import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { createLogger } from '../logger'

const log = createLogger('Signal')

const CLAWBOX_HOME = process.env.CLAWBOX_HOME || join(homedir(), '.clawbox')
const SIGNAL_DIR = join(CLAWBOX_HOME, 'signal')
const FUNDS_FILE = join(SIGNAL_DIR, 'funds.json')
const CALLS_FILE = join(SIGNAL_DIR, 'calls.json')
const AIRTABLE_FILE = join(SIGNAL_DIR, 'airtable.json')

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

export interface AirtableConfig {
  apiKey: string
  baseId: string
  tableName: string
  viewName?: string
}

const DEFAULT_AIRTABLE: AirtableConfig = {
  apiKey: '',
  baseId: 'appQJ4zSchyLKGYd4',
  tableName: 'Funds',
  viewName: '',
}

let fundsCache: Record<string, FundProfile> = {}
let callsCache: CallSignal[] = []
let airtableCache: AirtableConfig = { ...DEFAULT_AIRTABLE }

function ensureDir(): void {
  if (!existsSync(SIGNAL_DIR)) mkdirSync(SIGNAL_DIR, { recursive: true })
}

function readJson<T>(file: string, fallback: T): T {
  try {
    if (!existsSync(file)) return fallback
    return JSON.parse(readFileSync(file, 'utf-8')) as T
  } catch (e: any) {
    log.warn(`Failed to read ${file}: ${e.message}`)
    return fallback
  }
}

function writeJson(file: string, data: unknown): void {
  try {
    ensureDir()
    writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
  } catch (e: any) {
    log.error(`Failed to write ${file}: ${e.message}`)
  }
}

export function loadSignal(): void {
  fundsCache = readJson<Record<string, FundProfile>>(FUNDS_FILE, {})
  callsCache = readJson<CallSignal[]>(CALLS_FILE, [])
  airtableCache = { ...DEFAULT_AIRTABLE, ...readJson<Partial<AirtableConfig>>(AIRTABLE_FILE, {}) }
}

// ── Funds ──

export function listFunds(): FundProfile[] {
  return Object.values(fundsCache).sort((a, b) => a.name.localeCompare(b.name))
}

export function getFund(id: string): FundProfile | undefined {
  return fundsCache[id]
}

export function upsertFund(fund: FundProfile): FundProfile {
  fundsCache[fund.id] = fund
  writeJson(FUNDS_FILE, fundsCache)
  return fund
}

export function deleteFund(id: string): void {
  delete fundsCache[id]
  writeJson(FUNDS_FILE, fundsCache)
}

export function findFundByAirtableId(recordId: string): FundProfile | undefined {
  return Object.values(fundsCache).find(f => f.airtableRecordId === recordId)
}

// ── Calls ──

export function listCalls(): CallSignal[] {
  return [...callsCache].sort((a, b) => b.createdAtMs - a.createdAtMs)
}

export function getCall(id: string): CallSignal | undefined {
  return callsCache.find(c => c.id === id)
}

export function addCall(call: CallSignal): CallSignal {
  callsCache.push(call)
  writeJson(CALLS_FILE, callsCache)
  return call
}

export function deleteCall(id: string): void {
  callsCache = callsCache.filter(c => c.id !== id)
  writeJson(CALLS_FILE, callsCache)
}

// ── Airtable config ──

export function getAirtableConfig(): AirtableConfig {
  return { ...airtableCache }
}

export function setAirtableConfig(patch: Partial<AirtableConfig>): AirtableConfig {
  airtableCache = { ...airtableCache, ...patch }
  writeJson(AIRTABLE_FILE, airtableCache)
  return { ...airtableCache }
}

loadSignal()
