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
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '../../angular/sidebar/sidebar.ts'
import { TooltipProvider } from '../../angular/tooltip/tooltip.ts'
import { buttonVariants } from '../../styles/button.ts'
import { inputClassName } from '../../styles/input.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { sheetContentClassName } from '../../styles/sheet.ts'
import * as styles from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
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
  template: `<output data-testid="state">{{ sidebar.state() }} {{ sidebar.open() }} {{ sidebar.isMobile() }}</output>`,
})(
  class {
    readonly sidebar = useSidebar()
  },
) as Type<unknown>

const parts: Type<unknown>[] = [
  TooltipProvider,
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  ...SidebarMenuButton,
  SidebarRail,
  SidebarInset,
  SidebarTrigger,
  State,
]

/** React's `Example`: `provider` is written on the provider, `collapsible` on the sidebar. */
function example(options: { provider?: string; collapsible?: string } = {}) {
  return `
    <ng-container uiTooltipProvider>
      <div uiSidebarProvider ${options.provider ?? ''}>
        <div uiSidebar ${options.collapsible ? `collapsible="${options.collapsible}"` : ''}>
          <div uiSidebarContent>
            <ul uiSidebarMenu>
              <li uiSidebarMenuItem>
                <button uiSidebarMenuButton tooltip="Home">Home</button>
              </li>
            </ul>
          </div>
          <div uiSidebarRail></div>
        </div>
        <main uiSidebarInset>
          <div uiSidebarTrigger></div>
          <ui-sidebar-state />
        </main>
      </div>
    </ng-container>
  `
}

function stateText() {
  return document.querySelector('[data-testid="state"]')!.textContent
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
      name: 'Sidebar (collapsible="none")',
      imports: [SidebarProvider, Sidebar],
      template: inProvider(`<div uiSidebar collapsible="none" class="mt-7"></div>`),
      slot: 'sidebar',
      tag: 'div',
      className: styles.sidebarClassName,
    },
    {
      name: 'Sidebar (container)',
      imports: [SidebarProvider, Sidebar],
      template: inProvider(`<div uiSidebar class="mt-7"></div>`),
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerSidebarClassName),
    },
    {
      name: 'Sidebar (variant="floating", container)',
      imports: [SidebarProvider, Sidebar],
      template: inProvider(`<div uiSidebar variant="floating" class="mt-7"></div>`),
      slot: 'sidebar-container',
      tag: 'div',
      className: cn(styles.sidebarContainerClassName, styles.sidebarContainerFloatingClassName),
    },
    {
      name: 'SidebarTrigger',
      imports: [SidebarProvider, SidebarTrigger],
      template: inProvider(`<div uiSidebarTrigger class="mt-7"></div>`),
      slot: 'sidebar-trigger',
      tag: 'button',
      className: buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
    },
    {
      name: 'SidebarRail',
      imports: [SidebarProvider, SidebarRail],
      template: inProvider(`<div uiSidebarRail class="mt-7"></div>`),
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
      imports: [SidebarHeader],
      template: `<div uiSidebarHeader class="mt-7"></div>`,
      slot: 'sidebar-header',
      tag: 'div',
      className: styles.sidebarHeaderClassName,
    },
    {
      name: 'SidebarFooter',
      imports: [SidebarFooter],
      template: `<div uiSidebarFooter class="mt-7"></div>`,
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
      imports: [SidebarContent],
      template: `<div uiSidebarContent class="mt-7"></div>`,
      slot: 'sidebar-content',
      tag: 'div',
      className: styles.sidebarContentClassName,
    },
    {
      name: 'SidebarGroup',
      imports: [SidebarGroup],
      template: `<div uiSidebarGroup class="mt-7"></div>`,
      slot: 'sidebar-group',
      tag: 'div',
      className: styles.sidebarGroupClassName,
    },
    {
      name: 'SidebarGroupLabel',
      imports: [SidebarGroupLabel],
      template: `<div uiSidebarGroupLabel class="mt-7"></div>`,
      slot: 'sidebar-group-label',
      tag: 'div',
      className: styles.sidebarGroupLabelClassName,
    },
    {
      name: 'SidebarGroupAction',
      imports: [SidebarGroupAction],
      template: `<button uiSidebarGroupAction class="mt-7"></button>`,
      slot: 'sidebar-group-action',
      tag: 'button',
      className: styles.sidebarGroupActionClassName,
    },
    {
      name: 'SidebarGroupContent',
      imports: [SidebarGroupContent],
      template: `<div uiSidebarGroupContent class="mt-7"></div>`,
      slot: 'sidebar-group-content',
      tag: 'div',
      className: styles.sidebarGroupContentClassName,
    },
    {
      name: 'SidebarMenu',
      imports: [SidebarMenu],
      template: `<ul uiSidebarMenu class="mt-7"></ul>`,
      slot: 'sidebar-menu',
      tag: 'ul',
      className: styles.sidebarMenuClassName,
    },
    {
      name: 'SidebarMenuItem',
      imports: [SidebarMenuItem],
      template: `<li uiSidebarMenuItem class="mt-7"></li>`,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuItemClassName,
    },
    {
      name: 'SidebarMenuButton',
      imports: [SidebarProvider, ...SidebarMenuButton],
      template: inProvider(`<button uiSidebarMenuButton class="mt-7"></button>`),
      slot: 'sidebar-menu-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: 'SidebarMenuButton (variant="outline", size="lg")',
      imports: [SidebarProvider, ...SidebarMenuButton],
      template: inProvider(
        `<button uiSidebarMenuButton variant="outline" size="lg" class="mt-7"></button>`,
      ),
      slot: 'sidebar-menu-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants({ variant: 'outline', size: 'lg' }),
    },
    {
      name: 'SidebarMenuButton (tooltip)',
      imports: [SidebarProvider, ...SidebarMenuButton],
      template: inProvider(`<button uiSidebarMenuButton tooltip="Home" class="mt-7"></button>`),
      slot: 'sidebar-menu-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: 'SidebarMenuAction',
      imports: [SidebarMenuAction],
      template: `<button uiSidebarMenuAction class="mt-7"></button>`,
      slot: 'sidebar-menu-action',
      tag: 'button',
      className: styles.sidebarMenuActionClassName,
    },
    {
      name: 'SidebarMenuAction (showOnHover)',
      imports: [SidebarMenuAction],
      template: `<button uiSidebarMenuAction showOnHover class="mt-7"></button>`,
      slot: 'sidebar-menu-action',
      tag: 'button',
      className: cn(styles.sidebarMenuActionClassName, styles.sidebarMenuActionHoverClassName),
    },
    {
      name: 'SidebarMenuBadge',
      imports: [SidebarMenuBadge],
      template: `<div uiSidebarMenuBadge class="mt-7"></div>`,
      slot: 'sidebar-menu-badge',
      tag: 'div',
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
      imports: [SidebarMenuSub],
      template: `<ul uiSidebarMenuSub class="mt-7"></ul>`,
      slot: 'sidebar-menu-sub',
      tag: 'ul',
      className: styles.sidebarMenuSubClassName,
    },
    {
      name: 'SidebarMenuSubItem',
      imports: [SidebarMenuSubItem],
      template: `<li uiSidebarMenuSubItem class="mt-7"></li>`,
      slot: 'sidebar-menu-sub-item',
      tag: 'li',
      className: styles.sidebarMenuSubItemClassName,
    },
    {
      name: 'SidebarMenuSubButton',
      imports: [SidebarMenuSubButton],
      template: `<a uiSidebarMenuSubButton class="mt-7"></a>`,
      slot: 'sidebar-menu-sub-button',
      tag: 'a',
      className: styles.sidebarMenuSubButtonClassName,
    },
  ])

  it('gives the wrapper its width variables and the sidebar its gap and inner column', async () => {
    await renderTemplate(parts, example())
    const wrapper = slot('sidebar-wrapper')!
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe('16rem')
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe('3rem')
    const sidebar = slot('sidebar')!
    expect(classes(sidebar)).toEqual(classesOf(styles.sidebarDesktopClassName))
    expect(sidebar.getAttribute('data-variant')).toBe('sidebar')
    expect(sidebar.getAttribute('data-side')).toBe('left')
    expect(classes(slot('sidebar-gap')!)).toEqual(
      classesOf(cn(styles.sidebarGapClassName, styles.sidebarGapSidebarClassName)),
    )
    expect(slot('sidebar-inner')!.getAttribute('data-sidebar')).toBe('sidebar')
    expect(slot('sidebar-inner')!.querySelector('[data-slot="sidebar-menu-button"]')).not.toBe(null)
    expect(stateText()).toBe('expanded true false')
  })

  it('puts class on the container only, not on the desktop host, collapsed or expanded', async () => {
    await renderTemplate(
      [SidebarProvider, Sidebar, SidebarTrigger],
      inProvider(`<div uiSidebar class="absolute h-full"></div><div uiSidebarTrigger></div>`),
    )
    const sidebar = slot('sidebar')!
    const container = slot('sidebar-container')!
    expect(classes(sidebar)).toEqual(classesOf(styles.sidebarDesktopClassName))
    expect(container.classList).toContain('absolute')
    expect(container.classList).toContain('h-full')
    await click(slot('sidebar-trigger')!)
    expect(sidebar.getAttribute('data-state')).toBe('collapsed')
    expect(classes(sidebar)).toEqual(classesOf(styles.sidebarDesktopClassName))
  })

  it('lets a width written in style replace the default', async () => {
    await renderTemplate(
      [SidebarProvider],
      `<div uiSidebarProvider style="--sidebar-width: 20rem"></div>`,
    )
    const wrapper = slot('sidebar-wrapper')!
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe('20rem')
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe('3rem')
  })

  it('collapses and expands from SidebarTrigger and SidebarRail', async () => {
    await renderTemplate(parts, example({ collapsible: 'icon' }))
    const sidebar = slot('sidebar')!
    const trigger = slot('sidebar-trigger')!
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    expect(sidebar.getAttribute('data-collapsible')).toBe('')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    await click(trigger)
    expect(sidebar.getAttribute('data-state')).toBe('collapsed')
    expect(sidebar.getAttribute('data-collapsible')).toBe('icon')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(stateText()).toBe('collapsed false false')

    await click(slot('sidebar-rail')!)
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    expect(stateText()).toBe('expanded true false')
  })

  it('starts collapsed with defaultOpen false and follows a controlled open', async () => {
    await renderTemplate(parts, example({ provider: '[defaultOpen]="false"' }))
    expect(slot('sidebar')!.getAttribute('data-collapsible')).toBe('offcanvas')
    unmountAll()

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
    // Controlled: the sidebar stays as `open` says.
    expect(slot('sidebar')!.getAttribute('data-state')).toBe('expanded')
  })

  it('keeps the rail out of the tab order with its label', async () => {
    await renderTemplate([SidebarProvider, SidebarRail], inProvider(`<div uiSidebarRail></div>`))
    const rail = slot('sidebar-rail')!
    expect(rail.tabIndex).toBe(-1)
    expect(rail.getAttribute('aria-label')).toBe('Toggle Sidebar')
  })

  it('opens the mobile sheet from SidebarTrigger below the breakpoint and closes it with Escape', async () => {
    mobile()
    await renderTemplate(parts, example())
    expect(stateText()).toBe('expanded true true')
    expect(slot('sidebar-container')).toBe(null)
    expect(slot('sidebar')).toBe(null)

    await click(slot('sidebar-trigger')!)
    const sheet = await vi.waitFor(async () => {
      await flush()
      const element = slot('sidebar')
      expect(element).not.toBe(null)
      return element!
    })
    expect(sheet.getAttribute('data-mobile')).toBe('true')
    expect(sheet.getAttribute('role')).toBe('dialog')
    expect(sheet.getAttribute('data-side')).toBe('left')
    expect(classes(sheet)).toEqual(
      classesOf(cn(sheetContentClassName, styles.sidebarMobileClassName)),
    )
    expect(sheet.style.getPropertyValue('--sidebar-width')).toBe('18rem')
    expect(sheet.querySelector('[data-slot="sidebar-menu-button"]')!.textContent).toBe('Home')
    expect(slot('sheet-title')!.textContent).toBe('Sidebar')
    expect(slot('sidebar-trigger')!.getAttribute('aria-expanded')).toBe('true')

    sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(async () => {
      await flush()
      expect(slot('sidebar')).toBe(null)
    })
    // The desktop state is untouched by the sheet.
    expect(stateText()).toBe('expanded true true')
  })

  it('shows the menu button tooltip only while the sidebar is collapsed', async () => {
    await renderTemplate(parts, example({ collapsible: 'icon' }))
    const button = slot('sidebar-menu-button')!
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
    await renderTemplate(parts, inProvider(`<button uiSidebarMenuButton>Home</button>`))
    const button = slot('sidebar-menu-button')!
    hover(button)
    await new Promise((resolve) => setTimeout(resolve, 50))
    await flush()
    expect(slot('tooltip-content')).toBe(null)
    expect(button.hasAttribute('id')).toBe(false)
  })

  it('throws from useSidebar outside a SidebarProvider', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(renderTemplate([SidebarTrigger], `<div uiSidebarTrigger></div>`)).rejects.toThrow(
      /within a SidebarProvider/,
    )
    error.mockRestore()
  })
})
