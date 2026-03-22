import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, NavLink, Navigate, Routes, Route, Link } from 'react-router-dom'
import AlarmList   from '@/pages/AlarmList'
import AlarmForm   from '@/pages/AlarmForm'
import ProgramList from '@/pages/ProgramList'
import ProgramForm from '@/pages/ProgramForm'
import { AlarmPopup } from '@/components/AlarmPopup'
import { useRuleFiredEvents, type FiredEvent } from '@/hooks/useRuleFiredEvents'
import { cn } from '@/lib/utils'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
})

const NAV_ITEMS = [
  { to: '/alarms',   label: 'Alarms'   },
  { to: '/programs', label: 'Programs' },
]

function AppShell() {
  const [popup, setPopup] = useState<FiredEvent | null>(null)

  useRuleFiredEvents((e) => {
    if (e.message) setPopup(e)
  })

  return (
    <>
      <div className="min-h-screen bg-background">
        <header className="border-b">
          <div className="container mx-auto max-w-4xl px-4">
            <div className="flex items-center justify-between h-14">
              <Link to="/" className="text-base font-semibold tracking-tight hover:opacity-75 transition-opacity">
                Rule Engine
              </Link>
              <nav className="flex items-center gap-1">
                {NAV_ITEMS.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                      )
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>
        </header>

        <main>
          <Routes>
            <Route path="/"                    element={<Navigate to="/alarms" replace />} />
            <Route path="/alarms"              element={<AlarmList />} />
            <Route path="/alarms/new"          element={<AlarmForm />} />
            <Route path="/alarms/:id/edit"     element={<AlarmForm />} />
            <Route path="/programs"            element={<ProgramList />} />
            <Route path="/programs/new"        element={<ProgramForm />} />
            <Route path="/programs/:id/edit"   element={<ProgramForm />} />
          </Routes>
        </main>
      </div>

      {popup?.message && (
        <AlarmPopup
          open
          ruleName={popup.ruleName}
          message={popup.message}
          onDismiss={() => setPopup(null)}
        />
      )}
    </>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
