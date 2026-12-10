import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarSeparator,
} from '../../svelte/toolbar'
import ToolbarFixture from './fixtures/ToolbarFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { itRendersParts, mountGroup, slot } from './parts.ts'

afterEach(unmountAll)

const inToolbar = { Component: Toolbar }

function buttons() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toolbar-button"]')]
}

describe('Toolbar', () => {
  itRendersParts([
    {
      name: 'Toolbar',
      Component: Toolbar,
      slot: 'toolbar',
      tag: 'div',
      className: styles.toolbarClassName,
    },
    {
      name: 'ToolbarGroup',
      Component: ToolbarGroup,
      wrap: inToolbar,
      slot: 'toolbar-group',
      tag: 'div',
      className: styles.toolbarGroupClassName,
    },
    {
      name: 'ToolbarButton',
      Component: ToolbarButton,
      wrap: inToolbar,
      slot: 'toolbar-button',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'sm' }),
    },
    {
      name: 'ToolbarLink',
      Component: ToolbarLink,
      props: { href: '#' },
      wrap: inToolbar,
      slot: 'toolbar-link',
      tag: 'a',
      className: buttonVariants({ variant: 'link', size: 'sm' }),
    },
    {
      name: 'ToolbarInput',
      Component: ToolbarInput,
      wrap: inToolbar,
      slot: 'toolbar-input',
      tag: 'input',
      className: styles.toolbarInputClassName,
    },
    {
      name: 'ToolbarSeparator',
      Component: ToolbarSeparator,
      wrap: inToolbar,
      slot: 'toolbar-separator',
      tag: 'div',
      className: styles.toolbarSeparatorClassName,
    },
  ])

  it.each([
    { variant: 'outline' as const, size: 'icon-sm' as const },
    { variant: 'secondary' as const, size: 'default' as const },
  ])('ToolbarButton takes buttonVariants $variant and $size', async ({ variant, size }) => {
    await mountGroup(Toolbar, {}, [{ Component: ToolbarButton, props: { variant, size } }])
    expect(slot('toolbar-button')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant, size })),
    )
  })

  it('writes data-orientation on the root and the opposite on its separator', async () => {
    await mount(ToolbarFixture, { orientation: 'vertical' })
    expect(slot('toolbar')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('toolbar-separator')!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('moves focus between its buttons with the arrow keys (one tab stop)', async () => {
    await mount(ToolbarFixture)
    const [bold, italic] = buttons()
    expect(bold.tabIndex).toBe(0)
    expect(italic.tabIndex).toBe(-1)
    await interact(() => bold.focus())
    expect(document.activeElement).toBe(bold)
    await interact(() =>
      bold.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    )
    expect(document.activeElement).toBe(italic)
  })
})
