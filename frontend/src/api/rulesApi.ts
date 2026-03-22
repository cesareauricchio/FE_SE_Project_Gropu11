import type { Rule, RulePayload } from '@/types'

const BASE = '/api/rules'

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const rulesApi = {
  getAll: (): Promise<Rule[]> =>
    fetch(BASE).then(handle<Rule[]>),

  getById: (id: string): Promise<Rule> =>
    fetch(`${BASE}/${id}`).then(handle<Rule>),

  create: (payload: RulePayload): Promise<Rule> =>
    fetch(BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handle<Rule>),

  update: (id: string, payload: RulePayload): Promise<Rule> =>
    fetch(`${BASE}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handle<Rule>),

  delete: (id: string): Promise<void> =>
    fetch(`${BASE}/${id}`, { method: 'DELETE' }).then(handle<void>),

  toggle: (id: string): Promise<Rule> =>
    fetch(`${BASE}/${id}/toggle`, { method: 'PATCH' }).then(handle<Rule>),
}
