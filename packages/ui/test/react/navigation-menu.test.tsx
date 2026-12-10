import { afterEach, describe, expect, it } from 'vitest'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '../../react/navigation-menu.tsx'
import * as styles from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <NavigationMenu className="mt-7">
      <NavigationMenuList className="mt-7">
        <NavigationMenuItem value="start" className="mt-7">
          <NavigationMenuTrigger className="mt-7">
            Getting started
            <NavigationMenuIndicator className="mt-7" />
          </NavigationMenuTrigger>
          <NavigationMenuContent className="mt-7">
            <NavigationMenuLink href="#intro" className="mt-7">
              Introduction
            </NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuLink href="#docs" active className={navigationMenuTriggerStyle()}>
            Docs
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

// The content is portalled, so the links are found by their href, not their order.
function link(href: string) {
  return document.querySelector<HTMLElement>(`[data-slot="navigation-menu-link"][href="${href}"]`)!
}

async function open() {
  await render(<Example />)
  const trigger = slot('navigation-menu-trigger')!
  await interact(() => trigger.click())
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
  ])('renders <$tag data-slot="$slot"> with its classes, className last', async (row) => {
    await render(<Example />)
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(part.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })

  it('renders the trigger chevron hidden, after the text, and the indicator arrow', async () => {
    await render(<Example />)
    const trigger = slot('navigation-menu-trigger')!
    const chevron = trigger.querySelector(':scope > svg')!
    expect(chevron.getAttribute('class')).toBe(styles.navigationMenuTriggerIconClassName)
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    const arrow = slot('navigation-menu-indicator')!.firstElementChild!
    expect(arrow.getAttribute('class')).toBe(styles.navigationMenuIndicatorArrowClassName)
  })

  it('opens the content on a click, with data-open and data-popup-open on the trigger and its indicator', async () => {
    await render(<Example />)
    const trigger = slot('navigation-menu-trigger')!
    expect(slot('navigation-menu-content')).toBe(null)
    expect(slot('navigation-menu-indicator')!.hasAttribute('data-popup-open')).toBe(false)
    await interact(() => trigger.click())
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
