import { afterEach, describe, expect, it } from 'vitest'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from '../../angular/input-group/input-group.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/input-group.ts'
import { inputClassName } from '../../styles/input.ts'
import { textareaClassName } from '../../styles/textarea.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('InputGroup', () => {
  itRendersParts([
    {
      name: 'InputGroup',
      imports: [InputGroup],
      template: `<div uiInputGroup class="mt-7"></div>`,
      slot: 'input-group',
      tag: 'div',
      className: styles.inputGroupClassName,
    },
    {
      name: 'InputGroupAddon',
      imports: [InputGroupAddon],
      template: `<div uiInputGroupAddon class="mt-7"></div>`,
      slot: 'input-group-addon',
      tag: 'div',
      className: cn(styles.inputGroupAddonVariants()),
    },
    // The input and the textarea are the Input and Textarea items, with the control slot.
    {
      name: 'InputGroupInput',
      imports: [InputGroupInput],
      template: `<input uiInputGroupInput class="mt-7" />`,
      slot: 'input-group-control',
      tag: 'input',
      className: cn(inputClassName, styles.inputGroupInputClassName),
    },
    {
      name: 'InputGroupTextarea',
      imports: [InputGroupTextarea],
      template: `<textarea uiInputGroupTextarea class="mt-7"></textarea>`,
      slot: 'input-group-control',
      tag: 'textarea',
      className: cn(textareaClassName, styles.inputGroupTextareaClassName),
    },
  ])

  it('is a group', async () => {
    await renderTemplate([InputGroup], `<div uiInputGroup></div>`)
    expect(slot('input-group')!.getAttribute('role')).toBe('group')
  })

  it.each([
    { align: undefined, expected: 'inline-start', marker: 'order-first' },
    { align: 'inline-end' as const, expected: 'inline-end', marker: 'pr-2' },
    { align: 'block-start' as const, expected: 'block-start', marker: 'pt-2' },
    { align: 'block-end' as const, expected: 'block-end', marker: 'pb-2' },
  ])(
    'InputGroupAddon align=$align sets data-align="$expected" and adds $marker',
    async ({ align, expected, marker }) => {
      const attribute = align ? ` align="${align}"` : ''
      await renderTemplate([InputGroupAddon], `<div uiInputGroupAddon${attribute}></div>`)
      const addon = slot('input-group-addon')!
      expect(addon.getAttribute('role')).toBe('group')
      expect(addon.getAttribute('data-align')).toBe(expected)
      expect(classes(addon)).toEqual(classesOf(cn(styles.inputGroupAddonVariants({ align }))))
      expect(addon.classList).toContain(marker)
    },
  )

  it('InputGroupButton is a ghost Button of type="button" with the xs size by default', async () => {
    await renderTemplate([InputGroupButton], `<button uiInputGroupButton>Copy</button>`)
    const button = slot('button')!
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('data-size')).toBe('xs')
    expect(classes(button)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'default' }),
          styles.inputGroupButtonVariants(),
        ),
      ),
    )
    expect(button.classList).toContain('h-6')
  })

  it('InputGroupButton takes the variant, the size and type="submit"', async () => {
    await renderTemplate(
      [InputGroupButton],
      `<button uiInputGroupButton [variant]="'default'" [size]="'icon-sm'" type="submit">Go</button>`,
    )
    const button = slot('button')!
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.getAttribute('data-size')).toBe('icon-sm')
    expect(button.classList).toContain('bg-primary')
    expect(button.classList).toContain('size-8')
  })

  it('InputGroupText is a <span> with the text classes', async () => {
    await renderTemplate([InputGroupText], `<span uiInputGroupText>USD</span>`)
    const text = document.querySelector('span')!
    expect(classes(text)).toEqual(classesOf(styles.inputGroupTextClassName))
  })

  it('InputGroupInput is the Base UI Input, which sets data-disabled', async () => {
    await renderTemplate(
      [InputGroupInput],
      `<input uiInputGroupInput disabled placeholder="Search" />`,
    )
    const input = slot('input-group-control') as HTMLInputElement
    expect(input.placeholder).toBe('Search')
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(slot('input')).toBe(null)
  })
})
