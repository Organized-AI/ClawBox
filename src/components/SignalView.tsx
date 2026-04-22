import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Download,
  Key,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSignalStore } from '@/store/signal'
import type { CallSignal, FundProfile } from '@/types/signal'

interface FundFormState {
  id?: string
  name: string
  thesis: string
  stage: string
  checkSize: string
  sectors: string
  redFlags: string
  notes: string
}

const EMPTY_FUND_FORM: FundFormState = {
  name: '',
  thesis: '',
  stage: '',
  checkSize: '',
  sectors: '',
  redFlags: '',
  notes: '',
}

function formatDate(ms: number): string {
  try {
    return new Date(ms).toLocaleString()
  } catch {
    return ''
  }
}

function toFundForm(fund: FundProfile): FundFormState {
  return {
    id: fund.id,
    name: fund.name,
    thesis: fund.thesis,
    stage: fund.stage,
    checkSize: fund.checkSize,
    sectors: (fund.sectors || []).join(', '),
    redFlags: fund.redFlags,
    notes: fund.notes,
  }
}

function fromFundForm(form: FundFormState): Partial<FundProfile> {
  const sectors = form.sectors
    .split(/[,;\n]+/)
    .map(s => s.trim())
    .filter(Boolean)
  return {
    id: form.id,
    name: form.name.trim(),
    thesis: form.thesis.trim(),
    stage: form.stage.trim(),
    checkSize: form.checkSize.trim(),
    sectors,
    redFlags: form.redFlags.trim(),
    notes: form.notes.trim(),
  }
}

// ── Airtable panel ──

function AirtablePanel() {
  const { t } = useTranslation()
  const { airtable, syncing, loadAirtableConfig, updateAirtableConfig, syncAirtable } = useSignalStore()
  const [open, setOpen] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [baseId, setBaseId] = useState('')
  const [tableName, setTableName] = useState('')
  const [viewName, setViewName] = useState('')
  const [savingConfig, setSavingConfig] = useState(false)
  const [lastSyncInfo, setLastSyncInfo] = useState<string | null>(null)

  useEffect(() => {
    if (!airtable) loadAirtableConfig()
  }, [])

  useEffect(() => {
    if (open && airtable) {
      setApiKey('')
      setBaseId(airtable.baseId)
      setTableName(airtable.tableName)
      setViewName(airtable.viewName || '')
    }
  }, [open, airtable])

  const handleSaveConfig = async () => {
    setSavingConfig(true)
    try {
      const patch: any = { baseId, tableName, viewName }
      if (apiKey.trim()) patch.apiKey = apiKey.trim()
      await updateAirtableConfig(patch)
      setOpen(false)
    } finally {
      setSavingConfig(false)
    }
  }

  const handleSync = async () => {
    try {
      const count = await syncAirtable()
      setLastSyncInfo(t('signal.syncedCount', { count }))
    } catch {}
  }

  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Download className="h-4 w-4 text-primary" />
            {t('signal.airtableTitle')}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground truncate">
            {airtable?.hasApiKey
              ? t('signal.airtableConnected', { base: airtable.baseId, table: airtable.tableName })
              : t('signal.airtableNotConfigured')}
          </p>
          {lastSyncInfo && <p className="mt-1 text-xs text-primary">{lastSyncInfo}</p>}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Key className="h-3.5 w-3.5" />
            {t('signal.configure')}
          </Button>
          <Button
            size="sm"
            onClick={handleSync}
            disabled={syncing || !airtable?.hasApiKey}
          >
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {t('signal.syncNow')}
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('signal.airtableDialogTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.apiKey')}</label>
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={airtable?.hasApiKey ? airtable.apiKey : 'pat...'}
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-muted-foreground">{t('signal.apiKeyHint')}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.baseId')}</label>
              <Input value={baseId} onChange={(e) => setBaseId(e.target.value)} placeholder="appQJ4zSchyLKGYd4" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.tableName')}</label>
              <Input value={tableName} onChange={(e) => setTableName(e.target.value)} placeholder="Funds" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.viewNameOptional')}</label>
              <Input value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="" />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="compact" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="compact" onClick={handleSaveConfig} disabled={savingConfig}>
              {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {t('common.save')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Fund list ──

function FundCard({
  fund,
  selected,
  onSelect,
  onEdit,
  onDelete,
}: {
  fund: FundProfile
  selected: boolean
  onSelect: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const thesisPreview = fund.thesis.slice(0, 140)

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    onDelete()
    setConfirmDelete(false)
  }

  return (
    <div
      className={`border rounded-lg p-3 cursor-pointer transition-colors group ${
        selected ? 'border-primary bg-primary/5' : 'hover:bg-accent/40'
      }`}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
            <span className="font-medium text-sm truncate">{fund.name}</span>
            {fund.source === 'airtable' && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">
                {t('signal.airtable')}
              </span>
            )}
          </div>
          {thesisPreview && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{thesisPreview}</p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-1">
            {fund.stage && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-primary/10 text-primary">{fund.stage}</span>
            )}
            {fund.checkSize && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground">{fund.checkSize}</span>
            )}
          </div>
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit() }}
            className="p-1 rounded hover:bg-muted"
            title={t('common.edit')}
          >
            <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
          <button
            onClick={handleDeleteClick}
            onBlur={() => setConfirmDelete(false)}
            className={`p-1 rounded ${confirmDelete ? 'bg-destructive/10 text-destructive' : 'hover:bg-muted text-muted-foreground'}`}
            title={confirmDelete ? t('signal.confirmDelete') : t('common.delete')}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

function FundEditorDialog({
  open,
  initial,
  onClose,
}: {
  open: boolean
  initial: FundFormState | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { createFund, updateFund } = useSignalStore()
  const [form, setForm] = useState<FundFormState>(EMPTY_FUND_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) setForm(initial ?? EMPTY_FUND_FORM)
  }, [open, initial])

  const setField = <K extends keyof FundFormState>(key: K, value: FundFormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const payload = fromFundForm(form)
      if (form.id) await updateFund(form.id, payload)
      else await createFund(payload)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{form.id ? t('signal.editFund') : t('signal.newFund')}</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.fundName')} *</label>
            <Input value={form.name} onChange={(e) => setField('name', e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.thesis')}</label>
            <Textarea value={form.thesis} onChange={(e) => setField('thesis', e.target.value)} rows={4} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.stage')}</label>
              <Input value={form.stage} onChange={(e) => setField('stage', e.target.value)} placeholder="Seed, Series A" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">{t('signal.checkSize')}</label>
              <Input value={form.checkSize} onChange={(e) => setField('checkSize', e.target.value)} placeholder="$500K–$2M" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.sectors')}</label>
            <Input
              value={form.sectors}
              onChange={(e) => setField('sectors', e.target.value)}
              placeholder="AI, fintech, devtools"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.redFlags')}</label>
            <Textarea value={form.redFlags} onChange={(e) => setField('redFlags', e.target.value)} rows={3} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.notes')}</label>
            <Textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} rows={3} />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" size="compact" onClick={onClose}>{t('common.cancel')}</Button>
          <Button size="compact" onClick={handleSave} disabled={saving || !form.name.trim()}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {t('common.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Call analyzer + report ──

function SentimentBar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(0, Math.min(100, (value / 10) * 100))
  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground mb-1">
        <span>{label}</span>
        <span className="font-mono">{value.toFixed(1)}</span>
      </div>
      <div className="h-1.5 rounded bg-muted overflow-hidden">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function CallReport({ call, onDelete }: { call: CallSignal; onDelete: () => void }) {
  const { t } = useTranslation()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = () => {
    if (!confirmDelete) { setConfirmDelete(true); return }
    onDelete()
  }

  return (
    <div className="rounded-lg border bg-background/60 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{call.founderName}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-sm text-muted-foreground">{call.fundName}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {call.callDate} · {formatDate(call.createdAtMs)} {call.model ? `· ${call.model}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <div className="text-2xl font-bold tabular-nums">{call.rating.toFixed(1)}</div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{t('signal.fitScore')}</div>
          </div>
          <button
            onClick={handleDelete}
            onBlur={() => setConfirmDelete(false)}
            className={`p-1.5 rounded ${confirmDelete ? 'bg-destructive/10 text-destructive' : 'hover:bg-muted text-muted-foreground'}`}
            title={confirmDelete ? t('signal.confirmDelete') : t('common.delete')}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <SentimentBar label={t('signal.enthusiasm')} value={call.sentiment.enthusiasm} />
        <SentimentBar label={t('signal.alignment')} value={call.sentiment.thesisAlignment} />
        <SentimentBar label={t('signal.concern')} value={call.sentiment.concern} />
      </div>

      {call.summary && (
        <div>
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{t('signal.summary')}</h4>
          <p className="text-sm whitespace-pre-wrap">{call.summary}</p>
        </div>
      )}

      {call.redFlags.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-destructive uppercase tracking-wide mb-1 flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" />
            {t('signal.redFlags')}
          </h4>
          <ul className="space-y-2">
            {call.redFlags.map((flag, i) => (
              <li key={i} className="rounded-md bg-destructive/5 border border-destructive/20 p-2.5">
                {flag.quote && <p className="text-sm italic text-foreground/90">&ldquo;{flag.quote}&rdquo;</p>}
                {flag.reason && <p className="text-xs text-muted-foreground mt-1">{flag.reason}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {call.factFindingPrompts.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
            {t('signal.factFindingPrompts')}
          </h4>
          <ol className="space-y-1 list-decimal list-inside text-sm">
            {call.factFindingPrompts.map((prompt, i) => (
              <li key={i}>{prompt}</li>
            ))}
          </ol>
        </div>
      )}

      {call.coachingForVc && (
        <div>
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{t('signal.coachingForVc')}</h4>
          <p className="text-sm">{call.coachingForVc}</p>
        </div>
      )}
    </div>
  )
}

function CallAnalyzer({ selectedFund }: { selectedFund: FundProfile | null }) {
  const { t } = useTranslation()
  const { analyzeCall, analyzing, calls, deleteCall } = useSignalStore()
  const [founderName, setFounderName] = useState('')
  const [callDate, setCallDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [transcript, setTranscript] = useState('')
  const [latestCallId, setLatestCallId] = useState<string | null>(null)

  const latest = useMemo(() => calls.find(c => c.id === latestCallId) || calls[0] || null, [calls, latestCallId])
  const relevantCalls = useMemo(() => {
    if (!selectedFund) return calls.slice(0, 10)
    return calls.filter(c => c.fundId === selectedFund.id).slice(0, 10)
  }, [calls, selectedFund])

  const handleAnalyze = async () => {
    if (!transcript.trim()) return
    try {
      const call = await analyzeCall({
        fundId: selectedFund?.id,
        founderName: founderName.trim(),
        callDate,
        transcript,
      })
      setLatestCallId(call.id)
      setTranscript('')
      setFounderName('')
    } catch {}
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Wand2 className="h-4 w-4 text-primary" />
          {t('signal.analyzeTitle')}
        </div>

        {selectedFund ? (
          <div className="rounded-md bg-primary/5 border border-primary/20 px-3 py-2 text-xs">
            {t('signal.analyzingForFund', { fund: selectedFund.name })}
          </div>
        ) : (
          <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            {t('signal.noFundSelected')}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.founderName')}</label>
            <Input value={founderName} onChange={(e) => setFounderName(e.target.value)} placeholder="Jane Doe" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">{t('signal.callDate')}</label>
            <Input type="date" value={callDate} onChange={(e) => setCallDate(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">{t('signal.transcript')}</label>
          <Textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={10}
            placeholder={t('signal.transcriptPlaceholder')}
            className="font-mono text-xs"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{t('signal.transcriptHint')}</p>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleAnalyze} disabled={analyzing || !transcript.trim()}>
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {t('signal.runAnalysis')}
          </Button>
        </div>
      </div>

      {latest && <CallReport call={latest} onDelete={() => deleteCall(latest.id)} />}

      {relevantCalls.length > 1 && (
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            {t('signal.recentCalls')}
          </h3>
          <div className="space-y-2">
            {relevantCalls
              .filter(c => c.id !== latest?.id)
              .map(call => (
                <button
                  key={call.id}
                  onClick={() => setLatestCallId(call.id)}
                  className="w-full text-left rounded-lg border p-3 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{call.founderName} → {call.fundName}</div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {call.callDate} · {t('signal.fitScore')} {call.rating.toFixed(1)}
                      </p>
                    </div>
                    <div className="text-lg font-bold tabular-nums text-muted-foreground">
                      {call.rating.toFixed(1)}
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main view ──

export function SignalView() {
  const { t } = useTranslation()
  const {
    funds,
    loadingFunds,
    loadFunds,
    loadCalls,
    deleteFund,
    error,
    clearError,
  } = useSignalStore()

  const [selectedFundId, setSelectedFundId] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorInitial, setEditorInitial] = useState<FundFormState | null>(null)

  useEffect(() => {
    loadFunds()
    loadCalls()
  }, [])

  const selectedFund = useMemo(
    () => funds.find(f => f.id === selectedFundId) || null,
    [funds, selectedFundId],
  )

  const openNew = () => {
    setEditorInitial(null)
    setEditorOpen(true)
  }

  const openEdit = (fund: FundProfile) => {
    setEditorInitial(toFundForm(fund))
    setEditorOpen(true)
  }

  return (
    <PageShell
      variant="list"
      header={(
        <>
          <h2 className="text-xl font-semibold">{t('signal.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('signal.description')}</p>
        </>
      )}
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={clearError} className="p-0.5 rounded hover:bg-destructive/20">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <AirtablePanel />

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-muted-foreground">{t('signal.funds')}</h3>
              <Button size="sm" variant="outline" onClick={openNew}>
                <Plus className="h-3.5 w-3.5" />
                {t('signal.addFund')}
              </Button>
            </div>
            {loadingFunds ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : funds.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <Building2 className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t('signal.noFunds')}</p>
                <p className="text-xs text-muted-foreground/70 mt-1">{t('signal.noFundsHint')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {funds.map(fund => (
                  <FundCard
                    key={fund.id}
                    fund={fund}
                    selected={fund.id === selectedFundId}
                    onSelect={() => setSelectedFundId(fund.id === selectedFundId ? null : fund.id)}
                    onEdit={() => openEdit(fund)}
                    onDelete={() => deleteFund(fund.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <CallAnalyzer selectedFund={selectedFund} />
        </div>
      </div>

      <FundEditorDialog
        open={editorOpen}
        initial={editorInitial}
        onClose={() => setEditorOpen(false)}
      />
    </PageShell>
  )
}

export default SignalView
