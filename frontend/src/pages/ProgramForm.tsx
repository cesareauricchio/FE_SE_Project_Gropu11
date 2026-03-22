import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FolderOpen } from 'lucide-react'
import { rulesApi } from '@/api/rulesApi'
import type { RulePayload } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FileBrowserDialog } from '@/components/FileBrowserDialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const schema = z.object({
  name:        z.string().min(1, 'Give this a name'),
  time:        z.string().min(1, 'Pick a time'),
  programPath: z.string().min(1, 'Select a program'),
})

type FormValues = z.infer<typeof schema>

const defaults: FormValues = { name: '', time: '09:00', programPath: '' }

export default function ProgramForm() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [browserOpen, setBrowserOpen] = useState(false)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const form = useForm<FormValues>({ resolver: zodResolver(schema) as any, defaultValues: defaults })

  const { data: existing } = useQuery({
    queryKey: ['rules', id],
    queryFn:  () => rulesApi.getById(id!),
    enabled:  isEdit,
  })

  useEffect(() => {
    if (!existing) return
    form.reset({
      name:        existing.name,
      time:        existing.trigger.type === 'TIME' ? existing.trigger.time : '09:00',
      programPath: existing.action.type === 'EXECUTE_PROGRAM' ? existing.action.programPath : '',
    })
  }, [existing, form])

  const save = useMutation({
    mutationFn: (payload: RulePayload) =>
      isEdit ? rulesApi.update(id!, payload) : rulesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      navigate('/programs')
    },
  })

  function onSubmit(v: FormValues) {
    const payload: RulePayload = {
      name:         v.name,
      firingMode:   'FIRE_MULTIPLE',
      sleepMinutes: 1,
      active:       true,
      trigger:      { type: 'TIME', time: v.time },
      action:       { type: 'EXECUTE_PROGRAM', programPath: v.programPath, args: [] },
    }
    save.mutate(payload)
  }

  const programPath = form.watch('programPath')
  const programName = programPath ? programPath.split(/[/\\]/).pop() ?? programPath : ''

  return (
    <div className="container mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/programs')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isEdit ? 'Edit Scheduled Program' : 'Schedule a Program'}
        </h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit as any)} className="space-y-6">

          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl><Input placeholder="Open Spotify" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <FormField control={form.control} name="time" render={({ field }) => (
            <FormItem>
              <FormLabel>Launch time</FormLabel>
              <FormControl><Input type="time" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <FormField control={form.control} name="programPath" render={({ field }) => (
            <FormItem>
              <FormLabel>Program</FormLabel>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 justify-start gap-2 font-normal"
                  onClick={() => setBrowserOpen(true)}
                >
                  <FolderOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className={programName ? 'truncate' : 'text-muted-foreground'}>
                    {programName || 'Browse…'}
                  </span>
                </Button>
                {/* Hidden input keeps RHF state */}
                <input type="hidden" {...field} />
              </div>
              <FormMessage />
            </FormItem>
          )} />

          {save.isError && (
            <p className="text-sm text-destructive">Could not save. Is the backend running?</p>
          )}

          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => navigate('/programs')}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Schedule'}
            </Button>
          </div>
        </form>
      </Form>

      <FileBrowserDialog
        open={browserOpen}
        onClose={() => setBrowserOpen(false)}
        onSelect={(path) => {
          form.setValue('programPath', path, { shouldValidate: true })
          // Auto-fill name if still empty
          if (!form.getValues('name')) {
            const name = path.split(/[/\\]/).pop()?.replace(/\.exe$/i, '') ?? ''
            form.setValue('name', name)
          }
        }}
      />
    </div>
  )
}
