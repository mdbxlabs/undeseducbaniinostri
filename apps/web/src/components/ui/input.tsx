import { Field } from '@base-ui/react/field'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

type Props = Omit<ComponentProps<typeof Field.Control>, 'onChange' | 'value'> & {
  label: string
  value: string
  onValueChange: (value: string) => void
  description?: string
}

/** Câmp de text cu etichetă (Base UI Field), în stilul proiectului. */
export function TextField({
  label,
  value,
  onValueChange,
  description,
  className,
  ...props
}: Props) {
  return (
    <Field.Root className={cn('grid gap-1', className)}>
      <Field.Label className="text-sm font-bold">{label}</Field.Label>
      <Field.Control
        value={value}
        onValueChange={(v) => onValueChange(String(v))}
        className="min-h-11 border border-ink bg-paper px-3 py-2 text-base font-normal placeholder:text-ink-soft/70 focus:outline-2 focus:-outline-offset-1 focus:outline-ink"
        {...props}
      />
      {description ? (
        <Field.Description className="text-sm text-ink-soft">{description}</Field.Description>
      ) : null}
    </Field.Root>
  )
}

/** Câmp de e-mail pentru formulare trimise direct (fără stare în React). */
export function EmailField({ label, name = 'email' }: { label: string; name?: string }) {
  return (
    <Field.Root name={name} className="grid flex-1 gap-1">
      <Field.Label className="text-sm font-bold">{label}</Field.Label>
      <Field.Control
        type="email"
        required
        autoComplete="email"
        className="min-h-11 border border-ink bg-paper px-3 py-2 text-base font-normal focus:outline-2 focus:-outline-offset-1 focus:outline-ink"
      />
    </Field.Root>
  )
}
