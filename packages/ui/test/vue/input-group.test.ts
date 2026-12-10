import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import { inputClassName } from '../../styles/input.ts'
import * as styles from '../../styles/input-group.ts'
import { textareaClassName } from '../../styles/textarea.ts'
import { cn } from '../../styles/utils.ts'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from '../../vue/input-group'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('InputGroup', () => {
  itRendersParts([
    {
      name: 'InputGroup',
      Component: InputGroup,
      slot: 'input-group',
      tag: 'div',
      className: styles.inputGroupClassName,
    },
    {
      name: 'InputGroupAddon',
      Component: InputGroupAddon,
      slot: 'input-group-addon',
      tag: 'div',
      className: cn(styles.inputGroupAddonVariants()),
    },
    // The input and the textarea are the Input and Textarea items, with the control slot.
    {
      name: 'InputGroupInput',
      Component: InputGroupInput,
      slot: 'input-group-control',
      tag: 'input',
      className: cn(inputClassName, styles.inputGroupInputClassName),
    },
    {
      name: 'InputGroupTextarea',
      Component: InputGroupTextarea,
      slot: 'input-group-control',
      tag: 'textarea',
      className: cn(textareaClassName, styles.inputGroupTextareaClassName),
    },
  ])

  it('is a group', async () => {
    await render(() => h(InputGroup))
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
      await render(() => h(InputGroupAddon, { align }))
      const addon = slot('input-group-addon')!
      expect(addon.getAttribute('role')).toBe('group')
      expect(addon.getAttribute('data-align')).toBe(expected)
      expect(addon.className).toBe(cn(styles.inputGroupAddonVariants({ align })))
      expect(addon.classList).toContain(marker)
    },
  )

  it('InputGroupButton is a ghost Button of type="button" with the xs size by default', async () => {
    await render(() => h(InputGroupButton, null, () => 'Copy'))
    const button = slot('button')!
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('data-size')).toBe('xs')
    expect(button.className).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'default' }), styles.inputGroupButtonVariants()),
    )
    expect(button.classList).toContain('h-6')
    expect(button.textContent).toBe('Copy')
  })

  it('InputGroupButton takes the variant, the size and type="submit"', async () => {
    await render(() =>
      h(InputGroupButton, { variant: 'default', size: 'icon-sm', type: 'submit' }, () => 'Go'),
    )
    const button = slot('button')!
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.getAttribute('data-size')).toBe('icon-sm')
    expect(button.classList).toContain('bg-primary')
    expect(button.classList).toContain('size-8')
  })

  it('InputGroupText is a <span> with the text classes', async () => {
    await render(() => h(InputGroupText, null, () => 'USD'))
    const text = document.querySelector('span')!
    expect(text.className).toBe(styles.inputGroupTextClassName)
    expect(text.textContent).toBe('USD')
  })

  it('InputGroupInput is the Base UI Input, which sets data-disabled', async () => {
    await render(() => h(InputGroupInput, { disabled: true, placeholder: 'Search' }))
    const input = slot('input-group-control') as HTMLInputElement
    expect(input.placeholder).toBe('Search')
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(slot('input')).toBe(null)
  })
})
