import { useLocation } from '@tanstack/react-router'
import { useState } from 'react'
import { SITE_URL } from '../lib/site'
import { m } from '../paraglide/messages.js'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'
import { Tip } from './ui/tooltip'

/** Distribuirea paginii curente: copiere de link și trimitere către rețelele uzuale. */
export function ShareButton() {
  const { pathname, searchStr } = useLocation()
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const url = `${SITE_URL}${pathname}${searchStr}`
  const enc = encodeURIComponent(url)
  const text = encodeURIComponent(m.site_name())
  const links = [
    [m.share_whatsapp(), `https://wa.me/?text=${text}%20${enc}`],
    [m.share_facebook(), `https://www.facebook.com/sharer/sharer.php?u=${enc}`],
    [m.share_x(), `https://x.com/intent/post?text=${text}&url=${enc}`],
    [m.share_email(), `mailto:?subject=${text}&body=${enc}`],
  ] as const

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <Tip label={m.share_tip()}>
        <Button variant="legatura" onClick={() => setOpen(true)} className="font-normal">
          {m.share_button()}
        </Button>
      </Tip>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={m.share_title()}
        description={url}
        closeLabel={m.share_close()}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button variant="plin" onClick={copy} className="font-bold">
            {m.share_copy()}
          </Button>
          {links.map(([label, href]) => (
            <a key={label} href={href} rel="noopener noreferrer" target="_blank">
              {label}
            </a>
          ))}
        </div>
        <p role="status" className="mt-3 min-h-6 text-sm text-ink-soft">
          {copied ? m.share_copied() : ''}
        </p>
      </Dialog>
    </>
  )
}
