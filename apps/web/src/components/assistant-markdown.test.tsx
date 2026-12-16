// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './assistant-markdown'

describe('Markdown (Ban)', () => {
  it('randează îngroșat, listă și link către pagină a site-ului', () => {
    render(
      <Markdown
        text={'Datoria e **58,9 %** din PIB.\n\n- unu\n- doi\n\nVezi [Datorie](/datorie).'}
      />,
    )
    expect(screen.getByText('58,9 %').tagName).toBe('STRONG')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Datorie' }).getAttribute('href')).toBe('/datorie')
  })
  it('nu transformă linkuri externe sau HTML în elemente', () => {
    const { container } = render(
      <Markdown text={'[rău](https://exemplu.ro) <script>alert(1)</script>'} />,
    )
    expect(container.querySelector('a')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
  })
})
