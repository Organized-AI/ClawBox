import type {
  AirtableConfigPatch,
  AirtableConfigView,
  AnalyzeCallInput,
  CallSignal,
  FundProfile,
} from '@/types/signal'

const GATEWAY_URL = 'http://127.0.0.1:13000'

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let message = `${res.status} ${res.statusText}`
    try {
      const parsed = JSON.parse(text)
      if (parsed?.error) message = parsed.error
    } catch {
      if (text) message = text
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

async function get<T>(path: string): Promise<T> {
  return handle<T>(await fetch(`${GATEWAY_URL}${path}`))
}

async function send<T>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  return handle<T>(await fetch(`${GATEWAY_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }))
}

export const signalApi = {
  getAirtableConfig: () => get<{ config: AirtableConfigView }>('/api/signal/airtable'),
  updateAirtableConfig: (patch: AirtableConfigPatch) =>
    send<{ success: boolean; config: AirtableConfigView }>('/api/signal/airtable', 'PUT', patch),
  syncAirtable: () => send<{ success: boolean; synced: number }>('/api/signal/airtable/sync', 'POST'),

  listFunds: () => get<{ funds: FundProfile[] }>('/api/signal/funds'),
  createFund: (data: Partial<FundProfile>) => send<{ fund: FundProfile }>('/api/signal/funds', 'POST', data),
  updateFund: (id: string, data: Partial<FundProfile>) =>
    send<{ fund: FundProfile }>(`/api/signal/funds/${encodeURIComponent(id)}`, 'PATCH', data),
  deleteFund: (id: string) => send<{ success: boolean }>(`/api/signal/funds/${encodeURIComponent(id)}`, 'DELETE'),

  listCalls: () => get<{ calls: CallSignal[] }>('/api/signal/calls'),
  getCall: (id: string) => get<{ call: CallSignal }>(`/api/signal/calls/${encodeURIComponent(id)}`),
  analyzeCall: (input: AnalyzeCallInput) => send<{ call: CallSignal }>('/api/signal/calls/analyze', 'POST', input),
  deleteCall: (id: string) => send<{ success: boolean }>(`/api/signal/calls/${encodeURIComponent(id)}`, 'DELETE'),
}
