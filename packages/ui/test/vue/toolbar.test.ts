import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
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
} from '../../vue/toolbar'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inToolbar = (child: VNode) => h(Toolbar, null, () => child)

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
    await render(() => inToolbar(h(ToolbarButton, { variant, size })))
    expect(slot('toolbar-button')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant, size })),
    )
  })

  it('writes data-orientation on the root and the opposite on its separator', async () => {
    await render(() => h(Toolbar, { orientation: 'vertical' }, () => h(ToolbarSeparator)))
    expect(slot('toolbar')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('toolbar-separator')!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('moves focus between its buttons with the arrow keys (one tab stop)', async () => {
    await render(() =>
      h(Toolbar, null, () =>
        h(ToolbarGroup, null, () => [
          h(ToolbarButton, null, () => 'Bold'),
          h(ToolbarButton, null, () => 'Italic'),
        ]),
      ),
    )
    await nextTick()
    const [bold, italic] = buttons()
    expect(bold.tabIndex).toBe(0)
    expect(italic.tabIndex).toBe(-1)
    bold.focus()
    await nextTick()
    expect(document.activeElement).toBe(bold)
    bold.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(document.activeElement).toBe(italic)
  })
})
