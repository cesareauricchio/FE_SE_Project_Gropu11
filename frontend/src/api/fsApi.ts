export type ProgramEntry = {
  name: string
  path: string
}

export async function listPrograms(): Promise<ProgramEntry[]> {
  const res = await fetch('/api/fs/programs')
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json() as Promise<ProgramEntry[]>
}
