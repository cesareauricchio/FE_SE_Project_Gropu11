import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Pencil, Trash2, Zap } from 'lucide-react'
import { rulesApi } from '@/api/rulesApi'
import type { Rule, Trigger, Action } from '@/types'
import { useRuleFiredEvents, type FiredEvent } from '@/hooks/useRuleFiredEvents'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const MAX_FEED = 20

function describeTrigger(trigger: Trigger): string {
  switch (trigger.type) {
    case 'TIME':             return `Every day at ${trigger.time}`
    case 'DAY_OF_WEEK':     return `Every ${trigger.dayOfWeek.charAt(0) + trigger.dayOfWeek.slice(1).toLowerCase()}`
    case 'DAY_OF_MONTH':   return `Day ${trigger.day} of every month`
    case 'DAY_OF_YEAR':    return `Annually on ${trigger.date.slice(5)}`
    case 'FILE_SIZE':       return `File ≥ ${trigger.thresholdKb} KB`
    case 'FILE_IN_DIRECTORY': return `File "${trigger.fileName}" in dir`
  }
}

function describeAction(action: Action): string {
  switch (action.type) {
    case 'MESSAGE':         return `Message: "${action.message.slice(0, 30)}${action.message.length > 30 ? '…' : ''}"`
    case 'AUDIO':           return `Play audio`
    case 'FILE':            return `${action.operation} file`
    case 'FILE_APPEND':    return `Append to file`
    case 'EXECUTE_PROGRAM': return `Run program`
    case 'COMPOSITE':       return `${action.actions.length} actions`
  }
}

function firingModeBadge(mode: Rule['firingMode']) {
  const map = {
    FIRE_MULTIPLE: { label: 'Multiple', variant: 'default' },
    FIRE_ONCE:     { label: 'Once',     variant: 'secondary' },
    SLEEP:         { label: 'Sleep',    variant: 'outline' },
  } as const
  const { label, variant } = map[mode]
  return <Badge variant={variant}>{label}</Badge>
}

function formatDate(iso: string | null) {
  if (!iso) return <span className="text-muted-foreground">Never</span>
  return new Date(iso).toLocaleString()
}

export default function RuleList() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [deleteTarget, setDeleteTarget] = useState<Rule | null>(null)
  const [feed, setFeed] = useState<FiredEvent[]>([])

  useRuleFiredEvents((e) => {
    setFeed((prev) => [e, ...prev].slice(0, MAX_FEED))
  })

  const { data: rules = [], isLoading, isError } = useQuery({
    queryKey: ['rules'],
    queryFn: rulesApi.getAll,
  })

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

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        Loading rules…
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex h-64 items-center justify-center text-destructive">
        Failed to load rules. Is the backend running?
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-8">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Rules</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rules.length} rule{rules.length !== 1 ? 's' : ''} configured
          </p>
        </div>
        <Button onClick={() => navigate('/rules/new')}>
          <Plus className="h-4 w-4" />
          New Rule
        </Button>
      </div>

      {/* ── Rules table ── */}
      {rules.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No rules yet. Create your first one.</p>
          <Button className="mt-4" onClick={() => navigate('/rules/new')}>
            <Plus className="h-4 w-4" />
            New Rule
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Last Fired</TableHead>
                <TableHead className="text-center">Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((rule) => (
                <TableRow key={rule.id} className={rule.active ? '' : 'opacity-50'}>
                  <TableCell className="font-medium">{rule.name}</TableCell>
                  <TableCell className="text-muted-foreground">{describeTrigger(rule.trigger)}</TableCell>
                  <TableCell className="text-muted-foreground">{describeAction(rule.action)}</TableCell>
                  <TableCell>{firingModeBadge(rule.firingMode)}</TableCell>
                  <TableCell className="text-sm">{formatDate(rule.lastFiredAt)}</TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={rule.active}
                      onCheckedChange={() => toggleMutation.mutate(rule.id)}
                      disabled={toggleMutation.isPending}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => navigate(`/rules/${rule.id}/edit`)}>
                        <Pencil className="h-4 w-4" />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Dialog
                        open={deleteTarget?.id === rule.id}
                        onOpenChange={(open) => !open && setDeleteTarget(null)}
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(rule)}
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Delete</span>
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Delete rule</DialogTitle>
                            <DialogDescription>
                              Are you sure you want to delete{' '}
                              <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                            <Button
                              variant="destructive"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
                            >
                              Delete
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ── Live feed ── */}
      {feed.length > 0 && (
        <>
          <Separator />
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Zap className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Live activity
              </h2>
            </div>
            <ul className="space-y-1">
              {feed.map((e) => (
                <li key={`${e.ruleId}-${e.firedAt}`} className="flex items-center gap-3 text-sm">
                  <span className="text-muted-foreground tabular-nums">
                    {new Date(e.firedAt).toLocaleTimeString()}
                  </span>
                  <span className="font-medium">{e.ruleName}</span>
                  <span className="text-muted-foreground">fired</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
