/**
 * Gateway state store
 * Ported from srcodes/picoclaw/web/frontend/src/store/gateway.ts
 */

import { atom, getDefaultStore } from 'jotai'
import { getGatewayStatus } from '@/api/gateway'

export type GatewayState = 'running' | 'starting' | 'restarting' | 'stopping' | 'stopped' | 'error' | 'unknown'

export interface GatewayStoreState {
  status: GatewayState
  canStart: boolean
  restartRequired: boolean
}

export const gatewayAtom = atom<GatewayStoreState>({
  status: 'unknown',
  canStart: true,
  restartRequired: false,
})

let pollTimer: ReturnType<typeof setTimeout> | null = null
const POLL_MS = 2000

export function updateGatewayStore(patch: Partial<GatewayStoreState>) {
  const store = getDefaultStore()
  store.set(gatewayAtom, (prev) => ({ ...prev, ...patch }))
}

export async function refreshGatewayState() {
  try {
    const resp = await getGatewayStatus()
    updateGatewayStore({
      status: resp.gateway_status,
      canStart: resp.gateway_start_allowed ?? true,
      restartRequired: resp.gateway_restart_required ?? false,
    })
  } catch {
    updateGatewayStore({ status: 'error' })
  }
}

export function startGatewayPolling() {
  if (pollTimer) return
  const tick = async () => {
    await refreshGatewayState()
    pollTimer = setTimeout(tick, POLL_MS)
  }
  tick()
}

export function stopGatewayPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}
