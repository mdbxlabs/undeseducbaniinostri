import { Button as BaseButton } from '@base-ui/react/button'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

type Props = ComponentProps<typeof BaseButton> & {
  /** „contur” (implicit): chenar `ink`; „legatura”: arată ca o legătură subliniată. */
  variant?: 'contur' | 'plin' | 'legatura'
}

/** Buton Base UI în stilul proiectului: hârtie, chenar `ink`, fără umbre și fără colțuri rotunde. */
export function Button({ variant = 'contur', className, type = 'button', ...props }: Props) {
  return (
    <BaseButton
      type={type}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 text-base select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink data-disabled:opacity-50',
        variant === 'contur' && 'border border-ink bg-paper px-4 py-2 hover:bg-paper-deep',
        variant === 'plin' && 'border border-ink bg-ink px-4 py-2 text-paper hover:bg-ink/90',
        variant === 'legatura' && 'min-h-0 p-0 font-bold underline underline-offset-2',
        className,
      )}
      {...props}
    />
  )
}
