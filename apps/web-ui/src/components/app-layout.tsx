/**
 * App layout — header + sidebar + main content
 * Ported from srcodes/picoclaw/web/frontend/src/components/app-layout.tsx
 */

import type { ReactNode } from 'react'

interface NavItem {
  label: string
  href: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Chat', href: '/', icon: '💬' },
  { label: 'Models', href: '/models', icon: '🤖' },
  { label: 'Channels', href: '/channels', icon: '📡' },
  { label: 'Credentials', href: '/credentials', icon: '🔑' },
  { label: 'Skills', href: '/agent/skills', icon: '⚡' },
  { label: 'Tools', href: '/agent/tools', icon: '🔧' },
  { label: 'Logs', href: '/logs', icon: '📋' },
  { label: 'Config', href: '/config', icon: '⚙️' },
]

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-slate-900 text-slate-100">
      <header className="flex h-12 shrink-0 items-center border-b border-slate-700 px-4">
        <h1 className="text-lg font-semibold tracking-tight">Qubit Dashboard</h1>
      </header>
      <div className="flex flex-1 overflow-hidden">
        <nav className="flex w-48 shrink-0 flex-col border-r border-slate-700 bg-slate-800 p-2">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="flex items-center gap-2 rounded px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <span>{item.icon}</span>
              {item.label}
            </a>
          ))}
        </nav>
        <main className="flex min-h-0 flex-1 flex-col overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
