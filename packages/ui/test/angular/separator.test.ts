import { afterEach, describe, expect, it } from 'vitest'
import { Separator } from '../../angular/separator/separator.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Separator', () => {
  itRendersParts([
    {
      name: 'Separator',
      imports: [Separator],
      template: `<div uiSeparator class="mt-7"></div>`,
      slot: 'separator',
      tag: 'div',
      className: separatorClassName,
    },
  ])

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation renders the Base UI separator with data-orientation="$expected"',
    async ({ orientation, expected }) => {
      const attribute = orientation ? ` orientation="${orientation}"` : ''
      await renderTemplate([Separator], `<div uiSeparator${attribute}></div>`)
      const separator = slot('separator')!
      expect(separator.getAttribute('role')).toBe('separator')
      expect(separator.getAttribute('aria-orientation')).toBe(expected)
      expect(separator.getAttribute('data-orientation')).toBe(expected)
      // The size classes are keyed to that attribute.
      expect(separatorClassName).toContain(`data-[orientation=${expected}]:`)
    },
  )
})
