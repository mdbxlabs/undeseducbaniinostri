import { Dialog } from '@base-ui/react/dialog'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { useState } from 'react'
import { assistantStatusQuery } from '../lib/assistant/status'
import { m } from '../paraglide/messages.js'
import { AssistantChat } from './assistant-chat'

/** Ban, în panou lateral pe orice pagină. Butonul apare doar dacă asistentul e activ. */
export function AssistantSheet() {
  const { data } = useQuery(assistantStatusQuery)
  const { pathname, searchStr } = useLocation()
  const [open, setOpen] = useState(false)
  if (!data?.enabled) return null
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="min-h-11 border border-ink bg-ink px-4 py-2 font-bold text-paper">
        {m.asst_open()}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 w-[min(28rem,100vw)] flex flex-col border-l-2 border-ink bg-paper p-5">
          <div className="flex items-baseline justify-between gap-4">
            <Dialog.Title className="font-display text-xl font-bold">{m.asst_name()}</Dialog.Title>
            <Dialog.Close className="min-h-11 border border-ink px-3 py-1 font-bold hover:bg-ink hover:text-paper">
              {m.share_close()}
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-1 text-sm text-ink-soft">
            {m.asst_sheet_desc()}
          </Dialog.Description>
          <p className="mt-2 text-sm">
            <Link to="/asistent" onClick={() => setOpen(false)}>
              {m.asst_fullscreen()}
            </Link>
          </p>
          <div className="mt-3 min-h-0 flex-1">
            <AssistantChat compact pagina={`${pathname}${searchStr}`} />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
