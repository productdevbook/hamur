import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/button-group.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
  buttonGroupVariants,
} from '../../svelte/button-group'
import RenderFixture from './fixtures/RenderFixture.svelte'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('ButtonGroup', () => {
  it('re-exports the shared buttonGroupVariants', () => {
    expect(buttonGroupVariants).toBe(styles.buttonGroupVariants)
  })

  itRendersParts([
    {
      name: 'ButtonGroup',
      Component: ButtonGroup,
      slot: 'button-group',
      tag: 'div',
      className: cn(styles.buttonGroupVariants()),
    },
    {
      name: 'ButtonGroupText',
      Component: ButtonGroupText,
      slot: 'button-group-text',
      tag: 'div',
      className: styles.buttonGroupTextClassName,
    },
    {
      name: 'ButtonGroupSeparator',
      Component: ButtonGroupSeparator,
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
      await mount(ButtonGroup, { orientation })
      const group = slot('button-group')!
      expect(group.getAttribute('role')).toBe('group')
      expect(group.getAttribute('data-orientation')).toBe(orientation)
      expect(group.className).toBe(cn(styles.buttonGroupVariants({ orientation })))
      expect(group.classList).toContain(marker)
    },
  )

  it('renders ButtonGroupText through useRender: render replaces the <div>', async () => {
    await mount(RenderFixture, { part: 'button-group-text' })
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
      await mount(ButtonGroupSeparator, { orientation })
      const separator = slot('button-group-separator')!
      expect(separator.getAttribute('role')).toBe('separator')
      expect(separator.getAttribute('data-orientation')).toBe(expected)
    },
  )
})
