// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  tabsListVariants,
} from '../../angular/tabs/tabs.ts'
import * as styles from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Tabs, TabsList, TabsTrigger, TabsContent]

const example = (tabsAttributes = '', listAttributes = '') => `
  <div uiTabs defaultValue="account"${tabsAttributes}>
    <div uiTabsList${listAttributes}>
      <button uiTabsTrigger value="account">Account</button>
      <button uiTabsTrigger value="password">Password</button>
    </div>
    <div uiTabsContent value="account">Account settings</div>
    <div uiTabsContent value="password">Password settings</div>
  </div>`

const variantMarkers = { default: 'bg-muted', line: 'bg-transparent' } as const

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')]
}

describe('Tabs', () => {
  itRendersParts([
    {
      name: 'Tabs',
      imports: parts,
      template: `<div uiTabs class="mt-7"></div>`,
      slot: 'tabs',
      tag: 'div',
      className: styles.tabsClassName,
    },
    {
      name: 'TabsList',
      imports: parts,
      template: `<div uiTabs defaultValue="a"><div uiTabsList class="mt-7"></div></div>`,
      slot: 'tabs-list',
      tag: 'div',
      className: tabsListVariants(),
    },
    {
      name: 'TabsTrigger',
      imports: parts,
      template: `<div uiTabs defaultValue="a"><div uiTabsList>
        <button uiTabsTrigger value="a" class="mt-7"></button>
      </div></div>`,
      slot: 'tabs-trigger',
      tag: 'button',
      className: styles.tabsTriggerClassName,
    },
    {
      name: 'TabsContent',
      imports: parts,
      template: `<div uiTabs defaultValue="a"><div uiTabsContent value="a" class="mt-7"></div></div>`,
      slot: 'tabs-content',
      tag: 'div',
      className: styles.tabsContentClassName,
    },
  ])

  it.each(
    Object.entries(variantMarkers).map(([variant, marker]) => ({
      variant: variant as keyof typeof variantMarkers,
      marker,
    })),
  )('TabsList variant="$variant" adds $marker and data-variant', async ({ variant, marker }) => {
    await renderTemplate(parts, example('', ` [variant]="'${variant}'"`))
    const list = slot('tabs-list')!
    expect(classes(list)).toEqual(classesOf(cn(tabsListVariants({ variant }))))
    expect(list.classList).toContain(marker)
    expect(list.getAttribute('data-variant')).toBe(variant)
  })

  it('selects a tab on a click: data-active, aria-selected and its panel shown', async () => {
    await renderTemplate(parts, example())
    const [account, password] = triggers()
    expect(account.hasAttribute('data-active')).toBe(true)
    expect(password.hasAttribute('data-active')).toBe(false)
    expect(slot('tabs-content')!.textContent).toBe('Account settings')
    password.click()
    await flush()
    expect(password.hasAttribute('data-active')).toBe(true)
    expect(password.getAttribute('aria-selected')).toBe('true')
    expect(account.hasAttribute('data-active')).toBe(false)
    // Base UI unmounts the inactive panel.
    const panels = [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-content"]')]
    expect(panels.map((panel) => panel.textContent)).toEqual(['Password settings'])
  })

  it('passes orientation to the Base UI root, so ArrowDown moves between vertical tabs', async () => {
    await renderTemplate(parts, example(` orientation="vertical"`))
    expect(slot('tabs')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('tabs-list')!.getAttribute('aria-orientation')).toBe('vertical')
    const [account, password] = triggers()
    account.focus()
    await flush()
    account.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flush()
    expect(document.activeElement).toBe(password)
  })

  it('writes data-orientation="horizontal" without an orientation, as React passes', async () => {
    await renderTemplate(parts, example())
    expect(slot('tabs')!.getAttribute('data-orientation')).toBe('horizontal')
  })
})
