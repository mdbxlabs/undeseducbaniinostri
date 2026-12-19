import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

/**
 * Tabelele site-ului, în convenția shadcn: HTML semantic (`<table>`, `<th scope>`), deci
 * accesibil fără ARIA în plus, cu stilul registrului: cerneală pentru antet, linii fine între
 * rânduri, cifre tabelare. Base UI nu are o componentă de tabel; sortarea și filtrarea vin
 * din TanStack Table, peste aceste componente.
 */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <table className={cn('w-full border-collapse text-left tabular-nums', className)} {...props} />
  )
}

/** @public */
export function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
  return <caption className={cn('text-left', className)} {...props} />
}

export function TableHeader(props: ComponentProps<'thead'>) {
  return <thead {...props} />
}

export function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody {...props} />
}

/** @public */
export function TableFooter(props: ComponentProps<'tfoot'>) {
  return <tfoot {...props} />
}

export function TableRow(props: ComponentProps<'tr'>) {
  return <tr {...props} />
}

type Align = { align?: 'left' | 'right' }

/** Celulă de antet. Implicit antet de coloană; `scope="row"` pentru antetul unui rând. */
export function TableHead({
  className,
  scope = 'col',
  align,
  ...props
}: Omit<ComponentProps<'th'>, 'align'> & Align) {
  return (
    <th
      scope={scope}
      className={cn('py-2 pr-4 last:pr-0', align === 'right' && 'text-right', className)}
      {...props}
    />
  )
}

export function TableCell({
  className,
  align,
  ...props
}: Omit<ComponentProps<'td'>, 'align'> & Align) {
  return (
    <td
      className={cn('py-2 pr-4 last:pr-0', align === 'right' && 'text-right', className)}
      {...props}
    />
  )
}
