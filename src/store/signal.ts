import { create } from 'zustand'
import { signalApi } from '@/services/signal'
import type {
  AirtableConfigPatch,
  AirtableConfigView,
  AnalyzeCallInput,
  CallSignal,
  FundProfile,
} from '@/types/signal'

interface SignalState {
  funds: FundProfile[]
  calls: CallSignal[]
  airtable: AirtableConfigView | null
  loadingFunds: boolean
  loadingCalls: boolean
  syncing: boolean
  analyzing: boolean
  error: string | null

  loadFunds: () => Promise<void>
  loadCalls: () => Promise<void>
  loadAirtableConfig: () => Promise<void>
  updateAirtableConfig: (patch: AirtableConfigPatch) => Promise<void>
  syncAirtable: () => Promise<number>
  createFund: (data: Partial<FundProfile>) => Promise<FundProfile>
  updateFund: (id: string, data: Partial<FundProfile>) => Promise<FundProfile>
  deleteFund: (id: string) => Promise<void>
  analyzeCall: (input: AnalyzeCallInput) => Promise<CallSignal>
  deleteCall: (id: string) => Promise<void>
  clearError: () => void
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

export const useSignalStore = create<SignalState>((set, get) => ({
  funds: [],
  calls: [],
  airtable: null,
  loadingFunds: false,
  loadingCalls: false,
  syncing: false,
  analyzing: false,
  error: null,

  loadFunds: async () => {
    set({ loadingFunds: true })
    try {
      const { funds } = await signalApi.listFunds()
      set({ funds, loadingFunds: false })
    } catch (e) {
      set({ error: errorMessage(e), loadingFunds: false })
    }
  },

  loadCalls: async () => {
    set({ loadingCalls: true })
    try {
      const { calls } = await signalApi.listCalls()
      set({ calls, loadingCalls: false })
    } catch (e) {
      set({ error: errorMessage(e), loadingCalls: false })
    }
  },

  loadAirtableConfig: async () => {
    try {
      const { config } = await signalApi.getAirtableConfig()
      set({ airtable: config })
    } catch (e) {
      set({ error: errorMessage(e) })
    }
  },

  updateAirtableConfig: async (patch) => {
    try {
      const { config } = await signalApi.updateAirtableConfig(patch)
      set({ airtable: config })
    } catch (e) {
      set({ error: errorMessage(e) })
      throw e
    }
  },

  syncAirtable: async () => {
    set({ syncing: true, error: null })
    try {
      const { synced } = await signalApi.syncAirtable()
      await get().loadFunds()
      set({ syncing: false })
      return synced
    } catch (e) {
      set({ error: errorMessage(e), syncing: false })
      throw e
    }
  },

  createFund: async (data) => {
    try {
      const { fund } = await signalApi.createFund(data)
      set(s => ({ funds: [...s.funds.filter(f => f.id !== fund.id), fund].sort((a, b) => a.name.localeCompare(b.name)) }))
      return fund
    } catch (e) {
      set({ error: errorMessage(e) })
      throw e
    }
  },

  updateFund: async (id, data) => {
    try {
      const { fund } = await signalApi.updateFund(id, data)
      set(s => ({ funds: s.funds.map(f => f.id === id ? fund : f) }))
      return fund
    } catch (e) {
      set({ error: errorMessage(e) })
      throw e
    }
  },

  deleteFund: async (id) => {
    try {
      await signalApi.deleteFund(id)
      set(s => ({ funds: s.funds.filter(f => f.id !== id) }))
    } catch (e) {
      set({ error: errorMessage(e) })
      throw e
    }
  },

  analyzeCall: async (input) => {
    set({ analyzing: true, error: null })
    try {
      const { call } = await signalApi.analyzeCall(input)
      set(s => ({ calls: [call, ...s.calls], analyzing: false }))
      return call
    } catch (e) {
      set({ error: errorMessage(e), analyzing: false })
      throw e
    }
  },

  deleteCall: async (id) => {
    try {
      await signalApi.deleteCall(id)
      set(s => ({ calls: s.calls.filter(c => c.id !== id) }))
    } catch (e) {
      set({ error: errorMessage(e) })
      throw e
    }
  },

  clearError: () => set({ error: null }),
}))
