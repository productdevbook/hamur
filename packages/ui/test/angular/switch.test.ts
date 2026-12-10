import { afterEach, describe, expect, it } from 'vitest'
import { Switch } from '../../angular/switch/switch.ts'
import { switchClassName, switchThumbClassName } from '../../styles/switch.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Switch', () => {
  itRendersParts([
    {
      name: 'Switch',
      imports: [Switch],
      template: `<span uiSwitch class="mt-7"></span>`,
      slot: 'switch',
      tag: 'span',
      className: switchClassName,
    },
  ])

  it.each([
    { size: undefined, expected: 'default' },
    { size: 'sm' as const, expected: 'sm' },
  ])(
    'size=$size sets data-size="$expected", which the classes key on',
    async ({ size, expected }) => {
      const attribute = size ? ` size="${size}"` : ''
      await renderTemplate([Switch], `<span uiSwitch${attribute}></span>`)
      expect(slot('switch')!.getAttribute('data-size')).toBe(expected)
      expect(switchClassName).toContain(`data-[size=${expected}]:h-`)
    },
  )

  it('toggles data-checked on the Base UI switch and its thumb when clicked', async () => {
    await renderTemplate([Switch], `<span uiSwitch aria-label="Airplane mode"></span>`)
    const root = slot('switch')!
    const thumb = slot('switch-thumb')!
    expect(classes(thumb)).toEqual(classesOf(switchThumbClassName))
    expect(root.hasAttribute('data-unchecked')).toBe(true)
    expect(thumb.hasAttribute('data-checked')).toBe(false)

    root.click()
    await flush()
    expect(root.hasAttribute('data-checked')).toBe(true)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(thumb.hasAttribute('data-checked')).toBe(true)
  })
})
