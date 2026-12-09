import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { toggleGroupClassName, toggleGroupItemClassName } from '../../styles/toggle-group.ts'
import { toggleVariants } from '../../styles/toggle.ts'
import { cn } from '../../styles/utils.ts'
import { ToggleGroup, ToggleGroupItem } from '../../vue/toggle-group'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toggle-group-item"]')]
}

describe('ToggleGroup', () => {
  itRendersParts([
    {
      name: 'ToggleGroup',
      Component: ToggleGroup,
      slot: 'toggle-group',
      tag: 'div',
      className: toggleGroupClassName,
    },
    {
      name: 'ToggleGroupItem',
      Component: ToggleGroupItem,
      wrap: (child) => h(ToggleGroup, null, () => child),
      slot: 'toggle-group-item',
      tag: 'button',
      className: cn(toggleGroupItemClassName, toggleVariants()),
    },
  ])

  it("gives its items the group's variant, size and spacing", async () => {
    await render(() =>
      h(ToggleGroup, { variant: 'outline', size: 'sm', spacing: 0 }, () =>
        h(ToggleGroupItem, { value: 'a', size: 'lg' }),
      ),
    )
    const group = slot('toggle-group')!
    expect(group.getAttribute('data-spacing')).toBe('0')
    expect(group.style.getPropertyValue('--gap')).toBe('0')
    const [item] = items()
    expect(item.getAttribute('data-variant')).toBe('outline')
    expect(item.getAttribute('data-size')).toBe('sm')
    expect(item.getAttribute('data-spacing')).toBe('0')
    expect(item.className).toBe(
      cn(toggleGroupItemClassName, toggleVariants({ variant: 'outline', size: 'sm' })),
    )
  })

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation reaches the Base UI group as data-orientation="$expected"',
    async ({ orientation, expected }) => {
      await render(() => h(ToggleGroup, { orientation }, () => h(ToggleGroupItem, { value: 'a' })))
      expect(slot('toggle-group')!.getAttribute('data-orientation')).toBe(expected)
    },
  )

  it('presses one item at a time through the Base UI group, setting data-pressed', async () => {
    await render(() =>
      h(ToggleGroup, { defaultValue: ['left'] }, () => [
        h(ToggleGroupItem, { value: 'left', 'aria-label': 'Left' }),
        h(ToggleGroupItem, { value: 'right', 'aria-label': 'Right' }),
      ]),
    )
    const [left, right] = items()
    expect(left.hasAttribute('data-pressed')).toBe(true)
    expect(right.hasAttribute('data-pressed')).toBe(false)
    right.click()
    await nextTick()
    expect(right.hasAttribute('data-pressed')).toBe(true)
    expect(left.hasAttribute('data-pressed')).toBe(false)
    // The pressed background keys on that attribute, not on Radix's data-state.
    expect(toggleGroupItemClassName).toContain('data-pressed:bg-muted')
  })
})
