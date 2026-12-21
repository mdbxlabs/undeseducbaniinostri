import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Secțiune care se deschide și se închide (Base UI Collapsible), în locul lui <details>. */
export function Collapsible({
  title,
  children,
  defaultOpen,
  open,
  onOpenChange,
  className,
}: {
  title: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}) {
  return (
    <BaseCollapsible.Root
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      className={className}
    >
      <BaseCollapsible.Trigger className="group flex min-h-11 w-full items-center gap-2 text-left font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
        <span aria-hidden="true" className="transition-transform group-data-panel-open:rotate-90">
          ▸
        </span>
        {title}
      </BaseCollapsible.Trigger>
      <BaseCollapsible.Panel className={cn('[&[hidden]:not([hidden=until-found])]:hidden')}>
        {children}
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  )
}
