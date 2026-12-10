import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '../../vue/navigation-menu'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

function example() {
  return h(NavigationMenu, { class: 'mt-7' }, () =>
    h(NavigationMenuList, { class: 'mt-7' }, () => [
      h(NavigationMenuItem, { value: 'start', class: 'mt-7' }, () => [
        h(NavigationMenuTrigger, { class: 'mt-7' }, () => [
          'Getting started',
          h(NavigationMenuIndicator, { class: 'mt-7' }),
        ]),
        h(NavigationMenuContent, { class: 'mt-7' }, () =>
          h(NavigationMenuLink, { href: '#intro', class: 'mt-7' }, () => 'Introduction'),
        ),
      ]),
      h(NavigationMenuItem, null, () =>
        h(
          NavigationMenuLink,
          { href: '#docs', active: true, class: navigationMenuTriggerStyle() },
          () => 'Docs',
        ),
      ),
    ]),
  )
}

// The content is portalled, so the links are found by their href, not their order.
function link(href: string) {
  return document.querySelector<HTMLElement>(`[data-slot="navigation-menu-link"][href="${href}"]`)!
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

async function open() {
  await render(example)
  const trigger = slot('navigation-menu-trigger')!
  trigger.click()
  await vi.waitFor(() => expect(slot('navigation-menu-content')).not.toBe(null))
  await settle()
  return trigger
}

describe('NavigationMenu', () => {
  it.each([
    { slot: 'navigation-menu', tag: 'nav', className: styles.navigationMenuClassName },
    { slot: 'navigation-menu-list', tag: 'ul', className: styles.navigationMenuListClassName },
    { slot: 'navigation-menu-item', tag: 'li', className: styles.navigationMenuItemClassName },
    {
      slot: 'navigation-menu-trigger',
      tag: 'button',
      className: cn(navigationMenuTriggerStyle(), styles.navigationMenuTriggerClassName),
    },
    {
      slot: 'navigation-menu-indicator',
      tag: 'span',
      className: styles.navigationMenuIndicatorClassName,
    },
  ])('renders <$tag data-slot="$slot"> with its classes, class last', async (row) => {
    await render(example)
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(part.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })

  it('renders the trigger chevron hidden, after the text and a space, and the indicator arrow', async () => {
    await render(example)
    const trigger = slot('navigation-menu-trigger')!
    const chevron = trigger.querySelector(':scope > svg')!
    expect(chevron.getAttribute('class')).toBe(styles.navigationMenuTriggerIconClassName)
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    expect(trigger.textContent).toBe('Getting started ')
    const arrow = slot('navigation-menu-indicator')!.firstElementChild!
    expect(arrow.getAttribute('class')).toBe(styles.navigationMenuIndicatorArrowClassName)
  })

  it('opens the content on a click, with data-open and data-popup-open on the trigger and its indicator', async () => {
    await render(example)
    const trigger = slot('navigation-menu-trigger')!
    expect(slot('navigation-menu-content')).toBe(null)
    expect(slot('navigation-menu-indicator')!.hasAttribute('data-popup-open')).toBe(false)
    trigger.click()
    await vi.waitFor(() => expect(slot('navigation-menu-content')).not.toBe(null))
    await settle()
    const content = slot('navigation-menu-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('class')).toBe(cn(styles.navigationMenuContentClassName, 'mt-7'))
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(slot('navigation-menu-indicator')!.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the content in the viewport of the popup in the positioner, which carries data-side', async () => {
    await open()
    const viewport = slot('navigation-menu-content')!.parentElement!
    expect(viewport.getAttribute('class')).toBe(styles.navigationMenuViewportClassName)
    const popup = viewport.parentElement!
    expect(popup.getAttribute('class')).toBe(styles.navigationMenuPopupClassName)
    expect(popup.hasAttribute('data-open')).toBe(true)
    const positioner = popup.parentElement!
    expect(positioner.getAttribute('class')).toBe(styles.navigationMenuPositionerClassName)
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('start')
  })

  it('renders the links with their classes, and data-active on the active one', async () => {
    await open()
    const intro = link('#intro')
    const docs = link('#docs')
    expect(intro.tagName).toBe('A')
    expect(intro.getAttribute('class')).toBe(cn(styles.navigationMenuLinkClassName, 'mt-7'))
    expect(intro.hasAttribute('data-active')).toBe(false)
    expect(docs.hasAttribute('data-active')).toBe(true)
    expect(docs.getAttribute('class')).toBe(
      cn(styles.navigationMenuLinkClassName, navigationMenuTriggerStyle()),
    )
  })
})
