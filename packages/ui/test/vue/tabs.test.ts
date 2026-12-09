import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'
import { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants } from '../../vue/tabs'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function example(props: { orientation?: 'horizontal' | 'vertical'; variant?: 'default' | 'line' }) {
  return h(Tabs, { defaultValue: 'account', orientation: props.orientation }, () => [
    h(TabsList, { variant: props.variant }, () => [
      h(TabsTrigger, { value: 'account' }, () => 'Account'),
      h(TabsTrigger, { value: 'password' }, () => 'Password'),
    ]),
    h(TabsContent, { value: 'account' }, () => 'Account settings'),
    h(TabsContent, { value: 'password' }, () => 'Password settings'),
  ])
}

const inTabs = (child: VNode) => h(Tabs, { defaultValue: 'a' }, () => child)

const variantMarkers = { default: 'bg-muted', line: 'bg-transparent' } as const

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')]
}

describe('Tabs', () => {
  itRendersParts([
    { name: 'Tabs', Component: Tabs, slot: 'tabs', tag: 'div', className: styles.tabsClassName },
    {
      name: 'TabsList',
      Component: TabsList,
      wrap: inTabs,
      slot: 'tabs-list',
      tag: 'div',
      className: tabsListVariants(),
    },
    {
      name: 'TabsTrigger',
      Component: TabsTrigger,
      props: { value: 'a' },
      wrap: (child) => inTabs(h(TabsList, null, () => child)),
      slot: 'tabs-trigger',
      tag: 'button',
      className: styles.tabsTriggerClassName,
    },
    {
      name: 'TabsContent',
      Component: TabsContent,
      props: { value: 'a' },
      wrap: inTabs,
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
    await render(() => example({ variant }))
    const list = slot('tabs-list')!
    expect(list.getAttribute('class')).toBe(cn(tabsListVariants({ variant })))
    expect(list.classList).toContain(marker)
    expect(list.getAttribute('data-variant')).toBe(variant)
  })

  it('selects a tab on a click: data-active, aria-selected and its panel shown', async () => {
    await render(() => example({}))
    const [account, password] = triggers()
    expect(account.hasAttribute('data-active')).toBe(true)
    expect(password.hasAttribute('data-active')).toBe(false)
    expect(slot('tabs-content')!.textContent).toBe('Account settings')
    password.click()
    await nextTick()
    expect(password.hasAttribute('data-active')).toBe(true)
    expect(password.getAttribute('aria-selected')).toBe('true')
    expect(account.hasAttribute('data-active')).toBe(false)
    // Base UI unmounts the inactive panel.
    const panels = [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-content"]')]
    expect(panels.map((panel) => panel.textContent)).toEqual(['Password settings'])
  })

  it('passes orientation to the Base UI root, so ArrowDown moves between vertical tabs', async () => {
    await render(() => example({ orientation: 'vertical' }))
    expect(slot('tabs')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('tabs-list')!.getAttribute('aria-orientation')).toBe('vertical')
    const [account, password] = triggers()
    account.focus()
    await nextTick()
    account.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    expect(document.activeElement).toBe(password)
  })
})
