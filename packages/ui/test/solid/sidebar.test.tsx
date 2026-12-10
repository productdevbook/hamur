import type { ComponentProps, JSX } from '@solidjs/web'
import { omit } from 'solid-js'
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
} from '../../solid/sidebar.tsx'
import { TooltipProvider } from '../../solid/tooltip.tsx'
import { buttonVariants } from '../../styles/button.ts'
import { inputClassName } from '../../styles/input.ts'
import { separatorClassName } from '../../styles/separator.ts'
import { sheetContentClassName } from '../../styles/sheet.ts'
import * as styles from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(async () => {
  await cleanup()
  // jsdom has no matchMedia; a test that stubs it removes it again.
  delete (window as { matchMedia?: unknown }).matchMedia
})

const inProvider = (child: () => JSX.Element) => <SidebarProvider>{child()}</SidebarProvider>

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

function State() {
  const sidebar = useSidebar()
  return (
    <output data-testid="state">{`${sidebar.state} ${sidebar.open} ${sidebar.isMobile}`}</output>
  )
}

function Example(
  props: Omit<ComponentProps<typeof SidebarProvider>, 'children'> & {
    collapsible?: 'offcanvas' | 'icon' | 'none'
  },
) {
  const provider = omit(props, 'collapsible')
  return (
    <TooltipProvider>
      <SidebarProvider {...provider}>
        <Sidebar collapsible={props.collapsible}>
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Home">Home</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <SidebarTrigger />
          <State />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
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
      slot: 'sidebar-header',
      tag: 'div',
      className: styles.sidebarHeaderClassName,
    },
    {
      name: 'SidebarFooter',
      Component: SidebarFooter,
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
      slot: 'sidebar-content',
      tag: 'div',
      className: styles.sidebarContentClassName,
    },
    {
      name: 'SidebarGroup',
      Component: SidebarGroup,
      slot: 'sidebar-group',
      tag: 'div',
      className: styles.sidebarGroupClassName,
    },
    {
      name: 'SidebarGroupLabel',
      Component: SidebarGroupLabel,
      slot: 'sidebar-group-label',
      tag: 'div',
      className: styles.sidebarGroupLabelClassName,
    },
    {
      name: 'SidebarGroupAction',
      Component: SidebarGroupAction,
      slot: 'sidebar-group-action',
      tag: 'button',
      className: styles.sidebarGroupActionClassName,
    },
    {
      name: 'SidebarGroupContent',
      Component: SidebarGroupContent,
      slot: 'sidebar-group-content',
      tag: 'div',
      className: styles.sidebarGroupContentClassName,
    },
    {
      name: 'SidebarMenu',
      Component: SidebarMenu,
      slot: 'sidebar-menu',
      tag: 'ul',
      className: styles.sidebarMenuClassName,
    },
    {
      name: 'SidebarMenuItem',
      Component: SidebarMenuItem,
      slot: 'sidebar-menu-item',
      tag: 'li',
      className: styles.sidebarMenuItemClassName,
    },
    {
      name: 'SidebarMenuButton',
      Component: SidebarMenuButton,
      wrap: inProvider,
      slot: 'sidebar-menu-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants(),
    },
    {
      name: 'SidebarMenuButton (variant="outline", size="lg")',
      Component: SidebarMenuButton,
      props: { variant: 'outline', size: 'lg' },
      wrap: inProvider,
      slot: 'sidebar-menu-button',
      tag: 'button',
      className: styles.sidebarMenuButtonVariants({ variant: 'outline', size: 'lg' }),
    },
    {
      name: 'SidebarMenuAction',
      Component: SidebarMenuAction,
      slot: 'sidebar-menu-action',
      tag: 'button',
      className: styles.sidebarMenuActionClassName,
    },
    {
      name: 'SidebarMenuAction (showOnHover)',
      Component: SidebarMenuAction,
      props: { showOnHover: true },
      slot: 'sidebar-menu-action',
      tag: 'button',
      className: cn(styles.sidebarMenuActionClassName, styles.sidebarMenuActionHoverClassName),
    },
    {
      name: 'SidebarMenuBadge',
      Component: SidebarMenuBadge,
      slot: 'sidebar-menu-badge',
      tag: 'div',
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
      slot: 'sidebar-menu-sub',
      tag: 'ul',
      className: styles.sidebarMenuSubClassName,
    },
    {
      name: 'SidebarMenuSubItem',
      Component: SidebarMenuSubItem,
      slot: 'sidebar-menu-sub-item',
      tag: 'li',
      className: styles.sidebarMenuSubItemClassName,
    },
    {
      name: 'SidebarMenuSubButton',
      Component: SidebarMenuSubButton,
      slot: 'sidebar-menu-sub-button',
      tag: 'a',
      className: styles.sidebarMenuSubButtonClassName,
    },
  ])

  it('gives the wrapper its width variables and the sidebar its gap and inner column', async () => {
    await render(() => <Example />)
    const wrapper = slot('sidebar-wrapper')!
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe('16rem')
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe('3rem')
    const sidebar = slot('sidebar')!
    expect(sidebar.getAttribute('class')).toBe(styles.sidebarDesktopClassName)
    expect(sidebar.getAttribute('data-variant')).toBe('sidebar')
    expect(sidebar.getAttribute('data-side')).toBe('left')
    expect(slot('sidebar-gap')!.getAttribute('class')).toBe(
      cn(styles.sidebarGapClassName, styles.sidebarGapSidebarClassName),
    )
    expect(slot('sidebar-inner')!.getAttribute('data-sidebar')).toBe('sidebar')
    expect(stateText()).toBe('expanded true false')
  })

  it('collapses and expands from SidebarTrigger and SidebarRail', async () => {
    await render(() => <Example collapsible="icon" />)
    const sidebar = slot('sidebar')!
    const trigger = slot('sidebar-trigger')!
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    expect(sidebar.getAttribute('data-collapsible')).toBe('')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    await interact(() => trigger.click())
    expect(sidebar.getAttribute('data-state')).toBe('collapsed')
    expect(sidebar.getAttribute('data-collapsible')).toBe('icon')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(stateText()).toBe('collapsed false false')

    await interact(() => slot('sidebar-rail')!.click())
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    expect(stateText()).toBe('expanded true false')
  })

  it('starts collapsed with defaultOpen={false} and follows a controlled open', async () => {
    const onOpenChange = vi.fn()
    await render(() => <Example defaultOpen={false} />)
    expect(slot('sidebar')!.getAttribute('data-collapsible')).toBe('offcanvas')
    await cleanup()

    await render(() => <Example open onOpenChange={onOpenChange} />)
    await interact(() => slot('sidebar-trigger')!.click())
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    // Controlled: the sidebar stays as `open` says.
    expect(slot('sidebar')!.getAttribute('data-state')).toBe('expanded')
  })

  it('keeps the rail out of the tab order with its label', async () => {
    await render(() => inProvider(() => <SidebarRail />))
    const rail = slot('sidebar-rail')!
    expect(rail.tabIndex).toBe(-1)
    expect(rail.getAttribute('aria-label')).toBe('Toggle Sidebar')
  })

  it('opens the mobile sheet from SidebarTrigger below the breakpoint and closes it with Escape', async () => {
    mobile()
    await render(() => <Example />)
    expect(stateText()).toBe('expanded true true')
    expect(slot('sidebar-container')).toBe(null)
    expect(slot('sidebar')).toBe(null)

    await interact(() => slot('sidebar-trigger')!.click())
    const sheet = slot('sidebar')!
    expect(sheet.getAttribute('data-mobile')).toBe('true')
    expect(sheet.getAttribute('role')).toBe('dialog')
    expect(sheet.getAttribute('data-side')).toBe('left')
    expect(sheet.getAttribute('class')).toBe(
      cn(sheetContentClassName, styles.sidebarMobileClassName),
    )
    expect(sheet.style.getPropertyValue('--sidebar-width')).toBe('18rem')
    expect(sheet.querySelector('[data-slot="sidebar-menu-button"]')!.textContent).toBe('Home')
    expect(slot('sheet-title')!.textContent).toBe('Sidebar')
    expect(slot('sidebar-trigger')!.getAttribute('aria-expanded')).toBe('true')

    await interact(() =>
      sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
    expect(slot('sidebar')).toBe(null)
    // The desktop state is untouched by the sheet.
    expect(stateText()).toBe('expanded true true')
  })

  it('shows the menu button tooltip only while the sidebar is collapsed', async () => {
    await render(() => <Example collapsible="icon" />)
    const button = slot('sidebar-menu-button')!
    await interact(() => hover(button))
    const expanded = slot('tooltip-content')!
    expect(expanded.textContent).toBe('Home')
    expect(expanded.hidden).toBe(true)

    await interact(() => slot('sidebar-trigger')!.click())
    await interact(() => hover(button))
    const collapsed = slot('tooltip-content')!
    expect(collapsed.textContent).toBe('Home')
    expect(collapsed.hidden).toBe(false)
    expect(collapsed.getAttribute('data-side')).toBe('right')
  })

  it('writes isActive and size as data-active and data-size on the menu buttons', async () => {
    await render(() =>
      inProvider(() => (
        <>
          <SidebarMenuButton isActive size="lg">
            Home
          </SidebarMenuButton>
          <SidebarMenuButton>Inbox</SidebarMenuButton>
          <SidebarMenuSubButton isActive size="sm">
            Sub
          </SidebarMenuSubButton>
        </>
      )),
    )
    const [active, inactive] = document.querySelectorAll('[data-slot="sidebar-menu-button"]')
    expect(active.hasAttribute('data-active')).toBe(true)
    expect(active.getAttribute('data-size')).toBe('lg')
    expect(inactive.hasAttribute('data-active')).toBe(false)
    expect(inactive.getAttribute('data-size')).toBe('default')
    const sub = slot('sidebar-menu-sub-button')!
    expect(sub.hasAttribute('data-active')).toBe(true)
    expect(sub.getAttribute('data-size')).toBe('sm')
  })

  it('throws from useSidebar outside a SidebarProvider', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const swallow = (event: ErrorEvent) => event.preventDefault()
    window.addEventListener('error', swallow)
    await expect(render(() => <SidebarTrigger />)).rejects.toThrow(/within a SidebarProvider/)
    window.removeEventListener('error', swallow)
    error.mockRestore()
  })
})
