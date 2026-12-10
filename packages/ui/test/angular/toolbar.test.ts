// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarSeparator,
} from '../../angular/toolbar/toolbar.ts'
import * as styles from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Toolbar, ToolbarGroup, ToolbarButton, ToolbarLink, ToolbarInput, ToolbarSeparator]

const inToolbar = (child: string) => `<div uiToolbar>${child}</div>`

function buttons() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toolbar-button"]')]
}

describe('Toolbar', () => {
  itRendersParts([
    {
      name: 'Toolbar',
      imports: parts,
      template: `<div uiToolbar class="mt-7"></div>`,
      slot: 'toolbar',
      tag: 'div',
      className: styles.toolbarClassName,
    },
    {
      name: 'ToolbarGroup',
      imports: parts,
      template: inToolbar(`<div uiToolbarGroup class="mt-7"></div>`),
      slot: 'toolbar-group',
      tag: 'div',
      className: styles.toolbarGroupClassName,
    },
    {
      name: 'ToolbarButton',
      imports: parts,
      template: inToolbar(`<button uiToolbarButton class="mt-7"></button>`),
      slot: 'toolbar-button',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'sm' }),
    },
    {
      name: 'ToolbarLink',
      imports: parts,
      template: inToolbar(`<a uiToolbarLink href="#" class="mt-7"></a>`),
      slot: 'toolbar-link',
      tag: 'a',
      className: buttonVariants({ variant: 'link', size: 'sm' }),
    },
    {
      name: 'ToolbarInput',
      imports: parts,
      template: inToolbar(`<input uiToolbarInput class="mt-7" />`),
      slot: 'toolbar-input',
      tag: 'input',
      className: styles.toolbarInputClassName,
    },
    {
      name: 'ToolbarSeparator',
      imports: parts,
      template: inToolbar(`<div uiToolbarSeparator class="mt-7"></div>`),
      slot: 'toolbar-separator',
      tag: 'div',
      className: styles.toolbarSeparatorClassName,
    },
  ])

  it.each([
    { variant: 'outline' as const, size: 'icon-sm' as const },
    { variant: 'secondary' as const, size: 'default' as const },
  ])('ToolbarButton takes buttonVariants $variant and $size', async ({ variant, size }) => {
    await renderTemplate(
      parts,
      inToolbar(`<button uiToolbarButton [variant]="'${variant}'" [size]="'${size}'"></button>`),
    )
    expect(classes(slot('toolbar-button')!)).toEqual(
      classesOf(cn(buttonVariants({ variant, size }))),
    )
  })

  it('ToolbarLink takes buttonVariants outline and default', async () => {
    await renderTemplate(
      parts,
      inToolbar(`<a uiToolbarLink href="#" [variant]="'outline'" [size]="'default'"></a>`),
    )
    expect(classes(slot('toolbar-link')!)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'outline', size: 'default' }))),
    )
  })

  it('writes data-orientation on the root and the opposite on its separator', async () => {
    await renderTemplate(
      parts,
      `<div uiToolbar orientation="vertical"><div uiToolbarSeparator></div></div>`,
    )
    expect(slot('toolbar')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('toolbar-separator')!.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('moves focus between its buttons with the arrow keys (one tab stop)', async () => {
    await renderTemplate(
      parts,
      `<div uiToolbar>
        <div uiToolbarGroup>
          <button uiToolbarButton>Bold</button>
          <button uiToolbarButton>Italic</button>
        </div>
      </div>`,
    )
    const [bold, italic] = buttons()
    expect(bold.tabIndex).toBe(0)
    expect(italic.tabIndex).toBe(-1)
    bold.focus()
    await flush()
    expect(document.activeElement).toBe(bold)
    bold.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(document.activeElement).toBe(italic)
  })
})
