import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  closeLabel: string
  children: ReactNode
}

/** Fereastră modală (focus prins, Esc o închide); stil de hârtie cu contur de cerneală. */
export function Dialog({ open, onOpenChange, title, description, closeLabel, children }: Props) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-40 bg-ink/40" />
        <BaseDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 border-2 border-ink bg-paper p-6">
          <BaseDialog.Title className="font-display text-xl font-bold">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="mt-2 text-ink-soft">
              {description}
            </BaseDialog.Description>
          ) : null}
          <div className="mt-5">{children}</div>
          <BaseDialog.Close className="mt-6 min-h-11 border border-ink px-4 py-2 font-bold hover:bg-ink hover:text-paper">
            {closeLabel}
          </BaseDialog.Close>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
