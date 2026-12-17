import { defineComponent, h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import { inputClassName } from '../../styles/input.ts'
import { separatorClassName } from '../../styles/separator.ts'
import * as styles from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarGroupTrigger,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarNav,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarSubmenu,
  SidebarSubmenuTrigger,
  SidebarTrigger,
  useSidebar,
} from '../../vue/sidebar'
import { TooltipProvider } from '../../vue/tooltip'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
  // jsdom has no matchMedia; a test that stubs it removes it again.
  delete (window as { matchMedia?: unknown }).matchMedia
})

const inProvider = (child: VNode) => h(SidebarProvider, null, () => child)
const inGroup = (child: VNode) => h(SidebarProvider, null, () => h(SidebarGroup, null, () => child))
const inItem = (child: VNode) =>
  h(SidebarProvider, null, () => h(SidebarMenuItem, null, () => child))

/** Below the `md` breakpoint: `(max-width: 767px)` matches. */
function mobile() {
  const matchMedia = vi.fn((media: string) => ({
    matches: media === '(max-width: 767px)',
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }))
  Object.defineProperty(window, 'matchMedia', { value: matchMedia, configurable: true })
  return matchMedia
}

// Reads the context while rendering, as a part does.
const State = defineComponent({
  setup() {
    const sidebar = useSidebar()
    return () =>
      h(
        'output',
        { 'data-testid': 'state' },
        `${sidebar.state} ${sidebar.open} ${sidebar.openMobile} ${sidebar.isMobile}`,
      )
  },
})

function example(
  props: {
    variant?: 'sidebar' | 'floating' | 'inset'
    side?: 'left' | 'right'
    collapsible?: 'offcanvas' | 'icon'
    defaultOpen?: boolean
    open?: boolean
    shortcut?: string | null
    onOpenChange?: (open: boolean) => void
  } = {},
) {
  const { variant, ...provider } = props
  return h(TooltipProvider, null, () =>
    h(SidebarProvider, provider, () => [
      h(Sidebar, { variant }, () => [
        h(SidebarContent, null, () =>
          h(SidebarNav, { 'aria-label': 'Main' }, () =>
            h(SidebarMenu, null, () =>
              h(SidebarMenuItem, null, () =>
                h(SidebarMenuButton, { tooltip: 'Home', isActive: true }, () => 'Home'),
              ),
            ),
          ),
        ),
        h(SidebarRail),
      ]),
      h(SidebarInset, null, () => [h(SidebarTrigger), h(State)]),
    ]),
  )
}

function stateText() {
  return document.querySelector('[data-testid="state"]')!.textContent
}

async function settle() {
  await nextTick()
  await nextTick()
  if (!vi.isFakeTimers()) await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

async function interact(action: () => void) {
  action()
  await settle()
}

async function click(element: HTMLElement) {
  element.click()
  await settle()
}

async function press(key: string, init: KeyboardEventInit = {}) {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, ...init }),
  )
  await settle()
}

function hover(target: Element) {
  const init = { bubbles: true, clientX: 5, clientY: 5 }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

describe('Sidebar', () => {
  itRendersParts([
    {
      name: 'SidebarProvider',
      Component: SidebarProvider,
      slot: 'sidebar-wrapper',
      tag: 'div',
      className: styles.sidebarWrapperClassName,
    },
    {
      name: 'Sidebar (collapsible="none")',
      Component: Sidebar,
      props: { collapsible: 'none' },
      wrap: inProvider,
      slot: 'sidebar',
      tag: 'div',
      className: styles.sidebarClassName,
    },
    {
      name: 'Sidebar (container)',
      Component: Sidebar,
      wrap: inProvider,
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerSidebarClassName),
    },
    {
      name: 'Sidebar (variant="floating", container)',
      Component: Sidebar,
      props: { variant: 'floating' },
      wrap: inProvider,
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerFloatingClassName),
    },
    {
      name: 'SidebarTrigger',
      Component: SidebarTrigger,
      wrap: inProvider,
      slot: 'sidebar-trigger',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
    },
    {
      name: 'SidebarRail',
      Component: SidebarRail,
      wrap: inProvider,
      slot: 'sidebar-rail',
      tag: 'button',
      className: styles.sidebarRailClassName,
    },
    {
      name: 'SidebarInset',
      Component: SidebarInset,
      slot: 'sidebar-inset',
      tag: 'main',
      className: styles.sidebarInsetClassName,
    },
    {
      name: 'SidebarInput',
      Component: SidebarInput,
      slot: 'sidebar-input',
      tag: 'input',
      className: cn(inputClassName, styles.sidebarInputClassName),
    },
    {
      name: 'SidebarHeader',
      Component: SidebarHeader,
      wrap: inProvider,
      slot: 'sidebar-header',
      tag: 'div',
      className: styles.sidebarHeaderClassName,
    },
    {
      name: 'SidebarFooter',
      Component: SidebarFooter,
      wrap: inProvider,
      slot: 'sidebar-footer',
      tag: 'div',
      className: styles.sidebarFooterClassName,
    },
    {
      name: 'SidebarSeparator',
      Component: SidebarSeparator,
      slot: 'sidebar-separator',
      tag: 'div',
      className: cn(separatorClassName, styles.sidebarSeparatorClassName),
    },
    {
      name: 'SidebarContent',
      Component: SidebarContent,
      wrap: inProvider,
      slot: 'sidebar-content',
      tag: 'div',
      className: styles.sidebarContentClassName,
    },
    {
      name: 'SidebarNav',
      Component: SidebarNav,
      wrap: inProvider,
      slot: 'sidebar-nav',
      tag: 'nav',
      className: styles.sidebarNavClassName,
    },
    {
      name: 'SidebarGroup',
      Component: SidebarGroup,
      wrap: inProvider,
      slot: 'sidebar-group',
      tag: 'div',
      className: styles.sidebarGroupClassName,
    },
    {
      name: 'SidebarGroupLabel',
      Component: SidebarGroupLabel,
      wrap: inGroup,
      slot: 'sidebar-group-label',
      tag: 'div',
      className: styles.sidebarGroupLabelClassName,
    },
    {
      name: 'SidebarGroupAction',
      Component: SidebarGroupAction,
      wrap: inGroup,
      slot: 'sidebar-group-action',
      tag: 'button',
      className: styles.sidebarGroupActionClassName,
    },
    {
      name: 'SidebarGroupTrigger',
      Component: SidebarGroupTrigger,
      wrap: inGroup,
      slot: 'sidebar-group-trigger',
      tag: 'button',
      className: styles.sidebarGroupTriggerClassName,
    },
    {
      name: 'SidebarGroupContent',
      Component: SidebarGroupContent,
      wrap: inGroup,
      slot: 'sidebar-group-content',
      tag: 'div',
      className: styles.sidebarGroupContentClassName,
    },
    {
      name: 'SidebarMenu',
      Component: SidebarMenu,
      wrap: inProvider,
      slot: 'sidebar-menu',
      tag: 'ul',
      className: styles.sidebarMenuClassName,
    },
    {
      name: 'SidebarMenuItem',
      Component: SidebarMenuItem,
      wrap: inProvider,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuItemClassName,
    },
    {
      name: 'SidebarMenuButton',
      Component: SidebarMenuButton,
      wrap: inItem,
      slot: 'sidebar-menu-item-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: 'SidebarMenuButton (variant="outline", size="lg")',
      Component: SidebarMenuButton,
      props: { variant: 'outline', size: 'lg' },
      wrap: inItem,
      slot: 'sidebar-menu-item-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants({ variant: 'outline', size: 'lg' }),
    },
    {
      name: 'SidebarMenuAction',
      Component: SidebarMenuAction,
      wrap: inItem,
      slot: 'sidebar-menu-item-action',
      tag: 'button',
      className: styles.sidebarMenuActionClassName,
    },
    {
      name: 'SidebarMenuAction (showOnHover)',
      Component: SidebarMenuAction,
      props: { showOnHover: true },
      wrap: inItem,
      slot: 'sidebar-menu-item-action',
      tag: 'button',
      className: cn(styles.sidebarMenuActionClassName, styles.sidebarMenuActionHoverClassName),
    },
    {
      name: 'SidebarMenuBadge',
      Component: SidebarMenuBadge,
      wrap: inItem,
      slot: 'sidebar-menu-badge',
      tag: 'span',
      className: styles.sidebarMenuBadgeClassName,
    },
    {
      name: 'SidebarMenuSkeleton',
      Component: SidebarMenuSkeleton,
      slot: 'sidebar-menu-skeleton',
      tag: 'div',
      className: styles.sidebarMenuSkeletonClassName,
    },
    {
      name: 'SidebarMenuSub',
      Component: SidebarMenuSub,
      wrap: inProvider,
      slot: 'sidebar-menu-sub',
      tag: 'ul',
      className: styles.sidebarMenuSubClassName,
    },
    {
      name: 'SidebarMenuSubItem',
      Component: SidebarMenuSubItem,
      wrap: inProvider,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuSubItemClassName,
    },
    {
      name: 'SidebarMenuSubButton',
      Component: SidebarMenuSubButton,
      wrap: inItem,
      slot: 'sidebar-menu-item-button',
      tag: 'a',
      className: styles.sidebarMenuSubButtonClassName,
    },
    {
      name: 'SidebarSubmenu',
      Component: SidebarSubmenu,
      wrap: inItem,
      slot: 'sidebar-menu-item-submenu',
      tag: 'div',
      className: styles.sidebarSubmenuClassName,
    },
    {
      name: 'SidebarSubmenuTrigger',
      Component: SidebarSubmenuTrigger,
      wrap: inItem,
      slot: 'sidebar-menu-item-submenu-trigger',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
  ])

  it('gives the wrapper its width variables and the panel its gap, container and inner column', async () => {
    await render(() => example())
    const wrapper = slot('sidebar-wrapper')!
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe('256px')
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe('3rem')
    expect(wrapper.getAttribute('data-side')).toBe('start')
    const panel = slot('sidebar-panel')!
    expect(panel.getAttribute('class')).toBe(styles.sidebarPanelClassName)
    expect(panel.getAttribute('data-variant')).toBe('sidebar')
    expect(panel.getAttribute('data-side')).toBe('start')
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(slot('sidebar-gap')!.getAttribute('class')).toBe(
      cn(styles.sidebarGapClassName, styles.sidebarGapSidebarClassName),
    )
    expect(slot('sidebar-container')!.parentElement).toBe(panel)
    expect(slot('sidebar-inner')!.getAttribute('data-sidebar')).toBe('sidebar')
    expect(stateText()).toBe('expanded true false false')
  })

  it('uses the floating gap and container for the floating and inset variants', async () => {
    await render(() => example({ variant: 'inset' }))
    expect(slot('sidebar-panel')!.getAttribute('data-variant')).toBe('inset')
    expect(slot('sidebar-gap')!.getAttribute('class')).toBe(
      cn(styles.sidebarGapClassName, styles.sidebarGapFloatingClassName),
    )
  })

  it('collapses to the rail and expands from SidebarTrigger and SidebarRail with collapsible="icon"', async () => {
    await render(() => example({ collapsible: 'icon' }))
    const panel = slot('sidebar-panel')!
    const trigger = slot('sidebar-trigger')!
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-label')).toBe('Toggle Sidebar')

    await interact(() => trigger.click())
    expect(panel.getAttribute('data-collapsed')).toBe('rail')
    expect(panel.hasAttribute('inert')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(stateText()).toBe('collapsed false false false')

    await interact(() => slot('sidebar-rail')!.click())
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(stateText()).toBe('expanded true false false')
  })

  it('hides an offcanvas sidebar completely and takes it out of reach', async () => {
    await render(() => example({ defaultOpen: false }))
    const panel = slot('sidebar-panel')!
    expect(panel.getAttribute('data-collapsed')).toBe('hidden')
    expect(panel.hasAttribute('inert')).toBe(true)

    await interact(() => slot('sidebar-trigger')!.click())
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(panel.hasAttribute('inert')).toBe(false)
  })

  it('follows a controlled open and reports the change', async () => {
    const onOpenChange = vi.fn()
    await render(() => example({ open: true, onOpenChange: onOpenChange }))
    await interact(() => slot('sidebar-trigger')!.click())
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(slot('sidebar-panel')!.hasAttribute('data-collapsed')).toBe(false)
  })

  it('puts the sidebar on the end edge with side="right"', async () => {
    await render(() => example({ side: 'right' }))
    expect(slot('sidebar-wrapper')!.getAttribute('data-side')).toBe('end')
    expect(slot('sidebar-panel')!.getAttribute('data-side')).toBe('end')
  })

  it('toggles on the keyboard shortcut and not once shortcut is null', async () => {
    await render(() => example({ collapsible: 'icon' }))
    const panel = slot('sidebar-panel')!
    await interact(() => press('b', { ctrlKey: true }))
    expect(panel.getAttribute('data-collapsed')).toBe('rail')
    unmountAll()

    await render(() => example({ collapsible: 'icon', shortcut: null }))
    await interact(() => press('b', { ctrlKey: true }))
    expect(slot('sidebar-panel')!.hasAttribute('data-collapsed')).toBe(false)
  })

  it('keeps the rail out of the tab order with its label', async () => {
    await render(() => inProvider(h(SidebarRail)))
    const rail = slot('sidebar-rail')!
    expect(rail.tabIndex).toBe(-1)
    expect(rail.getAttribute('aria-label')).toBe('Toggle Sidebar')
  })

  it('is a modal drawer below the breakpoint that SidebarTrigger opens and Escape closes', async () => {
    mobile()
    await render(() => example())
    expect(stateText()).toBe('expanded false false true')
    const panel = slot('sidebar-panel')!
    expect(panel.hasAttribute('data-drawer')).toBe(true)
    expect(panel.hidden).toBe(true)

    await interact(() => slot('sidebar-trigger')!.click())
    expect(panel.hidden).toBe(false)
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(panel.getAttribute('data-side')).toBe('start')
    expect(panel.querySelector('[data-slot="sidebar-menu-item-button"]')!.textContent).toBe('Home')
    expect(slot('sidebar-trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(stateText()).toBe('expanded false true true')

    await interact(() => press('Escape'))
    expect(panel.hidden).toBe(true)
    expect(stateText()).toBe('expanded false false true')
  })

  it('shows the menu button tooltip only while the sidebar is the rail', async () => {
    vi.useFakeTimers()
    await render(() => example({ collapsible: 'icon' }))
    const button = slot('sidebar-menu-item-button')!
    hover(button)
    await vi.advanceTimersByTimeAsync(50)
    await settle()
    const expanded = slot('tooltip-content')!
    expect(expanded.textContent).toBe('Home')
    expect(expanded.hidden).toBe(true)

    await click(slot('sidebar-trigger')!)
    hover(button)
    await vi.advanceTimersByTimeAsync(50)
    await settle()
    const collapsed = slot('tooltip-content')!
    expect(collapsed.textContent).toBe('Home')
    expect(collapsed.hidden).toBe(false)
    expect(collapsed.getAttribute('data-side')).toBe('right')
  })

  it("marks the current page on a menu button and names it base-vega's", async () => {
    await render(() => example())
    const button = slot('sidebar-menu-item-button')!
    expect(button.getAttribute('data-sidebar')).toBe('menu-button')
    expect(button.getAttribute('data-size')).toBe('default')
    expect(button.getAttribute('aria-current')).toBe('page')
    expect(button.hasAttribute('data-active')).toBe(true)
  })

  it('throws from useSidebar outside a SidebarProvider', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => mount(() => h(State))).toThrow(/within a SidebarProvider/)
    warn.mockRestore()
  })
})
