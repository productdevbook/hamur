import { afterEach, describe, expect, it } from 'vitest'
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
  buttonGroupVariants,
} from '../../angular/button-group/button-group.ts'
import * as styles from '../../styles/button-group.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('ButtonGroup', () => {
  it('re-exports the shared buttonGroupVariants', () => {
    expect(buttonGroupVariants).toBe(styles.buttonGroupVariants)
  })

  itRendersParts([
    {
      name: 'ButtonGroup',
      imports: [ButtonGroup],
      template: `<div uiButtonGroup class="mt-7"></div>`,
      slot: 'button-group',
      tag: 'div',
      className: cn(styles.buttonGroupVariants()),
    },
    {
      name: 'ButtonGroupText',
      imports: [ButtonGroupText],
      template: `<div uiButtonGroupText class="mt-7"></div>`,
      slot: 'button-group-text',
      tag: 'div',
      className: styles.buttonGroupTextClassName,
    },
    {
      name: 'ButtonGroupSeparator',
      imports: [ButtonGroupSeparator],
      template: `<div uiButtonGroupSeparator class="mt-7"></div>`,
      slot: 'button-group-separator',
      tag: 'div',
      className: cn(separatorClassName, styles.buttonGroupSeparatorClassName),
    },
  ])

  it.each([
    { orientation: 'horizontal' as const, marker: '[&>[data-slot]~[data-slot]]:border-l-0' },
    { orientation: 'vertical' as const, marker: 'flex-col' },
  ])(
    'orientation="$orientation" is a group with data-orientation and adds $marker',
    async ({ orientation, marker }) => {
      await renderTemplate([ButtonGroup], `<div uiButtonGroup orientation="${orientation}"></div>`)
      const group = slot('button-group')!
      expect(group.getAttribute('role')).toBe('group')
      expect(group.getAttribute('data-orientation')).toBe(orientation)
      expect(classes(group)).toEqual(classesOf(cn(styles.buttonGroupVariants({ orientation }))))
      expect(group.classList).toContain(marker)
    },
  )

  it('gets the text slot from useRender on the element the template writes', async () => {
    await renderTemplate([ButtonGroupText], `<label uiButtonGroupText for="url">https://</label>`)
    const text = slot('button-group-text')!
    expect(text.tagName).toBe('LABEL')
    expect(text.getAttribute('for')).toBe('url')
    expect(text.classList).toContain('bg-muted')
  })

  it.each([
    { orientation: undefined, expected: 'vertical' },
    { orientation: 'horizontal' as const, expected: 'horizontal' },
  ])(
    'ButtonGroupSeparator orientation=$orientation is a Base UI separator with data-orientation="$expected"',
    async ({ orientation, expected }) => {
      const attribute = orientation ? ` orientation="${orientation}"` : ''
      await renderTemplate([ButtonGroupSeparator], `<div uiButtonGroupSeparator${attribute}></div>`)
      const separator = slot('button-group-separator')!
      expect(separator.getAttribute('role')).toBe('separator')
      expect(separator.getAttribute('aria-orientation')).toBe(expected)
      expect(separator.getAttribute('data-orientation')).toBe(expected)
    },
  )
})
