import { Bell } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface AlarmPopupProps {
  open: boolean
  ruleName: string
  message: string
  onDismiss: () => void
}

export function AlarmPopup({ open, ruleName, message, onDismiss }: AlarmPopupProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onDismiss()}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader className="items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Bell className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-xl">{ruleName}</DialogTitle>
        </DialogHeader>

        <p className="py-2 text-base text-foreground">{message}</p>

        <DialogFooter className="justify-center sm:justify-center">
          <Button onClick={onDismiss} className="w-full sm:w-auto">
            Dismiss
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
