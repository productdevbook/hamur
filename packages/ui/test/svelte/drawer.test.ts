import { afterEach, describe, expect, it } from 'vitest'
import {
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerSwipeHandle,
  DrawerTitle,
} from '../../svelte/drawer'
import * as styles from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'
import DrawerFixture from './fixtures/DrawerFixture.svelte'
import InDrawer from './fixtures/InDrawer.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { itRendersParts, mountGroup, slot } from './parts.ts'

afterEach(unmountAll)

async function open(props: Record<string, unknown> = {}) {
  await mount(DrawerFixture, props)
  await interact(() => slot('drawer-trigger')!.click())
}

describe('Drawer', () => {
  it('opens from the trigger and closes from DrawerClose', async () => {
    await mount(DrawerFixture)
    expect(slot('drawer-popup')).toBe(null)
    await interact(() => slot('drawer-trigger')!.click())
    const popup = slot('drawer-popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(slot('drawer-trigger')!.getAttribute('aria-expanded')).toBe('true')

    await interact(() => slot('drawer-close')!.click())
    expect(slot('drawer-popup')).toBe(null)
    expect(slot('drawer-trigger')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders the overlay, viewport, popup and Base UI content with their classes, class on the popup', async () => {
    await open()
    expect(slot('drawer-portal')).not.toBe(null)
    expect(slot('drawer-overlay')!.getAttribute('class')).toBe(styles.drawerOverlayClassName)
    const viewport = slot('drawer-viewport')!
    expect(viewport.getAttribute('class')).toBe(styles.drawerViewportClassName)
    expect(viewport.getAttribute('data-modal')).toBe('true')
    const popup = slot('drawer-popup')!
    expect(popup.parentElement).toBe(viewport)
    expect(popup.getAttribute('class')).toBe(cn(styles.drawerPopupClassName, 'mt-7'))
    const content = slot('drawer-content')!
    expect(content.parentElement).toBe(popup)
    expect(content.getAttribute('class')).toBe(styles.drawerContentClassName)
    expect(content.contains(slot('drawer-header'))).toBe(true)
    expect(slot('drawer-swipe-handle')).toBe(null)
    expect(popup.hasAttribute('data-snap-points')).toBe(false)
  })

  it.each([
    { swipeDirection: 'down' as const, axis: 'y' },
    { swipeDirection: 'up' as const, axis: 'y' },
    { swipeDirection: 'left' as const, axis: 'x' },
    { swipeDirection: 'right' as const, axis: 'x' },
  ])(
    'swipeDirection="$swipeDirection" gives Base UI data-swipe-direction and data-swipe-axis="$axis"',
    async ({ swipeDirection, axis }) => {
      await open({ swipeDirection })
      const popup = slot('drawer-popup')!
      expect(popup.getAttribute('data-swipe-direction')).toBe(swipeDirection)
      expect(popup.getAttribute('data-swipe-axis')).toBe(axis)
    },
  )

  it('defaults to swiping down', async () => {
    await open()
    expect(slot('drawer-popup')!.getAttribute('data-swipe-direction')).toBe('down')
    expect(slot('drawer-popup')!.getAttribute('data-swipe-axis')).toBe('y')
  })

  it('renders no overlay when not modal', async () => {
    await open({ modal: false })
    expect(slot('drawer-popup')).not.toBe(null)
    expect(slot('drawer-overlay')).toBe(null)
    expect(slot('drawer-viewport')!.getAttribute('data-modal')).toBe('false')
  })

  it('renders the swipe handle first in the popup with showSwipeHandle', async () => {
    await open({ showSwipeHandle: true })
    const handle = slot('drawer-swipe-handle')!
    expect(handle.parentElement).toBe(slot('drawer-popup'))
    expect(handle.nextElementSibling).toBe(slot('drawer-content'))
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.getAttribute('class')).toBe(styles.drawerSwipeHandleClassName)
  })

  it('marks the popup and overlay data-snap-points when given snap points', async () => {
    await open({ snapPoints: [0.5, 1] })
    expect(slot('drawer-popup')!.getAttribute('data-snap-points')).toBe('')
    expect(slot('drawer-overlay')!.getAttribute('data-snap-points')).toBe('')
  })

  itRendersParts([
    {
      name: 'DrawerHeader',
      Component: DrawerHeader,
      slot: 'drawer-header',
      tag: 'div',
      className: styles.drawerHeaderClassName,
    },
    {
      name: 'DrawerFooter',
      Component: DrawerFooter,
      slot: 'drawer-footer',
      tag: 'div',
      className: styles.drawerFooterClassName,
    },
    {
      name: 'DrawerSwipeHandle',
      Component: DrawerSwipeHandle,
      slot: 'drawer-swipe-handle',
      tag: 'div',
      className: styles.drawerSwipeHandleClassName,
    },
    {
      name: 'DrawerTitle',
      Component: DrawerTitle,
      wrap: { Component: InDrawer },
      slot: 'drawer-title',
      tag: 'h2',
      className: styles.drawerTitleClassName,
    },
    {
      name: 'DrawerDescription',
      Component: DrawerDescription,
      wrap: { Component: InDrawer },
      slot: 'drawer-description',
      tag: 'p',
      className: styles.drawerDescriptionClassName,
    },
  ])

  it('DrawerOverlay merges class after its classes', async () => {
    await mountGroup(InDrawer, { modal: false }, [
      { Component: DrawerOverlay, props: { class: 'mt-7' } },
    ])
    expect(slot('drawer-overlay')!.getAttribute('class')).toBe(
      cn(styles.drawerOverlayClassName, 'mt-7'),
    )
  })
})
