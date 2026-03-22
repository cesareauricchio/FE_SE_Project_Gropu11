import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, FileCode, Loader2 } from 'lucide-react'
import { listPrograms, type ProgramEntry } from '@/api/fsApi'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface FileBrowserDialogProps {
  readonly open: boolean
  readonly onSelect: (path: string) => void
  readonly onClose: () => void
}

export function FileBrowserDialog({ open, onSelect, onClose }: FileBrowserDialogProps) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<ProgramEntry | null>(null)
  const [manualPath, setManualPath] = useState('')

  const { data: programs = [], isLoading, isError } = useQuery({
    queryKey: ['fs', 'programs'],
    queryFn: listPrograms,
    enabled: open,
    staleTime: 5 * 60 * 1000, // re-scan at most every 5 min
  })

  const filtered = programs.filter(p =>
    p.name.toLowerCase().includes(query.toLowerCase())
  )

  function handleConfirm() {
    const path = selected ? selected.path : manualPath.trim()
    if (path) {
      onSelect(path)
      onClose()
      setQuery('')
      setSelected(null)
      setManualPath('')
    }
  }

  function handleClose() {
    onClose()
    setQuery('')
    setSelected(null)
    setManualPath('')
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Select a program</DialogTitle>
          <p className="text-xs text-muted-foreground">
            Scanning Program Files and AppData
          </p>
        </DialogHeader>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelected(null) }}
            autoFocus
          />
        </div>

        {/* List */}
        <div className="h-64 overflow-y-auto rounded-md border">
          {isLoading && (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Scanning installed programs…
            </div>
          )}
          {isError && (
            <div className="flex h-full items-center justify-center text-sm text-destructive">
              Could not scan program folders.
            </div>
          )}
          {!isLoading && !isError && filtered.length === 0 && (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No programs found
            </div>
          )}
          {filtered.map((entry) => (
            <button
              key={entry.path}
              type="button"
              className={cn(
                'flex w-full items-center gap-3 px-3 py-2 text-sm text-left transition-colors hover:bg-accent',
                selected?.path === entry.path && 'bg-accent font-medium'
              )}
              onClick={() => setSelected(entry)}
              onDoubleClick={handleConfirm}
            >
              <FileCode className="h-4 w-4 shrink-0 text-blue-500" />
              <div className="min-w-0">
                <p className="truncate">{entry.name.replace(/\.exe$/i, '')}</p>
                <p className="truncate text-xs text-muted-foreground">{entry.path}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Manual path fallback */}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Or paste the full path manually:</p>
          <Input
            placeholder="C:\Users\...\Spotify.exe"
            value={manualPath}
            onChange={(e) => { setManualPath(e.target.value); setSelected(null) }}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button disabled={!selected && !manualPath.trim()} onClick={handleConfirm}>Select</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
