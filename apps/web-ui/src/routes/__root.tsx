/**
 * Root layout — wraps all pages
 * Ported from srcodes/picoclaw/web/frontend/src/routes/__root.tsx
 */

import { Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { AppLayout } from '@/components/app-layout'
import { startGatewayPolling, stopGatewayPolling } from '@/store/gateway'

export function RootLayout() {
  const isLogin = typeof window !== 'undefined' && window.location.pathname === '/launcher-login'

  useEffect(() => {
    if (isLogin) return
    startGatewayPolling()
    return () => stopGatewayPolling()
  }, [isLogin])

  if (isLogin) return <Outlet />

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  )
}
