import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
} from '../../angular/sidebar/sidebar.ts'
import { TooltipProvider } from '../../angular/tooltip/tooltip.ts'
import { buttonVariants } from '../../styles/button.ts'
import { inputClassName } from '../../styles/input.ts'
import { separatorClassName } from '../../styles/separator.ts'
import * as styles from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { host, itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(() => {
  unmountAll()
  // jsdom has no matchMedia; a test that stubs it removes it again.
  delete (window as { matchMedia?: unknown }).matchMedia
})

const inProvider = (child: string) => `<div uiSidebarProvider>${child}</div>`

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

/** React's `State`: what `useSidebar()` returns, as text. */
const State = Component({
  selector: 'ui-sidebar-state',
  template: `<output data-testid="state">{{ sidebar.state() }} {{ sidebar.open() }} {{ sidebar.openMobile() }} {{ sidebar.isMobile() }}</output>`,
})(
  class {
    readonly sidebar = useSidebar()
  },
) as Type<unknown>

const parts: Type<unknown>[] = [
  TooltipProvider,
  SidebarProvider,
  ...Sidebar,
  SidebarContent,
  SidebarNav,
  SidebarMenu,
  SidebarMenuItem,
  ...SidebarMenuButton,
  SidebarRail,
  SidebarInset,
  SidebarTrigger,
  State,
]

/** React's `Example`: `provider` is written on the provider, `panel` on the sidebar. */
function example(options: { provider?: string; panel?: string } = {}) {
  return `
    <ng-container uiTooltipProvider>
      <div uiSidebarProvider ${options.provider ?? ''}>
        <div uiSidebar ${options.panel ?? ''}>
          <div uiSidebarContent>
            <nav uiSidebarNav aria-label="Main">
              <ul uiSidebarMenu>
                <li uiSidebarMenuItem>
                  <button uiSidebarMenuButton tooltip="Home" isActive>Home</button>
                </li>
              </ul>
            </nav>
          </div>
          <button uiSidebarRail></button>
        </div>
        <main uiSidebarInset>
          <button uiSidebarTrigger></button>
          <ui-sidebar-state />
        </main>
      </div>
    </ng-container>
  `
}

function stateText() {
  return document.querySelector('[data-testid="state"]')!.textContent!.replace(/\s+/g, ' ').trim()
}

function hover(target: Element) {
  const init = { bubbles: true, clientX: 5, clientY: 5 }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

async function click(element: HTMLElement) {
  element.click()
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

async function press(key: string, init: KeyboardEventInit = {}) {
  ;(document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, ...init }),
  )
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

/** The tooltip popup once it is in the document. */
function tooltipContent() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('tooltip-content')
    expect(element).not.toBe(null)
    return element!
  })
}

describe('Sidebar', () => {
  itRendersParts([
    {
      name: 'SidebarProvider',
      imports: [SidebarProvider],
      template: `<div uiSidebarProvider class="mt-7"></div>`,
      slot: 'sidebar-wrapper',
      tag: 'div',
      className: styles.sidebarWrapperClassName,
    },
    {
      name: "Sidebar (collapsible='none')",
      imports: [SidebarProvider, ...Sidebar],
      template: `<div uiSidebarProvider><div uiSidebar collapsible="none" class="mt-7"></div></div>`,
      slot: 'sidebar',
      tag: 'div',
      className: styles.sidebarClassName,
    },
    {
      name: 'Sidebar (container)',
      imports: [SidebarProvider, ...Sidebar],
      template: `<div uiSidebarProvider><div uiSidebar class="mt-7"></div></div>`,
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerSidebarClassName),
    },
    {
      name: "Sidebar (variant='floating', container)",
      imports: [SidebarProvider, ...Sidebar],
      template: `<div uiSidebarProvider><div uiSidebar variant="floating" class="mt-7"></div></div>`,
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerFloatingClassName),
    },
    {
      name: 'SidebarTrigger',
      imports: [SidebarProvider, SidebarTrigger],
      template: `<div uiSidebarProvider><button uiSidebarTrigger class="mt-7"></button></div>`,
      slot: 'sidebar-trigger',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
    },
    {
      name: 'SidebarRail',
      imports: [SidebarProvider, SidebarRail],
      template: `<div uiSidebarProvider><button uiSidebarRail class="mt-7"></button></div>`,
      slot: 'sidebar-rail',
      tag: 'button',
      className: styles.sidebarRailClassName,
    },
    {
      name: 'SidebarInset',
      imports: [SidebarInset],
      template: `<main uiSidebarInset class="mt-7"></main>`,
      slot: 'sidebar-inset',
      tag: 'main',
      className: styles.sidebarInsetClassName,
    },
    {
      name: 'SidebarInput',
      imports: [SidebarInput],
      template: `<input uiSidebarInput class="mt-7" />`,
      slot: 'sidebar-input',
      tag: 'input',
      className: cn(inputClassName, styles.sidebarInputClassName),
    },
    {
      name: 'SidebarHeader',
      imports: [SidebarProvider, SidebarHeader],
      template: `<div uiSidebarProvider><div uiSidebarHeader class="mt-7"></div></div>`,
      slot: 'sidebar-header',
      tag: 'div',
      className: styles.sidebarHeaderClassName,
    },
    {
      name: 'SidebarFooter',
      imports: [SidebarProvider, SidebarFooter],
      template: `<div uiSidebarProvider><div uiSidebarFooter class="mt-7"></div></div>`,
      slot: 'sidebar-footer',
      tag: 'div',
      className: styles.sidebarFooterClassName,
    },
    {
      name: 'SidebarSeparator',
      imports: [SidebarSeparator],
      template: `<div uiSidebarSeparator class="mt-7"></div>`,
      slot: 'sidebar-separator',
      tag: 'div',
      className: cn(separatorClassName, styles.sidebarSeparatorClassName),
    },
    {
      name: 'SidebarContent',
      imports: [SidebarProvider, SidebarContent],
      template: `<div uiSidebarProvider><div uiSidebarContent class="mt-7"></div></div>`,
      slot: 'sidebar-content',
      tag: 'div',
      className: styles.sidebarContentClassName,
    },
    {
      name: 'SidebarNav',
      imports: [SidebarProvider, SidebarNav],
      template: `<div uiSidebarProvider><nav uiSidebarNav class="mt-7"></nav></div>`,
      slot: 'sidebar-nav',
      tag: 'nav',
      className: styles.sidebarNavClassName,
    },
    {
      name: 'SidebarGroup',
      imports: [SidebarProvider, SidebarGroup],
      template: `<div uiSidebarProvider><div uiSidebarGroup class="mt-7"></div></div>`,
      slot: 'sidebar-group',
      tag: 'div',
      className: styles.sidebarGroupClassName,
    },
    {
      name: 'SidebarGroupLabel',
      imports: [SidebarProvider, SidebarGroup, SidebarGroupLabel],
      template: `<div uiSidebarProvider><div uiSidebarGroup><div uiSidebarGroupLabel class="mt-7"></div></div></div>`,
      slot: 'sidebar-group-label',
      tag: 'div',
      className: styles.sidebarGroupLabelClassName,
    },
    {
      name: 'SidebarGroupAction',
      imports: [SidebarProvider, SidebarGroup, SidebarGroupAction],
      template: `<div uiSidebarProvider><div uiSidebarGroup><button uiSidebarGroupAction class="mt-7"></button></div></div>`,
      slot: 'sidebar-group-action',
      tag: 'button',
      className: styles.sidebarGroupActionClassName,
    },
    {
      name: 'SidebarGroupTrigger',
      imports: [SidebarProvider, SidebarGroup, SidebarGroupTrigger],
      template: `<div uiSidebarProvider><div uiSidebarGroup><button uiSidebarGroupTrigger class="mt-7"></button></div></div>`,
      slot: 'sidebar-group-trigger',
      tag: 'button',
      className: styles.sidebarGroupTriggerClassName,
    },
    {
      name: 'SidebarGroupContent',
      imports: [SidebarProvider, SidebarGroup, SidebarGroupContent],
      template: `<div uiSidebarProvider><div uiSidebarGroup><div uiSidebarGroupContent class="mt-7"></div></div></div>`,
      slot: 'sidebar-group-content',
      tag: 'div',
      className: styles.sidebarGroupContentClassName,
    },
    {
      name: 'SidebarMenu',
      imports: [SidebarProvider, SidebarMenu],
      template: `<div uiSidebarProvider><ul uiSidebarMenu class="mt-7"></ul></div>`,
      slot: 'sidebar-menu',
      tag: 'ul',
      className: styles.sidebarMenuClassName,
    },
    {
      name: 'SidebarMenuItem',
      imports: [SidebarProvider, SidebarMenuItem],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem class="mt-7"></li></div>`,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuItemClassName,
    },
    {
      name: 'SidebarMenuButton',
      imports: [SidebarProvider, SidebarMenuItem, ...SidebarMenuButton],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarMenuButton class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: "SidebarMenuButton (variant='outline', size='lg')",
      imports: [SidebarProvider, SidebarMenuItem, ...SidebarMenuButton],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarMenuButton variant="outline" size="lg" class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants({ variant: 'outline', size: 'lg' }),
    },
    {
      name: 'SidebarMenuButton (tooltip)',
      imports: [SidebarProvider, SidebarMenuItem, ...SidebarMenuButton],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarMenuButton tooltip="Home" class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: 'SidebarMenuAction',
      imports: [SidebarProvider, SidebarMenuItem, SidebarMenuAction],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarMenuAction class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-action',
      tag: 'button',
      className: styles.sidebarMenuActionClassName,
    },
    {
      name: 'SidebarMenuAction (showOnHover)',
      imports: [SidebarProvider, SidebarMenuItem, SidebarMenuAction],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarMenuAction showOnHover class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-action',
      tag: 'button',
      className: cn(styles.sidebarMenuActionClassName, styles.sidebarMenuActionHoverClassName),
    },
    {
      name: 'SidebarMenuBadge',
      imports: [SidebarProvider, SidebarMenuItem, SidebarMenuBadge],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><span uiSidebarMenuBadge class="mt-7"></span></li></div>`,
      slot: 'sidebar-menu-badge',
      tag: 'span',
      className: styles.sidebarMenuBadgeClassName,
    },
    {
      name: 'SidebarMenuSkeleton',
      imports: [SidebarMenuSkeleton],
      template: `<div uiSidebarMenuSkeleton class="mt-7"></div>`,
      slot: 'sidebar-menu-skeleton',
      tag: 'div',
      className: styles.sidebarMenuSkeletonClassName,
    },
    {
      name: 'SidebarMenuSub',
      imports: [SidebarProvider, SidebarMenuSub],
      template: `<div uiSidebarProvider><ul uiSidebarMenuSub class="mt-7"></ul></div>`,
      slot: 'sidebar-menu-sub',
      tag: 'ul',
      className: styles.sidebarMenuSubClassName,
    },
    {
      name: 'SidebarMenuSubItem',
      imports: [SidebarProvider, SidebarMenuSubItem],
      template: `<div uiSidebarProvider><li uiSidebarMenuSubItem class="mt-7"></li></div>`,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuSubItemClassName,
    },
    {
      name: 'SidebarMenuSubButton',
      imports: [SidebarProvider, SidebarMenuItem, SidebarMenuSubButton],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><a uiSidebarMenuSubButton class="mt-7"></a></li></div>`,
      slot: 'sidebar-menu-item-button',
      tag: 'a',
      className: styles.sidebarMenuSubButtonClassName,
    },
    {
      name: 'SidebarSubmenu',
      imports: [SidebarProvider, SidebarMenuItem, SidebarSubmenu],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><div uiSidebarSubmenu class="mt-7"></div></li></div>`,
      slot: 'sidebar-menu-item-submenu',
      tag: 'div',
      className: styles.sidebarSubmenuClassName,
    },
    {
      name: 'SidebarSubmenuTrigger',
      imports: [SidebarProvider, SidebarMenuItem, SidebarSubmenuTrigger],
      template: `<div uiSidebarProvider><li uiSidebarMenuItem><button uiSidebarSubmenuTrigger class="mt-7"></button></li></div>`,
      slot: 'sidebar-menu-item-submenu-trigger',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
  ])

  it('gives the wrapper its width variables and the panel its gap, container and inner column', async () => {
    await renderTemplate(parts, example())
    const wrapper = slot('sidebar-wrapper')!
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe('256px')
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe('3rem')
    expect(wrapper.getAttribute('data-side')).toBe('start')
    const panel = slot('sidebar-panel')!
    expect(panel.getAttribute('data-variant')).toBe('sidebar')
    expect(panel.getAttribute('data-side')).toBe('start')
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(slot('sidebar-container')!.parentElement).toBe(panel)
    expect(slot('sidebar-inner')!.getAttribute('data-sidebar')).toBe('sidebar')
    expect(stateText()).toBe('expanded true false false')
  })

  it('puts class on the container only, not on the panel', async () => {
    await renderTemplate(
      [SidebarProvider, ...Sidebar],
      inProvider('<div uiSidebar class="absolute h-full"></div>'),
    )
    const panel = slot('sidebar-panel')!
    expect(panel.classList).not.toContain('absolute')
    expect(slot('sidebar-container')!.classList).toContain('absolute')
    expect(slot('sidebar-container')!.classList).toContain('h-full')
  })

  it('uses the floating gap for the inset variant', async () => {
    await renderTemplate(parts, example({ panel: 'variant="inset"' }))
    expect(slot('sidebar-panel')!.getAttribute('data-variant')).toBe('inset')
    expect(slot('sidebar-gap')!.classList).toContain(
      styles.sidebarGapFloatingClassName.split(' ')[0],
    )
  })

  it('collapses to the rail and expands from SidebarTrigger and SidebarRail', async () => {
    await renderTemplate(parts, example())
    const panel = slot('sidebar-panel')!
    const trigger = slot('sidebar-trigger')!
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    await click(trigger)
    expect(panel.getAttribute('data-collapsed')).toBe('rail')
    expect(panel.hasAttribute('inert')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(stateText()).toBe('collapsed false false false')

    await click(slot('sidebar-rail')!)
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(stateText()).toBe('expanded true false false')
  })

  it('hides an offcanvas sidebar completely and takes it out of reach', async () => {
    await renderTemplate(parts, example({ provider: 'collapsedTo="hidden" [defaultOpen]="false"' }))
    const panel = slot('sidebar-panel')!
    expect(panel.getAttribute('data-collapsed')).toBe('hidden')
    expect(panel.hasAttribute('inert')).toBe(true)

    await click(slot('sidebar-trigger')!)
    expect(panel.hasAttribute('data-collapsed')).toBe(false)
    expect(panel.hasAttribute('inert')).toBe(false)
  })

  it('follows a controlled open and reports the change', async () => {
    const onOpenChange = vi.fn()
    const Host = host(
      parts,
      example({ provider: '[open]="true" (openChange)="onOpenChange($event)"' }),
    )
    Object.assign(Host.prototype, { onOpenChange })
    await render(Host)
    await click(slot('sidebar-trigger')!)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0].open).toBe(false)
    expect(slot('sidebar-panel')!.hasAttribute('data-collapsed')).toBe(false)
  })

  it('puts the sidebar on the end edge with side="end"', async () => {
    await renderTemplate(parts, example({ provider: 'side="end"' }))
    expect(slot('sidebar-wrapper')!.getAttribute('data-side')).toBe('end')
    expect(slot('sidebar-panel')!.getAttribute('data-side')).toBe('end')
  })

  it('toggles on the keyboard shortcut and not once shortcut is null', async () => {
    await renderTemplate(parts, example())
    await press('b', { ctrlKey: true })
    expect(slot('sidebar-panel')!.getAttribute('data-collapsed')).toBe('rail')
    unmountAll()

    await renderTemplate(parts, example({ provider: '[shortcut]="null"' }))
    await press('b', { ctrlKey: true })
    expect(slot('sidebar-panel')!.hasAttribute('data-collapsed')).toBe(false)
  })

  it('keeps the rail out of the tab order with its label', async () => {
    await renderTemplate(
      [SidebarProvider, SidebarRail],
      inProvider('<button uiSidebarRail></button>'),
    )
    const rail = slot('sidebar-rail')!
    expect(rail.tabIndex).toBe(-1)
    expect(rail.getAttribute('aria-label')).toBe('Toggle Sidebar')
  })

  it('is a modal drawer below the breakpoint that SidebarTrigger opens and Escape closes', async () => {
    mobile()
    await renderTemplate(parts, example())
    expect(stateText()).toBe('expanded false false true')
    const panel = slot('sidebar-panel')!
    expect(panel.hasAttribute('data-drawer')).toBe(true)
    expect(panel.hidden).toBe(true)

    await click(slot('sidebar-trigger')!)
    expect(panel.hidden).toBe(false)
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(panel.getAttribute('data-side')).toBe('start')
    expect(panel.querySelector('[data-slot="sidebar-menu-item-button"]')!.textContent!.trim()).toBe(
      'Home',
    )
    expect(slot('sidebar-trigger')!.getAttribute('aria-expanded')).toBe('true')
    expect(stateText()).toBe('expanded false true true')

    await press('Escape')
    expect(panel.hidden).toBe(true)
    expect(stateText()).toBe('expanded false false true')
  })

  it('shows the menu button tooltip only while the sidebar is the rail', async () => {
    await renderTemplate(parts, example())
    const button = slot('sidebar-menu-item-button')!
    hover(button)
    const expanded = await tooltipContent()
    expect(expanded.textContent!.trim()).toBe('Home')
    expect(expanded.closest('[hidden]')).not.toBe(null)

    await click(slot('sidebar-trigger')!)
    hover(button)
    const collapsed = await tooltipContent()
    expect(collapsed.textContent!.trim()).toBe('Home')
    expect(collapsed.closest('[hidden]')).toBe(null)
    expect(collapsed.getAttribute('data-side')).toBe('right')
  })

  it('renders no tooltip for a menu button without one', async () => {
    await renderTemplate(
      parts,
      inProvider('<li uiSidebarMenuItem><button uiSidebarMenuButton>Home</button></li>'),
    )
    const button = slot('sidebar-menu-item-button')!
    hover(button)
    await new Promise((resolve) => setTimeout(resolve, 50))
    await flush()
    expect(slot('tooltip-content')).toBe(null)
  })

  it("marks the current page on a menu button and names it base-vega's", async () => {
    await renderTemplate(parts, example())
    const button = slot('sidebar-menu-item-button')!
    expect(button.getAttribute('data-sidebar')).toBe('menu-button')
    expect(button.getAttribute('data-size')).toBe('default')
    expect(button.getAttribute('aria-current')).toBe('page')
    expect(button.hasAttribute('data-active')).toBe(true)
  })

  it('throws from useSidebar outside a SidebarProvider', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(renderTemplate([State], '<ui-sidebar-state />')).rejects.toThrow(
      /within a SidebarProvider/,
    )
    error.mockRestore()
  })
})
