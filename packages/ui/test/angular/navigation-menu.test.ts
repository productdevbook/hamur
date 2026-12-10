import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '../../angular/navigation-menu/navigation-menu.ts'
import * as styles from '../../styles/navigation-menu.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
]

const EXTRA = `[class]="'mt-7'"`

function example(root = '') {
  return `
    <nav uiNavigationMenu ${root} ${EXTRA}>
      <ul uiNavigationMenuList ${EXTRA}>
        <li uiNavigationMenuItem value="start" ${EXTRA}>
          <button uiNavigationMenuTrigger ${EXTRA}>
            Getting started
            <span uiNavigationMenuIndicator ${EXTRA}></span>
          </button>
          <div uiNavigationMenuContent ${EXTRA}>
            <a uiNavigationMenuLink href="#intro" ${EXTRA}>Introduction</a>
          </div>
        </li>
        <li uiNavigationMenuItem>
          <a uiNavigationMenuLink href="#docs" active [class]="'${navigationMenuTriggerStyle()}'">Docs</a>
        </li>
      </ul>
    </nav>
  `
}

// The content is portalled, so the links are found by their href, not their order.
function link(href: string) {
  return document.querySelector<HTMLElement>(`[data-slot="navigation-menu-link"][href="${href}"]`)!
}

function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function renderExample(root = '') {
  return renderTemplate(parts, example(root))
}

async function open(root = '') {
  await renderExample(root)
  const trigger = slot('navigation-menu-trigger')!
  trigger.click()
  await mounted('navigation-menu-content')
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
    await renderExample()
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(classes(part)).toEqual(classesOf(cn(row.className, 'mt-7')))
  })

  it('renders the trigger chevron hidden, after the text, and the indicator arrow', async () => {
    await renderExample()
    const trigger = slot('navigation-menu-trigger')!
    const chevron = trigger.querySelector(':scope > svg')!
    expect(classes(chevron)).toEqual(classesOf(styles.navigationMenuTriggerIconClassName))
    expect(chevron.getAttribute('aria-hidden')).toBe('true')
    expect(chevron.previousSibling!.textContent).toBe(' ')
    const arrow = slot('navigation-menu-indicator')!.firstElementChild!
    expect(classes(arrow)).toEqual(classesOf(styles.navigationMenuIndicatorArrowClassName))
  })

  it('opens the content on a click, with data-open and data-popup-open on the trigger and its indicator', async () => {
    await renderExample()
    const trigger = slot('navigation-menu-trigger')!
    expect(slot('navigation-menu-content')).toBe(null)
    expect(slot('navigation-menu-indicator')!.hasAttribute('data-popup-open')).toBe(false)
    trigger.click()
    const content = await mounted('navigation-menu-content')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(classes(content)).toEqual(classesOf(cn(styles.navigationMenuContentClassName, 'mt-7')))
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(slot('navigation-menu-indicator')!.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the content in the viewport of the popup in the positioner, which carries data-side', async () => {
    await open()
    const viewport = await vi.waitFor(async () => {
      await flush()
      const parent = slot('navigation-menu-content')!.parentElement!
      expect(classes(parent)).toEqual(classesOf(styles.navigationMenuViewportClassName))
      return parent
    })
    const popup = viewport.parentElement!
    expect(classes(popup)).toEqual(classesOf(styles.navigationMenuPopupClassName))
    expect(popup.hasAttribute('data-open')).toBe(true)
    const positioner = popup.parentElement!
    expect(classes(positioner)).toEqual(classesOf(styles.navigationMenuPositionerClassName))
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('start')
    // React's sideOffset of 8, the positioner's default (`provideDefaultInputs`).
    await vi.waitFor(async () => {
      await flush()
      expect(sideOffsetOf(positioner)).toBe(8)
    })
  })

  it('passes align to the positioner it renders', async () => {
    await open(`align="end"`)
    await vi.waitFor(async () => {
      await flush()
      expect(
        document
          .querySelector('[data-slot="navigation-menu-positioner"]')!
          .getAttribute('data-align'),
      ).toBe('end')
    })
  })

  it('renders the links with their classes, and data-active on the active one', async () => {
    await open()
    const intro = link('#intro')
    const docs = link('#docs')
    expect(intro.tagName).toBe('A')
    expect(classes(intro)).toEqual(classesOf(cn(styles.navigationMenuLinkClassName, 'mt-7')))
    expect(intro.hasAttribute('data-active')).toBe(false)
    expect(docs.hasAttribute('data-active')).toBe(true)
    expect(classes(docs)).toEqual(
      classesOf(cn(styles.navigationMenuLinkClassName, navigationMenuTriggerStyle())),
    )
  })
})
