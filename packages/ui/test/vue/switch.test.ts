import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { switchClassName, switchThumbClassName } from '../../styles/switch.ts'
import { Switch } from '../../vue/switch'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Switch', () => {
  itRendersParts([
    { name: 'Switch', Component: Switch, slot: 'switch', tag: 'span', className: switchClassName },
  ])

  it.each([
    { size: undefined, expected: 'default' },
    { size: 'sm' as const, expected: 'sm' },
  ])(
    'size=$size sets data-size="$expected", which the classes key on',
    async ({ size, expected }) => {
      await render(() => h(Switch, { size }))
      expect(slot('switch')!.getAttribute('data-size')).toBe(expected)
      expect(switchClassName).toContain(`data-[size=${expected}]:h-`)
    },
  )

  it('toggles data-checked on the Base UI switch and its thumb when clicked', async () => {
    await render(() => h(Switch, { 'aria-label': 'Airplane mode' }))
    const root = slot('switch')!
    const thumb = slot('switch-thumb')!
    expect(thumb.getAttribute('class')).toBe(switchThumbClassName)
    expect(root.hasAttribute('data-unchecked')).toBe(true)
    expect(thumb.hasAttribute('data-checked')).toBe(false)

    root.click()
    await nextTick()
    expect(root.hasAttribute('data-checked')).toBe(true)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(thumb.hasAttribute('data-checked')).toBe(true)
  })
})
