import { afterEach, describe, expect, it } from 'vitest'
import { ToggleGroup, ToggleGroupItem } from '../../angular/toggle-group/toggle-group.ts'
import { toggleGroupClassName, toggleGroupItemClassName } from '../../styles/toggle-group.ts'
import { toggleVariants } from '../../styles/toggle.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

function items() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toggle-group-item"]')]
}

describe('ToggleGroup', () => {
  itRendersParts([
    {
      name: 'ToggleGroup',
      imports: [ToggleGroup],
      template: `<div uiToggleGroup class="mt-7"></div>`,
      slot: 'toggle-group',
      tag: 'div',
      className: toggleGroupClassName,
    },
    {
      name: 'ToggleGroupItem',
      imports: [ToggleGroup, ToggleGroupItem],
      template: `<div uiToggleGroup><button uiToggleGroupItem class="mt-7"></button></div>`,
      slot: 'toggle-group-item',
      tag: 'button',
      className: cn(toggleGroupItemClassName, toggleVariants()),
    },
  ])

  it("gives its items the group's variant, size and spacing", async () => {
    await renderTemplate(
      [ToggleGroup, ToggleGroupItem],
      `<div uiToggleGroup [variant]="'outline'" [size]="'sm'" [spacing]="0">
        <button uiToggleGroupItem value="a" [size]="'lg'"></button>
      </div>`,
    )
    const group = slot('toggle-group')!
    expect(group.getAttribute('data-spacing')).toBe('0')
    expect(group.style.getPropertyValue('--gap')).toBe('0')
    const [item] = items()
    expect(item.getAttribute('data-variant')).toBe('outline')
    expect(item.getAttribute('data-size')).toBe('sm')
    expect(item.getAttribute('data-spacing')).toBe('0')
    expect(classes(item)).toEqual(
      classesOf(cn(toggleGroupItemClassName, toggleVariants({ variant: 'outline', size: 'sm' }))),
    )
  })

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation reaches the Base UI group as data-orientation="$expected"',
    async ({ orientation, expected }) => {
      const attribute = orientation ? ` orientation="${orientation}"` : ''
      await renderTemplate(
        [ToggleGroup, ToggleGroupItem],
        `<div uiToggleGroup${attribute}><button uiToggleGroupItem value="a"></button></div>`,
      )
      expect(slot('toggle-group')!.getAttribute('data-orientation')).toBe(expected)
    },
  )

  it('presses one item at a time through the Base UI group, setting data-pressed', async () => {
    await renderTemplate(
      [ToggleGroup, ToggleGroupItem],
      `<div uiToggleGroup [defaultValue]="['left']">
        <button uiToggleGroupItem value="left" aria-label="Left"></button>
        <button uiToggleGroupItem value="right" aria-label="Right"></button>
      </div>`,
    )
    const [left, right] = items()
    expect(left.hasAttribute('data-pressed')).toBe(true)
    expect(right.hasAttribute('data-pressed')).toBe(false)
    right.click()
    await flush()
    expect(right.hasAttribute('data-pressed')).toBe(true)
    expect(left.hasAttribute('data-pressed')).toBe(false)
    // The pressed background keys on that attribute, not on Radix's data-state.
    expect(toggleGroupItemClassName).toContain('data-pressed:bg-muted')
  })
})
