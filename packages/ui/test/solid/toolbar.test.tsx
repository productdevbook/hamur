import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarSeparator,
} from '../../solid/toolbar.tsx'
import * as styles from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const inToolbar = (child: () => JSX.Element) => <Toolbar>{child()}</Toolbar>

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
    await render(() => inToolbar(() => <ToolbarButton variant={variant} size={size} />))
    expect(slot('toolbar-button')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant, size })),
    )
  })

  it('writes data-orientation on the root and the opposite on its separator', async () => {
    await render(() => (
      <Toolbar orientation="vertical">
        <ToolbarSeparator />
      </Toolbar>
    ))
    expect(slot('toolbar')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('toolbar-separator')!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('moves focus between its buttons with the arrow keys (one tab stop)', async () => {
    await render(() => (
      <Toolbar>
        <ToolbarGroup>
          <ToolbarButton>Bold</ToolbarButton>
          <ToolbarButton>Italic</ToolbarButton>
        </ToolbarGroup>
      </Toolbar>
    ))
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
