import { Hono } from 'hono'
import { nanoid } from 'nanoid'
import { createLogger } from '../logger'
import {
  addCall,
  deleteCall,
  deleteFund,
  getAirtableConfig,
  getCall,
  getFund,
  listCalls,
  listFunds,
  setAirtableConfig,
  upsertFund,
  type AirtableConfig,
  type CallSignal,
  type FundProfile,
} from '../signal/index'
import { syncFundsFromAirtable } from '../signal/airtable'
import { analyzeTranscript } from '../signal/analyzer'

const log = createLogger('SignalRoute')
const signalRoutes = new Hono()

const MAX_EXCERPT_CHARS = 4000

// ── Airtable config ──

signalRoutes.get('/airtable', (c) => {
  const cfg = getAirtableConfig()
  return c.json({
    config: {
      apiKey: cfg.apiKey ? '••••••' + cfg.apiKey.slice(-4) : '',
      hasApiKey: Boolean(cfg.apiKey),
      baseId: cfg.baseId,
      tableName: cfg.tableName,
      viewName: cfg.viewName || '',
    },
  })
})

signalRoutes.put('/airtable', async (c) => {
  const body = await c.req.json<Partial<AirtableConfig> & { clearApiKey?: boolean }>()
  const patch: Partial<AirtableConfig> = {}
  if (body.clearApiKey) patch.apiKey = ''
  else if (typeof body.apiKey === 'string' && body.apiKey.trim()) patch.apiKey = body.apiKey.trim()
  if (typeof body.baseId === 'string') patch.baseId = body.baseId.trim()
  if (typeof body.tableName === 'string') patch.tableName = body.tableName.trim()
  if (typeof body.viewName === 'string') patch.viewName = body.viewName.trim()
  const updated = setAirtableConfig(patch)
  return c.json({
    success: true,
    config: {
      apiKey: updated.apiKey ? '••••••' + updated.apiKey.slice(-4) : '',
      hasApiKey: Boolean(updated.apiKey),
      baseId: updated.baseId,
      tableName: updated.tableName,
      viewName: updated.viewName || '',
    },
  })
})

signalRoutes.post('/airtable/sync', async (c) => {
  const cfg = getAirtableConfig()
  if (!cfg.apiKey) return c.json({ error: 'Airtable API key not configured' }, 400)
  try {
    const result = await syncFundsFromAirtable(cfg)
    return c.json({ success: true, synced: result.synced })
  } catch (e: any) {
    log.error(`Airtable sync failed: ${e.message}`)
    return c.json({ error: e.message }, 500)
  }
})

// ── Funds ──

signalRoutes.get('/funds', (c) => {
  return c.json({ funds: listFunds() })
})

signalRoutes.post('/funds', async (c) => {
  const body = await c.req.json<Partial<FundProfile>>()
  if (!body.name?.trim()) return c.json({ error: 'name is required' }, 400)
  const now = Date.now()
  const fund: FundProfile = {
    id: body.id?.trim() || nanoid(10),
    name: body.name.trim(),
    thesis: body.thesis?.trim() || '',
    stage: body.stage?.trim() || '',
    checkSize: body.checkSize?.trim() || '',
    sectors: Array.isArray(body.sectors) ? body.sectors.filter(Boolean).map(s => s.trim()) : [],
    redFlags: body.redFlags?.trim() || '',
    notes: body.notes?.trim() || '',
    source: 'manual',
    createdAtMs: now,
    updatedAtMs: now,
  }
  return c.json({ fund: upsertFund(fund) })
})

signalRoutes.patch('/funds/:id', async (c) => {
  const id = decodeURIComponent(c.req.param('id'))
  const existing = getFund(id)
  if (!existing) return c.json({ error: 'fund not found' }, 404)
  const body = await c.req.json<Partial<FundProfile>>()
  const updated: FundProfile = {
    ...existing,
    name: body.name?.trim() ?? existing.name,
    thesis: body.thesis?.trim() ?? existing.thesis,
    stage: body.stage?.trim() ?? existing.stage,
    checkSize: body.checkSize?.trim() ?? existing.checkSize,
    sectors: Array.isArray(body.sectors) ? body.sectors.filter(Boolean).map(s => s.trim()) : existing.sectors,
    redFlags: body.redFlags?.trim() ?? existing.redFlags,
    notes: body.notes?.trim() ?? existing.notes,
    updatedAtMs: Date.now(),
  }
  return c.json({ fund: upsertFund(updated) })
})

signalRoutes.delete('/funds/:id', (c) => {
  const id = decodeURIComponent(c.req.param('id'))
  deleteFund(id)
  return c.json({ success: true })
})

// ── Calls ──

signalRoutes.get('/calls', (c) => {
  return c.json({ calls: listCalls() })
})

signalRoutes.get('/calls/:id', (c) => {
  const id = decodeURIComponent(c.req.param('id'))
  const call = getCall(id)
  if (!call) return c.json({ error: 'call not found' }, 404)
  return c.json({ call })
})

signalRoutes.post('/calls/analyze', async (c) => {
  const body = await c.req.json<{
    fundId?: string
    founderName?: string
    callDate?: string
    transcript?: string
  }>()

  const transcript = (body.transcript || '').trim()
  if (!transcript) return c.json({ error: 'transcript is required' }, 400)

  const fund = body.fundId ? getFund(body.fundId) || null : null
  if (body.fundId && !fund) return c.json({ error: 'fund not found' }, 404)

  try {
    const result = await analyzeTranscript({
      fund,
      founderName: body.founderName?.trim() || '',
      callDate: body.callDate?.trim() || new Date().toISOString().slice(0, 10),
      transcript,
    })

    const excerpt = transcript.length > MAX_EXCERPT_CHARS
      ? `${transcript.slice(0, MAX_EXCERPT_CHARS)}…`
      : transcript

    const call: CallSignal = {
      id: nanoid(12),
      fundId: fund?.id ?? null,
      fundName: fund?.name ?? 'Unassigned',
      founderName: body.founderName?.trim() || 'Unknown',
      callDate: body.callDate?.trim() || new Date().toISOString().slice(0, 10),
      transcriptExcerpt: excerpt,
      createdAtMs: Date.now(),
      ...result,
    }

    return c.json({ call: addCall(call) })
  } catch (e: any) {
    log.error(`Call analysis failed: ${e.message}`)
    return c.json({ error: e.message }, 500)
  }
})

signalRoutes.delete('/calls/:id', (c) => {
  const id = decodeURIComponent(c.req.param('id'))
  deleteCall(id)
  return c.json({ success: true })
})

export { signalRoutes }
