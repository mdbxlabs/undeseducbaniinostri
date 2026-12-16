import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import type { ReactNode } from 'react'

/** Casetă de bifat Base UI cu eticheta ei, în nuanța `stamp`. */
export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  children,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Checkbox.Root randează controlul în etichetă
    <label className="flex min-h-6 items-center gap-2 text-sm data-disabled:opacity-50">
      <BaseCheckbox.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="flex size-5 shrink-0 items-center justify-center border border-ink bg-paper text-paper data-checked:bg-stamp data-checked:border-stamp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink data-disabled:opacity-50"
      >
        <BaseCheckbox.Indicator className="flex data-unchecked:hidden" aria-hidden="true">
          ✓
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {children}
    </label>
  )
}
