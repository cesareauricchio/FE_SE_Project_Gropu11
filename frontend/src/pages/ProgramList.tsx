import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, Trash2, Clock, Terminal } from 'lucide-react'
import { useState } from 'react'
import { rulesApi } from '@/api/rulesApi'
import type { Rule } from '@/types'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

function ProgramCard({
  rule,
  onToggle,
  onEdit,
  onDelete,
}: {
  rule: Rule
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const time        = rule.trigger.type === 'TIME' ? rule.trigger.time : '—'
  const programPath = rule.action.type === 'EXECUTE_PROGRAM' ? rule.action.programPath : ''
  const programName = programPath.split(/[/\\]/).pop() ?? programPath

  return (
    <div className={`rounded-xl border bg-card p-5 flex flex-col gap-4 transition-opacity ${rule.active ? '' : 'opacity-50'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-4xl font-semibold tracking-tight tabular-nums">
          <Clock className="h-6 w-6 shrink-0 text-muted-foreground mt-1" />
          {time}
        </div>
        <Switch checked={rule.active} onCheckedChange={onToggle} />
      </div>

      <div>
        <p className="font-medium">{rule.name}</p>
        <div className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Terminal className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-mono text-xs">{programName}</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t pt-3">
        <Badge variant="secondary" className="text-xs">
          {rule.firingMode === 'FIRE_ONCE' ? 'Once' : 'Daily'}
        </Badge>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            <span className="sr-only">Edit</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">Delete</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function ProgramList() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [deleteTarget, setDeleteTarget] = useState<Rule | null>(null)

  const { data: rules = [], isLoading, isError } = useQuery({
    queryKey: ['rules'],
    queryFn: rulesApi.getAll,
  })

  const programs = rules.filter(
    r => r.trigger.type === 'TIME' && r.action.type === 'EXECUTE_PROGRAM'
  )

  const toggleMutation = useMutation({
    mutationFn: (id: string) => rulesApi.toggle(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rules'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rulesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      setDeleteTarget(null)
    },
  })

  if (isLoading) return <div className="flex h-64 items-center justify-center text-muted-foreground">Loading…</div>
  if (isError)   return <div className="flex h-64 items-center justify-center text-destructive">Could not reach the backend.</div>

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Programs</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {programs.length} scheduled program{programs.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button onClick={() => navigate('/programs/new')}>
          <Plus className="h-4 w-4" />
          Schedule Program
        </Button>
      </div>

      {programs.length === 0 ? (
        <div className="rounded-xl border border-dashed p-16 text-center">
          <Terminal className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">No scheduled programs yet.</p>
          <Button className="mt-4" onClick={() => navigate('/programs/new')}>
            <Plus className="h-4 w-4" />
            Schedule Program
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programs
            .slice()
            .sort((a, b) => {
              const tA = a.trigger.type === 'TIME' ? a.trigger.time : ''
              const tB = b.trigger.type === 'TIME' ? b.trigger.time : ''
              return tA.localeCompare(tB)
            })
            .map(rule => (
              <ProgramCard
                key={rule.id}
                rule={rule}
                onToggle={() => toggleMutation.mutate(rule.id)}
                onEdit={() => navigate(`/programs/${rule.id}/edit`)}
                onDelete={() => setDeleteTarget(rule)}
              />
            ))}
        </div>
      )}

      <Dialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogTrigger className="hidden" />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove scheduled program</DialogTitle>
            <DialogDescription>
              Remove <strong>{deleteTarget?.name}</strong>? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
