import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerSwipeHandle,
  DrawerTitle,
  DrawerTrigger,
} from '../../angular/drawer/drawer.ts'
import * as styles from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerSwipeHandle,
  DrawerTitle,
  DrawerTrigger,
]

function example(attributes = '') {
  return `
    <ng-container uiDrawer ${attributes}>
      <button uiDrawerTrigger>Open</button>
      <ng-template uiDrawerPortal>
        <div uiDrawerContent [class]="'mt-7'">
          <div uiDrawerHeader>
            <h2 uiDrawerTitle>Move goal</h2>
            <p uiDrawerDescription>Set your daily activity goal.</p>
          </div>
          <div uiDrawerFooter><button uiDrawerClose>Cancel</button></div>
        </div>
      </ng-template>
    </ng-container>
  `
}

/** Waits for a part in the portal, which mounts after a pass. */
function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function open(attributes = '') {
  await renderTemplate(parts, example(attributes))
  slot('drawer-trigger')!.click()
  return mounted('drawer-popup')
}

/** A part inside an open drawer's content. */
const inside = (child: string) => `
  <ng-container uiDrawer [defaultOpen]="true">
    <ng-template uiDrawerPortal><div uiDrawerContent>${child}</div></ng-template>
  </ng-container>`

describe('Drawer', () => {
  it('opens from the trigger and closes from DrawerClose', async () => {
    await renderTemplate(parts, example())
    expect(slot('drawer-popup')).toBe(null)
    slot('drawer-trigger')!.click()
    const popup = await mounted('drawer-popup')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(slot('drawer-trigger')!.getAttribute('aria-expanded')).toBe('true')

    slot('drawer-close')!.click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('drawer-popup')).toBe(null)
    })
    expect(slot('drawer-trigger')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders the overlay, viewport, popup and Base UI content with their classes, class on the popup', async () => {
    const popup = await open()
    expect(classes(slot('drawer-overlay')!)).toEqual(classesOf(styles.drawerOverlayClassName))
    const viewport = slot('drawer-viewport')!
    expect(classes(viewport)).toEqual(classesOf(styles.drawerViewportClassName))
    expect(viewport.getAttribute('data-modal')).toBe('true')
    expect(popup.parentElement).toBe(viewport)
    expect(classes(popup)).toEqual(classesOf(cn(styles.drawerPopupClassName, 'mt-7')))
    const content = slot('drawer-content')!
    expect(content.parentElement).toBe(popup)
    expect(classes(content)).toEqual(classesOf(styles.drawerContentClassName))
    expect(content.contains(slot('drawer-header'))).toBe(true)
    expect(slot('drawer-swipe-handle')).toBe(null)
    expect(popup.hasAttribute('data-snap-points')).toBe(false)
  })

  it.each([
    { swipeDirection: 'down', axis: 'y' },
    { swipeDirection: 'up', axis: 'y' },
    { swipeDirection: 'left', axis: 'x' },
    { swipeDirection: 'right', axis: 'x' },
  ])(
    'swipeDirection="$swipeDirection" gives Base UI data-swipe-direction and data-swipe-axis="$axis"',
    async ({ swipeDirection, axis }) => {
      const popup = await open(`swipeDirection="${swipeDirection}"`)
      expect(popup.getAttribute('data-swipe-direction')).toBe(swipeDirection)
      expect(popup.getAttribute('data-swipe-axis')).toBe(axis)
    },
  )

  it('defaults to swiping down', async () => {
    const popup = await open()
    expect(popup.getAttribute('data-swipe-direction')).toBe('down')
    expect(popup.getAttribute('data-swipe-axis')).toBe('y')
  })

  it('renders no overlay when not modal', async () => {
    await open(`[modal]="false"`)
    expect(slot('drawer-overlay')).toBe(null)
    expect(slot('drawer-viewport')!.getAttribute('data-modal')).toBe('false')
  })

  it('renders the swipe handle first in the popup with showSwipeHandle', async () => {
    const popup = await open('showSwipeHandle')
    const handle = slot('drawer-swipe-handle')!
    expect(handle.parentElement).toBe(popup)
    expect(handle.nextElementSibling).toBe(slot('drawer-content'))
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(classes(handle)).toEqual(classesOf(styles.drawerSwipeHandleClassName))
  })

  it('marks the popup and overlay data-snap-points when given snap points', async () => {
    const popup = await open(`[snapPoints]="[0.5, 1]"`)
    expect(popup.getAttribute('data-snap-points')).toBe('')
    expect(slot('drawer-overlay')!.getAttribute('data-snap-points')).toBe('')
  })

  itRendersParts([
    {
      name: 'DrawerHeader',
      imports: parts,
      template: `<div uiDrawerHeader class="mt-7"></div>`,
      slot: 'drawer-header',
      tag: 'div',
      className: styles.drawerHeaderClassName,
    },
    {
      name: 'DrawerFooter',
      imports: parts,
      template: `<div uiDrawerFooter class="mt-7"></div>`,
      slot: 'drawer-footer',
      tag: 'div',
      className: styles.drawerFooterClassName,
    },
    {
      name: 'DrawerSwipeHandle',
      imports: parts,
      template: `<div uiDrawerSwipeHandle class="mt-7"></div>`,
      slot: 'drawer-swipe-handle',
      tag: 'div',
      className: styles.drawerSwipeHandleClassName,
    },
  ])

  it.each([
    {
      name: 'DrawerTitle',
      child: `<h2 uiDrawerTitle [class]="'mt-7'">Title</h2>`,
      slot: 'drawer-title',
      tag: 'h2',
      className: styles.drawerTitleClassName,
    },
    {
      name: 'DrawerDescription',
      child: `<p uiDrawerDescription [class]="'mt-7'">Description</p>`,
      slot: 'drawer-description',
      tag: 'p',
      className: styles.drawerDescriptionClassName,
    },
  ])(
    '$name renders <$tag data-slot="$slot"> with its classes and class last',
    async ({ child, slot: name, tag, className }) => {
      await renderTemplate(parts, inside(child))
      const part = await mounted(name)
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(classes(part)).toEqual(classesOf(cn(className, 'mt-7')))
    },
  )

  it('DrawerOverlay merges class after its classes', async () => {
    await renderTemplate(
      parts,
      `<ng-container uiDrawer [defaultOpen]="true" [modal]="false">
        <ng-template uiDrawerPortal>
          <div uiDrawerContent><div uiDrawerOverlay [class]="'mt-7'"></div></div>
        </ng-template>
      </ng-container>`,
    )
    const overlay = await mounted('drawer-overlay')
    expect(classes(overlay)).toEqual(classesOf(cn(styles.drawerOverlayClassName, 'mt-7')))
  })
})
