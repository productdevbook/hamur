import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants } from '../../solid/tabs.tsx'
import * as styles from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { orientation?: 'horizontal' | 'vertical'; variant?: 'default' | 'line' }) {
  return (
    <Tabs defaultValue="account" orientation={props.orientation}>
      <TabsList variant={props.variant}>
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">Account settings</TabsContent>
      <TabsContent value="password">Password settings</TabsContent>
    </Tabs>
  )
}

const inTabs = (child: () => JSX.Element) => <Tabs defaultValue="a">{child()}</Tabs>

const variantMarkers = { default: 'bg-muted', line: 'bg-transparent' } as const

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')]
}

describe('Tabs', () => {
  itRendersParts([
    {
      name: 'Tabs',
      Component: Tabs,
      slot: 'tabs',
      tag: 'div',
      className: styles.tabsClassName,
    },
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
      wrap: (child) => inTabs(() => <TabsList>{child()}</TabsList>),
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
    await render(() => <Example variant={variant} />)
    const list = slot('tabs-list')!
    expect(list.getAttribute('class')).toBe(cn(tabsListVariants({ variant })))
    expect(list.classList).toContain(marker)
    expect(list.getAttribute('data-variant')).toBe(variant)
  })

  it('selects a tab on a click: data-active, aria-selected and its panel shown', async () => {
    await render(() => <Example />)
    const [account, password] = triggers()
    expect(account.hasAttribute('data-active')).toBe(true)
    expect(password.hasAttribute('data-active')).toBe(false)
    expect(slot('tabs-content')!.textContent).toBe('Account settings')
    await interact(() => password.click())
    expect(password.hasAttribute('data-active')).toBe(true)
    expect(password.getAttribute('aria-selected')).toBe('true')
    expect(account.hasAttribute('data-active')).toBe(false)
    // Base UI unmounts the inactive panel.
    const panels = [...document.querySelectorAll<HTMLElement>('[data-slot="tabs-content"]')]
    expect(panels.map((panel) => panel.textContent)).toEqual(['Password settings'])
  })

  it('passes orientation to the Base UI root, so ArrowDown moves between vertical tabs', async () => {
    await render(() => <Example orientation="vertical" />)
    expect(slot('tabs')!.getAttribute('data-orientation')).toBe('vertical')
    expect(slot('tabs-list')!.getAttribute('aria-orientation')).toBe('vertical')
    const [account, password] = triggers()
    await interact(() => account.focus())
    await interact(() =>
      account.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })),
    )
    expect(document.activeElement).toBe(password)
  })
})
