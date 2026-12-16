import { Select as BaseSelect } from '@base-ui/react/select'
import { cn } from '../../lib/cn'

export type SelectOption = { value: string; label: string }

type Props = {
  label: string
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  className?: string
  /** Etichetă pe același rând cu selecția (în loc de deasupra). */
  inline?: boolean
}

/**
 * Selecție cu etichetă, construită pe Base UI Select (stil shadcn).
 * Hârtie, contur `ink`, fără umbre; meniul are aceeași liniatură ca restul paginii.
 */
export function SelectField({ label, value, onValueChange, options, className, inline }: Props) {
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(v) => {
        if (typeof v === 'string') onValueChange(v)
      }}
      items={options}
    >
      <div className={cn(inline ? 'flex items-center gap-3' : 'grid gap-1', className)}>
        <BaseSelect.Label className="text-sm font-bold">{label}</BaseSelect.Label>
        <BaseSelect.Trigger className="flex min-h-11 w-full items-center justify-between gap-3 border border-ink bg-paper px-3 py-2 text-left text-base font-normal data-[popup-open]:bg-paper-deep">
          <BaseSelect.Value />
          <BaseSelect.Icon aria-hidden="true" className="text-ink-soft">
            ▾
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <BaseSelect.Popup className="max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto border border-ink bg-paper py-1 outline-none">
            <BaseSelect.List>
              {options.map((o) => (
                <BaseSelect.Item
                  key={o.value}
                  value={o.value}
                  className="grid cursor-default grid-cols-[1.25rem_1fr] items-baseline gap-1 px-3 py-2 text-base data-[highlighted]:bg-ink data-[highlighted]:text-paper"
                >
                  <BaseSelect.ItemIndicator aria-hidden="true">✓</BaseSelect.ItemIndicator>
                  <BaseSelect.ItemText className="col-start-2">{o.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
