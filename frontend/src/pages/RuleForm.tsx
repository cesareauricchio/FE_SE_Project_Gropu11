import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useFieldArray, useWatch, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, ArrowLeft } from 'lucide-react'
import { rulesApi } from '@/api/rulesApi'
import type { Action, RulePayload, Trigger } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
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

// ─── Constants ───────────────────────────────────────────────────────────────

const DAY_OF_WEEK_OPTIONS = [
  'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY',
] as const

const TRIGGER_TYPES = [
  'TIME', 'DAY_OF_WEEK', 'DAY_OF_MONTH', 'DAY_OF_YEAR', 'FILE_SIZE', 'FILE_IN_DIRECTORY',
] as const

const ACTION_TYPES = [
  'MESSAGE', 'AUDIO', 'FILE', 'FILE_APPEND', 'EXECUTE_PROGRAM', 'COMPOSITE',
] as const

const SUB_ACTION_TYPES = [
  'MESSAGE', 'AUDIO', 'FILE', 'FILE_APPEND', 'EXECUTE_PROGRAM',
] as const

const FIRING_MODES = ['FIRE_MULTIPLE', 'FIRE_ONCE', 'SLEEP'] as const
const FILE_OPERATIONS = ['COPY', 'MOVE', 'REMOVE'] as const

// ─── Schema ───────────────────────────────────────────────────────────────────

const subActionSchema = z.object({
  type: z.enum(SUB_ACTION_TYPES),
  message: z.string().optional(),
  filePath: z.string().optional(),
  sourcePath: z.string().optional(),
  destinationPath: z.string().optional(),
  operation: z.enum(FILE_OPERATIONS).optional(),
  content: z.string().optional(),
  programPath: z.string().optional(),
  args: z.string().optional(),
})

const formSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  firingMode: z.enum(FIRING_MODES),
  sleepMinutes: z.coerce.number().min(0).optional(),
  // Trigger
  triggerType: z.enum(TRIGGER_TYPES),
  triggerTime: z.string().optional(),
  triggerDayOfWeek: z.enum(DAY_OF_WEEK_OPTIONS).optional(),
  triggerDay: z.coerce.number().int().min(1).max(31).optional(),
  triggerDate: z.string().optional(),
  triggerFilePath: z.string().optional(),
  triggerThresholdKb: z.coerce.number().positive().optional(),
  triggerDirectoryPath: z.string().optional(),
  triggerFileName: z.string().optional(),
  // Action
  actionType: z.enum(ACTION_TYPES),
  actionMessage: z.string().optional(),
  actionFilePath: z.string().optional(),
  actionSourcePath: z.string().optional(),
  actionDestinationPath: z.string().optional(),
  actionOperation: z.enum(FILE_OPERATIONS).optional(),
  actionContent: z.string().optional(),
  actionProgramPath: z.string().optional(),
  actionArgs: z.string().optional(),
  compositeActions: z.array(subActionSchema).optional(),
})

type FormValues = z.infer<typeof formSchema>

const defaultValues: FormValues = {
  name: '',
  firingMode: 'FIRE_MULTIPLE',
  sleepMinutes: 0,
  triggerType: 'TIME',
  triggerTime: '09:00',
  actionType: 'MESSAGE',
  actionMessage: '',
  compositeActions: [],
}

// ─── Payload builders ─────────────────────────────────────────────────────────

function buildTrigger(v: FormValues): Trigger {
  switch (v.triggerType) {
    case 'TIME':             return { type: 'TIME', time: v.triggerTime ?? '00:00' }
    case 'DAY_OF_WEEK':     return { type: 'DAY_OF_WEEK', dayOfWeek: v.triggerDayOfWeek ?? 'MONDAY' }
    case 'DAY_OF_MONTH':   return { type: 'DAY_OF_MONTH', day: v.triggerDay ?? 1 }
    case 'DAY_OF_YEAR':    return { type: 'DAY_OF_YEAR', date: v.triggerDate ?? '2000-01-01' }
    case 'FILE_SIZE':       return { type: 'FILE_SIZE', filePath: v.triggerFilePath ?? '', thresholdKb: v.triggerThresholdKb ?? 0 }
    case 'FILE_IN_DIRECTORY': return { type: 'FILE_IN_DIRECTORY', directoryPath: v.triggerDirectoryPath ?? '', fileName: v.triggerFileName ?? '' }
  }
}

function buildSubAction(s: z.infer<typeof subActionSchema>): Action {
  switch (s.type) {
    case 'MESSAGE':         return { type: 'MESSAGE', message: s.message ?? '' }
    case 'AUDIO':           return { type: 'AUDIO', filePath: s.filePath ?? '' }
    case 'FILE':            return { type: 'FILE', sourcePath: s.sourcePath ?? '', destinationPath: s.destinationPath ?? '', operation: s.operation ?? 'COPY' }
    case 'FILE_APPEND':    return { type: 'FILE_APPEND', filePath: s.filePath ?? '', content: s.content ?? '' }
    case 'EXECUTE_PROGRAM': return { type: 'EXECUTE_PROGRAM', programPath: s.programPath ?? '', args: (s.args ?? '').split(',').map(a => a.trim()).filter(Boolean) }
  }
}

function buildAction(v: FormValues): Action {
  switch (v.actionType) {
    case 'MESSAGE':         return { type: 'MESSAGE', message: v.actionMessage ?? '' }
    case 'AUDIO':           return { type: 'AUDIO', filePath: v.actionFilePath ?? '' }
    case 'FILE':            return { type: 'FILE', sourcePath: v.actionSourcePath ?? '', destinationPath: v.actionDestinationPath ?? '', operation: v.actionOperation ?? 'COPY' }
    case 'FILE_APPEND':    return { type: 'FILE_APPEND', filePath: v.actionFilePath ?? '', content: v.actionContent ?? '' }
    case 'EXECUTE_PROGRAM': return { type: 'EXECUTE_PROGRAM', programPath: v.actionProgramPath ?? '', args: (v.actionArgs ?? '').split(',').map(a => a.trim()).filter(Boolean) }
    case 'COMPOSITE':       return { type: 'COMPOSITE', actions: (v.compositeActions ?? []).map(buildSubAction) }
  }
}

// ─── Sub-action card (COMPOSITE) ──────────────────────────────────────────────

function CompositeSubAction({
  index,
  remove,
  form,
}: {
  index: number
  remove: (i: number) => void
  form: UseFormReturn<FormValues>
}) {
  const subType = useWatch({ control: form.control, name: `compositeActions.${index}.type` })

  return (
    <div className="relative rounded-md border p-4">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-2 top-2 h-7 w-7 text-muted-foreground hover:text-destructive"
        onClick={() => remove(index)}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>

      <div className="grid gap-3 pr-6">
        <FormField
          control={form.control}
          name={`compositeActions.${index}.type`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  {SUB_ACTION_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />

        {subType === 'MESSAGE' && (
          <FormField control={form.control} name={`compositeActions.${index}.message`} render={({ field }) => (
            <FormItem><FormLabel>Message</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
          )} />
        )}
        {subType === 'AUDIO' && (
          <FormField control={form.control} name={`compositeActions.${index}.filePath`} render={({ field }) => (
            <FormItem><FormLabel>File path</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
          )} />
        )}
        {subType === 'FILE' && (
          <>
            <FormField control={form.control} name={`compositeActions.${index}.sourcePath`} render={({ field }) => (
              <FormItem><FormLabel>Source path</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name={`compositeActions.${index}.destinationPath`} render={({ field }) => (
              <FormItem><FormLabel>Destination path</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name={`compositeActions.${index}.operation`} render={({ field }) => (
              <FormItem>
                <FormLabel>Operation</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    {FILE_OPERATIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
          </>
        )}
        {subType === 'FILE_APPEND' && (
          <>
            <FormField control={form.control} name={`compositeActions.${index}.filePath`} render={({ field }) => (
              <FormItem><FormLabel>File path</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name={`compositeActions.${index}.content`} render={({ field }) => (
              <FormItem><FormLabel>Content</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl></FormItem>
            )} />
          </>
        )}
        {subType === 'EXECUTE_PROGRAM' && (
          <>
            <FormField control={form.control} name={`compositeActions.${index}.programPath`} render={({ field }) => (
              <FormItem><FormLabel>Program path</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name={`compositeActions.${index}.args`} render={({ field }) => (
              <FormItem><FormLabel>Args (comma-separated)</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
          </>
        )}
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RuleForm() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as any,
    defaultValues,
  })

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'compositeActions',
  })

  const { data: existing } = useQuery({
    queryKey: ['rules', id],
    queryFn: () => rulesApi.getById(id!),
    enabled: isEdit,
  })

  useEffect(() => {
    if (!existing) return
    const r = existing
    const base: Partial<FormValues> = {
      name: r.name,
      firingMode: r.firingMode,
      sleepMinutes: r.sleepMinutes,
      triggerType: r.trigger.type,
      actionType: r.action.type,
    }

    const t = r.trigger
    if (t.type === 'TIME')              base.triggerTime = t.time
    if (t.type === 'DAY_OF_WEEK')      base.triggerDayOfWeek = t.dayOfWeek
    if (t.type === 'DAY_OF_MONTH')    base.triggerDay = t.day
    if (t.type === 'DAY_OF_YEAR')     base.triggerDate = t.date
    if (t.type === 'FILE_SIZE')        { base.triggerFilePath = t.filePath; base.triggerThresholdKb = t.thresholdKb }
    if (t.type === 'FILE_IN_DIRECTORY') { base.triggerDirectoryPath = t.directoryPath; base.triggerFileName = t.fileName }

    const a = r.action
    if (a.type === 'MESSAGE')           base.actionMessage = a.message
    if (a.type === 'AUDIO')             base.actionFilePath = a.filePath
    if (a.type === 'FILE')              { base.actionSourcePath = a.sourcePath; base.actionDestinationPath = a.destinationPath; base.actionOperation = a.operation }
    if (a.type === 'FILE_APPEND')      { base.actionFilePath = a.filePath; base.actionContent = a.content }
    if (a.type === 'EXECUTE_PROGRAM')  { base.actionProgramPath = a.programPath; base.actionArgs = a.args.join(', ') }
    if (a.type === 'COMPOSITE') {
      base.compositeActions = a.actions.map(sub => {
        const s: z.infer<typeof subActionSchema> = { type: sub.type as typeof SUB_ACTION_TYPES[number] }
        if (sub.type === 'MESSAGE')          s.message = sub.message
        if (sub.type === 'AUDIO')            s.filePath = sub.filePath
        if (sub.type === 'FILE')             { s.sourcePath = sub.sourcePath; s.destinationPath = sub.destinationPath; s.operation = sub.operation }
        if (sub.type === 'FILE_APPEND')     { s.filePath = sub.filePath; s.content = sub.content }
        if (sub.type === 'EXECUTE_PROGRAM') { s.programPath = sub.programPath; s.args = sub.args.join(', ') }
        return s
      })
    }

    form.reset(base as FormValues)
  }, [existing, form])

  const saveMutation = useMutation({
    mutationFn: (payload: RulePayload) =>
      isEdit ? rulesApi.update(id!, payload) : rulesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      navigate('/')
    },
  })

  function onSubmit(values: FormValues) {
    const payload: RulePayload = {
      name: values.name,
      firingMode: values.firingMode,
      sleepMinutes: values.firingMode === 'SLEEP' ? (values.sleepMinutes ?? 0) : 0,
      active: true,
      trigger: buildTrigger(values),
      action: buildAction(values),
    }
    saveMutation.mutate(payload)
  }

  const triggerType = form.watch('triggerType')
  const actionType = form.watch('actionType')
  const firingMode = form.watch('firingMode')

  return (
    <div className="container mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isEdit ? 'Edit Rule' : 'New Rule'}
        </h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit as any)} className="space-y-6">

          {/* ── General ── */}
          <section className="rounded-lg border p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">General</h2>

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl><Input placeholder="Morning reminder" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="firingMode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Firing mode</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="FIRE_MULTIPLE">Fire Multiple</SelectItem>
                        <SelectItem value="FIRE_ONCE">Fire Once</SelectItem>
                        <SelectItem value="SLEEP">Sleep</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {firingMode === 'SLEEP' && (
                <FormField
                  control={form.control}
                  name="sleepMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sleep (minutes)</FormLabel>
                      <FormControl><Input type="number" min={0} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
          </section>

          <Separator />

          {/* ── Trigger ── */}
          <section className="rounded-lg border p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Trigger</h2>

            <FormField
              control={form.control}
              name="triggerType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {TRIGGER_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {triggerType === 'TIME' && (
              <FormField control={form.control} name="triggerTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>Time (HH:mm)</FormLabel>
                  <FormControl><Input type="time" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {triggerType === 'DAY_OF_WEEK' && (
              <FormField control={form.control} name="triggerDayOfWeek" render={({ field }) => (
                <FormItem>
                  <FormLabel>Day of week</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {DAY_OF_WEEK_OPTIONS.map(d => (
                        <SelectItem key={d} value={d}>{d.charAt(0) + d.slice(1).toLowerCase()}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {triggerType === 'DAY_OF_MONTH' && (
              <FormField control={form.control} name="triggerDay" render={({ field }) => (
                <FormItem>
                  <FormLabel>Day of month (1–31)</FormLabel>
                  <FormControl><Input type="number" min={1} max={31} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {triggerType === 'DAY_OF_YEAR' && (
              <FormField control={form.control} name="triggerDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Date — year is ignored, fires annually</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {triggerType === 'FILE_SIZE' && (
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="triggerFilePath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>File path</FormLabel>
                    <FormControl><Input placeholder="/var/log/app.log" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="triggerThresholdKb" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Threshold (KB)</FormLabel>
                    <FormControl><Input type="number" min={1} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            )}

            {triggerType === 'FILE_IN_DIRECTORY' && (
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="triggerDirectoryPath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Directory path</FormLabel>
                    <FormControl><Input placeholder="/home/user/watch/" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="triggerFileName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>File name</FormLabel>
                    <FormControl><Input placeholder="report.pdf" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            )}
          </section>

          <Separator />

          {/* ── Action ── */}
          <section className="rounded-lg border p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Action</h2>

            <FormField
              control={form.control}
              name="actionType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {ACTION_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {actionType === 'MESSAGE' && (
              <FormField control={form.control} name="actionMessage" render={({ field }) => (
                <FormItem>
                  <FormLabel>Message</FormLabel>
                  <FormControl><Input placeholder="Good morning!" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {actionType === 'AUDIO' && (
              <FormField control={form.control} name="actionFilePath" render={({ field }) => (
                <FormItem>
                  <FormLabel>Audio file path</FormLabel>
                  <FormControl><Input placeholder="/home/user/sound.mp3" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {actionType === 'FILE' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="actionSourcePath" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source path</FormLabel>
                      <FormControl><Input placeholder="/source/file.txt" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="actionDestinationPath" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Destination path</FormLabel>
                      <FormControl><Input placeholder="/destination/" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="actionOperation" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Operation</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {FILE_OPERATIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}

            {actionType === 'FILE_APPEND' && (
              <>
                <FormField control={form.control} name="actionFilePath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>File path</FormLabel>
                    <FormControl><Input placeholder="/home/user/log.txt" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="actionContent" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content to append</FormLabel>
                    <FormControl><Textarea rows={3} placeholder="Log entry..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}

            {actionType === 'EXECUTE_PROGRAM' && (
              <>
                <FormField control={form.control} name="actionProgramPath" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Program path</FormLabel>
                    <FormControl><Input placeholder="/usr/bin/sync" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="actionArgs" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Arguments (comma-separated)</FormLabel>
                    <FormControl><Input placeholder="--flag, value" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}

            {actionType === 'COMPOSITE' && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Sub-actions are executed in order.</p>
                {fields.map((field, index) => (
                  <CompositeSubAction
                    key={field.id}
                    index={index}
                    remove={remove}
                    form={form as unknown as UseFormReturn<FormValues>}
                  />
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ type: 'MESSAGE' })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add sub-action
                </Button>
              </div>
            )}
          </section>

          {saveMutation.isError && (
            <p className="text-sm text-destructive">
              Failed to save. Check the backend connection.
            </p>
          )}

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => navigate('/')}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Rule'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
