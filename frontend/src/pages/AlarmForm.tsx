import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageSquare, Volume2 } from 'lucide-react'
import { rulesApi } from '@/api/rulesApi'
import type { RulePayload } from '@/types'
import { AUDIO_PRESETS } from '@/lib/alarmPresets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const schema = z.object({
  name:      z.string().min(1, 'Give your alarm a name'),
  time:      z.string().min(1, 'Pick a time'),
  alertType: z.enum(['message', 'audio']),
  message:   z.string().optional(),
  audioPath: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

const defaults: FormValues = {
  name:      '',
  time:      '09:00',
  alertType: 'message',
  message:   '',
  audioPath: AUDIO_PRESETS[0].path,
}

export default function AlarmForm() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const form = useForm<FormValues>({ resolver: zodResolver(schema) as any, defaultValues: defaults })
  const alertType = form.watch('alertType')

  const { data: existing } = useQuery({
    queryKey: ['rules', id],
    queryFn:  () => rulesApi.getById(id!),
    enabled:  isEdit,
  })

  useEffect(() => {
    if (!existing) return
    const t = existing.trigger
    const a = existing.action
    form.reset({
      name:      existing.name,
      time:      t.type === 'TIME' ? t.time : '09:00',
      alertType: a.type === 'AUDIO' ? 'audio' : 'message',
      message:   a.type === 'MESSAGE' ? a.message : '',
      audioPath: a.type === 'AUDIO'   ? a.filePath : AUDIO_PRESETS[0].path,
    })
  }, [existing, form])

  const save = useMutation({
    mutationFn: (payload: RulePayload) =>
      isEdit ? rulesApi.update(id!, payload) : rulesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      navigate('/alarms')
    },
  })

  function onSubmit(v: FormValues) {
    const payload: RulePayload = {
      name:         v.name,
      firingMode:   'FIRE_MULTIPLE',
      sleepMinutes: 1,
      active:       true,
      trigger:      { type: 'TIME', time: v.time },
      action:       v.alertType === 'message'
        ? { type: 'MESSAGE', message: v.message ?? '' }
        : { type: 'AUDIO',   filePath: v.audioPath ?? AUDIO_PRESETS[0].path },
    }
    save.mutate(payload)
  }

  return (
    <div className="container mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/alarms')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isEdit ? 'Edit Alarm' : 'New Alarm'}
        </h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit as any)} className="space-y-6">

          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl><Input placeholder="Morning reminder" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <FormField control={form.control} name="time" render={({ field }) => (
            <FormItem>
              <FormLabel>Time</FormLabel>
              <FormControl><Input type="time" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          {/* Alert type toggle */}
          <FormField control={form.control} name="alertType" render={({ field }) => (
            <FormItem>
              <FormLabel>Alert</FormLabel>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={field.value === 'message' ? 'default' : 'outline'}
                  className="flex-1 gap-2"
                  onClick={() => field.onChange('message')}
                >
                  <MessageSquare className="h-4 w-4" />
                  Message
                </Button>
                <Button
                  type="button"
                  variant={field.value === 'audio' ? 'default' : 'outline'}
                  className="flex-1 gap-2"
                  onClick={() => field.onChange('audio')}
                >
                  <Volume2 className="h-4 w-4" />
                  Sound
                </Button>
              </div>
            </FormItem>
          )} />

          {alertType === 'message' && (
            <FormField control={form.control} name="message" render={({ field }) => (
              <FormItem>
                <FormLabel>Message text</FormLabel>
                <FormControl>
                  <Input placeholder="Time to wake up!" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          )}

          {alertType === 'audio' && (
            <FormField control={form.control} name="audioPath" render={({ field }) => (
              <FormItem>
                <FormLabel>Sound</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    {AUDIO_PRESETS.map(p => (
                      <SelectItem key={p.path} value={p.path}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
          )}

          {save.isError && (
            <p className="text-sm text-destructive">Could not save. Is the backend running?</p>
          )}

          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => navigate('/alarms')}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Alarm'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
