import { createLogger } from '../logger'
import type { AirtableConfig, FundProfile } from './index'
import { findFundByAirtableId, upsertFund } from './index'

const log = createLogger('SignalAirtable')

interface AirtableRecord {
  id: string
  fields: Record<string, unknown>
  createdTime?: string
}

interface AirtableListResponse {
  records: AirtableRecord[]
  offset?: string
}

function str(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(str).filter(Boolean).join(', ')
  if (value && typeof value === 'object' && 'name' in (value as any)) return String((value as any).name || '')
  return ''
}

function arr(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(str).filter(Boolean)
  }
  const s = str(value)
  if (!s) return []
  return s.split(/[,;\n]+/).map(v => v.trim()).filter(Boolean)
}

function pickField(fields: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (key in fields && fields[key] != null && fields[key] !== '') return fields[key]
    const lower = key.toLowerCase()
    for (const actual of Object.keys(fields)) {
      if (actual.toLowerCase() === lower) return fields[actual]
    }
  }
  return undefined
}

function recordToFund(record: AirtableRecord): FundProfile {
  const f = record.fields
  const name = str(pickField(f, ['Fund Name', 'Name', 'Fund', 'Firm'])) || 'Untitled fund'
  const thesis = str(pickField(f, ['Thesis', 'Investment Thesis', 'Focus', 'Description']))
  const stage = str(pickField(f, ['Stage', 'Stages', 'Investment Stage']))
  const checkSize = str(pickField(f, ['Check Size', 'Check', 'Typical Check', 'Ticket Size']))
  const sectors = arr(pickField(f, ['Sectors', 'Sector', 'Industries', 'Industry', 'Verticals']))
  const redFlags = str(pickField(f, ['Red Flags', 'Deal Breakers', 'Anti-Thesis']))
  const notes = str(pickField(f, ['Notes', 'Additional Notes', 'Comments']))

  const existing = findFundByAirtableId(record.id)
  const now = Date.now()

  return {
    id: existing?.id || record.id,
    name,
    thesis,
    stage,
    checkSize,
    sectors,
    redFlags,
    notes,
    source: 'airtable',
    airtableRecordId: record.id,
    createdAtMs: existing?.createdAtMs ?? now,
    updatedAtMs: now,
  }
}

async function fetchPage(config: AirtableConfig, offset?: string): Promise<AirtableListResponse> {
  const params = new URLSearchParams()
  if (config.viewName) params.set('view', config.viewName)
  params.set('pageSize', '100')
  if (offset) params.set('offset', offset)

  const url = `https://api.airtable.com/v0/${encodeURIComponent(config.baseId)}/${encodeURIComponent(config.tableName)}?${params}`
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${config.apiKey}` },
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Airtable ${res.status}: ${body.slice(0, 300) || res.statusText}`)
  }

  return res.json() as Promise<AirtableListResponse>
}

export async function syncFundsFromAirtable(config: AirtableConfig): Promise<{ synced: number; funds: FundProfile[] }> {
  if (!config.apiKey) throw new Error('Airtable API key not configured')
  if (!config.baseId) throw new Error('Airtable base ID not configured')
  if (!config.tableName) throw new Error('Airtable table name not configured')

  const funds: FundProfile[] = []
  let offset: string | undefined

  do {
    const page = await fetchPage(config, offset)
    for (const record of page.records || []) {
      const fund = recordToFund(record)
      funds.push(upsertFund(fund))
    }
    offset = page.offset
  } while (offset)

  log.info(`Synced ${funds.length} funds from Airtable`)
  return { synced: funds.length, funds }
}
