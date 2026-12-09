import { afterEach, describe, expect, it } from 'vitest'
import { separatorClassName } from '../../styles/separator.ts'
import { Separator } from '../../svelte/separator'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('Separator', () => {
  itRendersParts([
    {
      name: 'Separator',
      Component: Separator,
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
      await mount(Separator, { orientation })
      const separator = slot('separator')!
      expect(separator.getAttribute('role')).toBe('separator')
      expect(separator.getAttribute('aria-orientation')).toBe(expected)
      expect(separator.getAttribute('data-orientation')).toBe(expected)
      // The size classes are keyed to that attribute.
      expect(separatorClassName).toContain(`data-[orientation=${expected}]:`)
    },
  )
})
