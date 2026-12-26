import { Component, Directive, booleanAttribute, computed, inject, input } from '@angular/core'
import {
  SidebarClose as SidebarClosePrimitive,
  SidebarContent as SidebarContentPrimitive,
  SidebarFooter as SidebarFooterPrimitive,
  SidebarGroup as SidebarGroupPrimitive,
  SidebarGroupAction as SidebarGroupActionPrimitive,
  SidebarGroupContent as SidebarGroupContentPrimitive,
  SidebarGroupLabel as SidebarGroupLabelPrimitive,
  SidebarGroupTrigger as SidebarGroupTriggerPrimitive,
  SidebarHeader as SidebarHeaderPrimitive,
  SidebarMenu as SidebarMenuPrimitive,
  SidebarMenuAction as SidebarMenuActionPrimitive,
  SidebarMenuBadge as SidebarMenuBadgePrimitive,
  SidebarMenuButton as SidebarMenuButtonPrimitive,
  SidebarMenuItem as SidebarMenuItemPrimitive,
  SidebarNav as SidebarNavPrimitive,
  SidebarPanel as SidebarPanelPrimitive,
  SidebarResizeHandle as SidebarResizeHandlePrimitive,
  SidebarRoot as SidebarRootPrimitive,
  SidebarSubmenu as SidebarSubmenuPrimitive,
  SidebarSubmenuTrigger as SidebarSubmenuTriggerPrimitive,
  SidebarSwipeArea as SidebarSwipeAreaPrimitive,
  SidebarTrigger as SidebarTriggerPrimitive,
} from '@hamur/ui-angular/sidebar'
import {
  TooltipPortal as TooltipPortalPrimitive,
  TooltipRoot as TooltipRootPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from '@hamur/ui-angular/tooltip'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../../styles/button.ts'
import {
  sidebarClassName,
  sidebarCloseClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarContentClassName,
  sidebarFooterClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarGroupActionClassName,
  sidebarGroupClassName,
  sidebarGroupContentClassName,
  sidebarGroupLabelClassName,
  sidebarGroupTriggerClassName,
  sidebarHeaderClassName,
  sidebarInnerClassName,
  sidebarInputClassName,
  sidebarInsetClassName,
  sidebarMenuActionClassName,
  sidebarMenuActionHoverClassName,
  sidebarMenuBadgeClassName,
  sidebarMenuButtonVariants,
  sidebarMenuClassName,
  sidebarMenuItemClassName,
  sidebarMenuSkeletonClassName,
  sidebarMenuSkeletonIconClassName,
  sidebarMenuSkeletonTextClassName,
  sidebarMenuSubButtonClassName,
  sidebarMenuSubClassName,
  sidebarMenuSubItemClassName,
  sidebarNavClassName,
  sidebarPanelClassName,
  sidebarRailClassName,
  sidebarSeparatorClassName,
  sidebarSubmenuChevronClassName,
  sidebarSubmenuClassName,
  sidebarTriggerIconClassName,
  sidebarTriggerLabelClassName,
  sidebarWrapperClassName,
  sidebarResizeHandleClassName,
  sidebarSwipeAreaClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Input } from '../input/input.ts'
import { Separator } from '../separator/separator.ts'
import { Skeleton } from '../skeleton/skeleton.ts'
import { TooltipContent } from '../tooltip/tooltip.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>
type SidebarMenuButtonVariants = VariantProps<typeof sidebarMenuButtonVariants>

// shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for
// ⌘B and runs a media query. Here the headless Sidebar owns all of it: the provider is its Root
// (`open`, `drawerOpen`, `drawerQuery`, `shortcut`, `storageKey`, `width` and the rest pass
// through), `Sidebar` its Panel, `SidebarTrigger` and `SidebarRail` its Triggers. `useSidebar()`
// reads the Root's state. A host directive cannot rename or map an input, so the provider takes
// the Root's own `side` (`start` or `end`) and `collapsedTo` (`rail`, or `hidden` for shadcn's
// `offcanvas`) where the other frameworks take `side` and `collapsible`.
// Parts that the headless Nav, focus moves and flyouts find by `data-slot` keep the headless slot
// (`sidebar-panel`, `sidebar-menu-item`, `sidebar-menu-item-button`, ...) and carry shadcn's name
// in `data-sidebar`.

const SIDEBAR_WIDTH_ICON = '3rem'

const rootInputs = [
  'open',
  'defaultOpen',
  'collapsedTo',
  'drawerOpen',
  'drawerQuery',
  'side',
  'width',
  'defaultWidth',
  'minWidth',
  'maxWidth',
  'collapseThreshold',
  'step',
  'largeStep',
  'shortcut',
  'storageKey',
  'storage',
  'closeOnNavigate',
  'navigationKeys',
  'initialFocus',
  'finalFocus',
  'actionsRef',
  'labels',
  'handle',
  'className',
  'styleFn',
]

/**
 * `<div uiSidebarProvider>`: the wrapper and the headless Sidebar's Root. `open` and
 * `(openChange)` for a controlled sidebar, `collapsedTo="hidden"` for the offcanvas sidebar,
 * `side="end"` for the right edge.
 */
@Directive({
  selector: '[uiSidebarProvider]',
  hostDirectives: [
    {
      directive: SidebarRootPrimitive,
      inputs: rootInputs,
      outputs: ['openChange', 'drawerOpenChange', 'widthChange', 'widthCommitted'],
    },
  ],
  host: {
    'data-slot': 'sidebar-wrapper',
    style: `--sidebar-width-icon: ${SIDEBAR_WIDTH_ICON}`,
    '[class]': 'computedClass()',
  },
})
class SidebarProvider {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarWrapperClassName, this.userClass()))
}

/**
 * shadcn's context, read from the Root's state, as signals. Call from an injection context below
 * a `SidebarProvider`.
 */
function useSidebar() {
  const root = inject(SidebarRootPrimitive, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their state from it. ' +
        'Wrap the sidebar and its trigger in <div uiSidebarProvider>.',
    )
  }

  const state = root.state
  return {
    state: computed(() => (!state().drawer && !state().open ? 'collapsed' : 'expanded')),
    open: computed(() => !state().drawer && state().open),
    openMobile: computed(() => state().drawer && state().open),
    isMobile: computed(() => state().drawer),
  }
}

/**
 * `<div uiSidebar>`: the Panel. The template renders the gap and the fixed container (where
 * `class` goes) with the content and the drawer's close button. Angular also renders a static
 * `class` on the host, so the names the host's own classes lack are bound `false`, which takes
 * them off.
 */
@Component({
  selector: '[uiSidebar]:not([collapsible="none"])',
  imports: [SidebarClosePrimitive],
  hostDirectives: [{ directive: SidebarPanelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: {
    '[attr.data-variant]': 'variant()',
    '[class]': 'hostClass()',
  },
  template: `
    <div data-slot="sidebar-gap" [class]="gapClass()"></div>
    <div data-slot="sidebar-container" [class]="containerClass()">
      <div data-sidebar="sidebar" data-slot="sidebar-inner" [class]="innerClassName">
        <ng-content />
      </div>
      <button hamurSidebarClose data-slot="sidebar-close" [class]="closeClassName">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </div>
  `,
})
class SidebarPanel {
  readonly variant = input<'sidebar' | 'floating' | 'inset'>('sidebar')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly floating = computed(
    () => this.variant() === 'floating' || this.variant() === 'inset',
  )
  protected readonly hostClass = computed(() => {
    const value = this.userClass()
    const written = (typeof value === 'string' ? value : cn(value)).split(/\s+/)
    return Object.fromEntries([
      ...written.filter(Boolean).map((name) => [name, false] as const),
      ...sidebarPanelClassName.split(' ').map((name) => [name, true] as const),
    ])
  })
  protected readonly gapClass = computed(() =>
    cn(
      sidebarGapClassName,
      this.floating() ? sidebarGapFloatingClassName : sidebarGapSidebarClassName,
    ),
  )
  protected readonly containerClass = computed(() =>
    cn(
      sidebarContainerClassName,
      this.floating() ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
      this.userClass(),
    ),
  )
  protected readonly innerClassName = sidebarInnerClassName
  protected readonly closeClassName = sidebarCloseClassName
}

/** `<div uiSidebar collapsible="none">`: the plain column, no Panel. */
@Directive({
  selector: '[uiSidebar][collapsible="none"]',
  host: { 'data-slot': 'sidebar', '[class]': 'computedClass()' },
})
class SidebarPlain {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarClassName, this.userClass()))
}

/** `Sidebar` is the panel and the plain column, as the two directives it is here. */
const Sidebar = [SidebarPanel, SidebarPlain] as const

/**
 * `<button uiSidebarTrigger>`: the headless Trigger drawn as the Button item (`variant` and
 * `size`; `class` goes last). The label is visually hidden.
 */
@Component({
  selector: '[uiSidebarTrigger]',
  hostDirectives: [
    { directive: SidebarTriggerPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: {
    'data-sidebar': 'trigger',
    'data-slot': 'sidebar-trigger',
    '[class]': 'computedClass()',
  },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="iconClassName"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
    <span [class]="labelClassName">Toggle Sidebar</span>
  `,
})
class SidebarTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = sidebarTriggerIconClassName
  protected readonly labelClassName = sidebarTriggerLabelClassName
  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/**
 * `<button uiSidebarRail>`: a second Trigger on the sidebar's edge. In an offcanvas sidebar the
 * closed Panel is inert, so the rail can only collapse it.
 */
@Directive({
  selector: '[uiSidebarRail]',
  hostDirectives: [
    { directive: SidebarTriggerPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: {
    'data-sidebar': 'rail',
    'data-slot': 'sidebar-rail',
    tabindex: '-1',
    title: 'Toggle Sidebar',
    'aria-label': 'Toggle Sidebar',
    '[class]': 'computedClass()',
  },
})
class SidebarRail {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarRailClassName, this.userClass()))
}

/** `<main uiSidebarInset>`. */
@Directive({
  selector: '[uiSidebarInset]',
  host: { 'data-slot': 'sidebar-inset', '[class]': 'computedClass()' },
})
class SidebarInset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarInsetClassName, this.userClass()))
}

/** `<input uiSidebarInput>`: the Input item. */
@Directive({ selector: '[uiSidebarInput]', host: { 'data-sidebar': 'input' } })
class SidebarInput extends Input {
  protected override readonly slot = 'sidebar-input'
  protected override readonly partClass = sidebarInputClassName
}

/** `<div uiSidebarSeparator>`: the Separator item. */
@Directive({ selector: '[uiSidebarSeparator]', host: { 'data-sidebar': 'separator' } })
class SidebarSeparator extends Separator {
  protected override readonly slot = 'sidebar-separator'
  protected override readonly partClass = sidebarSeparatorClassName
}

/** `<div uiSidebarHeader>`. */
@Directive({
  selector: '[uiSidebarHeader]',
  hostDirectives: [{ directive: SidebarHeaderPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-header',
    'data-sidebar': 'header',
    '[class]': 'computedClass()',
  },
})
class SidebarHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarHeaderClassName, this.userClass()))
}

/** `<div uiSidebarFooter>`. */
@Directive({
  selector: '[uiSidebarFooter]',
  hostDirectives: [{ directive: SidebarFooterPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-footer',
    'data-sidebar': 'footer',
    '[class]': 'computedClass()',
  },
})
class SidebarFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarFooterClassName, this.userClass()))
}

/** `<div uiSidebarContent>`. */
@Directive({
  selector: '[uiSidebarContent]',
  hostDirectives: [{ directive: SidebarContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-content',
    'data-sidebar': 'content',
    '[class]': 'computedClass()',
  },
})
class SidebarContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarContentClassName, this.userClass()))
}

/** `<nav uiSidebarNav aria-label="Main">`: the navigation landmark, which carries the arrow keys. */
@Directive({
  selector: '[uiSidebarNav]',
  hostDirectives: [{ directive: SidebarNavPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-nav',
    'data-sidebar': 'nav',
    '[class]': 'computedClass()',
  },
})
class SidebarNav {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarNavClassName, this.userClass()))
}

/** `<div uiSidebarGroup>`. */
@Directive({
  selector: '[uiSidebarGroup]',
  hostDirectives: [{ directive: SidebarGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-group',
    'data-sidebar': 'group',
    '[class]': 'computedClass()',
  },
})
class SidebarGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarGroupClassName, this.userClass()))
}

/** `<div uiSidebarGroupLabel>`. */
@Directive({
  selector: '[uiSidebarGroupLabel]',
  hostDirectives: [
    { directive: SidebarGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: {
    'data-slot': 'sidebar-group-label',
    'data-sidebar': 'group-label',
    '[class]': 'computedClass()',
  },
})
class SidebarGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarGroupLabelClassName, this.userClass()),
  )
}

/** `<button uiSidebarGroupAction>`. */
@Directive({
  selector: '[uiSidebarGroupAction]',
  hostDirectives: [
    { directive: SidebarGroupActionPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: {
    'data-sidebar': 'group-action',
    '[class]': 'computedClass()',
  },
})
class SidebarGroupAction {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarGroupActionClassName, this.userClass()),
  )
}

/** `<button uiSidebarGroupTrigger>`: collapses and expands its group. */
@Directive({
  selector: '[uiSidebarGroupTrigger]',
  hostDirectives: [
    { directive: SidebarGroupTriggerPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: {
    'data-sidebar': 'group-trigger',
    '[class]': 'computedClass()',
  },
})
class SidebarGroupTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarGroupTriggerClassName, this.userClass()),
  )
}

/** `<div uiSidebarGroupContent>`. */
@Directive({
  selector: '[uiSidebarGroupContent]',
  hostDirectives: [
    {
      directive: SidebarGroupContentPrimitive,
      inputs: ['keepMounted', 'hiddenUntilFound', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'sidebar-group-content',
    'data-sidebar': 'group-content',
    '[class]': 'computedClass()',
  },
})
class SidebarGroupContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarGroupContentClassName, this.userClass()),
  )
}

/** `<ul uiSidebarMenu>`. */
@Directive({
  selector: '[uiSidebarMenu]',
  hostDirectives: [{ directive: SidebarMenuPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-sidebar': 'menu',
    '[class]': 'computedClass()',
  },
})
class SidebarMenu {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarMenuClassName, this.userClass()))
}

/** `<li uiSidebarMenuItem>`; `open`, `defaultOpen` and `(openChange)` are the inline submenu's. */
@Directive({
  selector: '[uiSidebarMenuItem]',
  hostDirectives: [
    {
      directive: SidebarMenuItemPrimitive,
      inputs: ['open', 'defaultOpen', 'className', 'styleFn'],
      outputs: ['openChange'],
    },
  ],
  host: { 'data-sidebar': 'menu-item', '[class]': 'computedClass()' },
})
class SidebarMenuItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarMenuItemClassName, this.userClass()))
}

/**
 * `<button uiSidebarMenuButton [isActive]="true">`, on the element the template writes (React's
 * `render`: `<a uiSidebarMenuButton href="/inbox">`). Without `tooltip`, a plain element.
 */
@Directive({
  selector: '[uiSidebarMenuButton]:not([tooltip])',
  hostDirectives: [
    {
      directive: SidebarMenuButtonPrimitive,
      inputs: ['active: isActive', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-sidebar': 'menu-button',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
})
class SidebarMenuButtonElement {
  readonly variant = input<SidebarMenuButtonVariants['variant']>('default')
  readonly size = input<NonNullable<SidebarMenuButtonVariants['size']>>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarMenuButtonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/** The Tooltip item's content inputs, React's `TooltipContent` props, for `tooltip`. */
interface SidebarMenuButtonTooltipContent {
  children: string
  side?: 'top' | 'right' | 'bottom' | 'left' | 'inline-start' | 'inline-end'
  sideOffset?: number
  align?: 'start' | 'center' | 'end'
  alignOffset?: number
  class?: ClassValue
}

/**
 * `<button uiSidebarMenuButton tooltip="Home">`: the element is also a Base UI Tooltip root and
 * trigger, and the template renders the Tooltip item's content in Base UI's portal, `hidden` unless
 * the sidebar is collapsed to its rail, as in base-vega.
 */
@Component({
  selector: '[uiSidebarMenuButton][tooltip]',
  imports: [TooltipContent, TooltipPortalPrimitive],
  hostDirectives: [
    {
      directive: SidebarMenuButtonPrimitive,
      inputs: ['active: isActive', 'className', 'styleFn'],
    },
    TooltipRootPrimitive,
    TooltipTriggerPrimitive,
  ],
  host: {
    'data-sidebar': 'menu-button',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <ng-template hamurTooltipPortal>
      <div [hidden]="hidden()">
        <div
          uiTooltipContent
          [side]="content().side ?? 'right'"
          [sideOffset]="content().sideOffset"
          [align]="content().align ?? 'center'"
          [alignOffset]="content().alignOffset"
          [class]="content().class"
        >
          {{ content().children }}
        </div>
      </div>
    </ng-template>
  `,
})
class SidebarMenuButtonWithTooltip {
  readonly tooltip = input.required<string | SidebarMenuButtonTooltipContent>()
  readonly variant = input<SidebarMenuButtonVariants['variant']>('default')
  readonly size = input<NonNullable<SidebarMenuButtonVariants['size']>>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly sidebar = useSidebar()
  protected readonly content = computed(() => {
    const tooltip = this.tooltip()
    return typeof tooltip === 'string' ? { children: tooltip } : tooltip
  })
  protected readonly hidden = computed(
    () => this.sidebar.state() !== 'collapsed' || this.sidebar.isMobile(),
  )
  protected readonly computedClass = computed(() =>
    cn(sidebarMenuButtonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

/**
 * React's one part, with and without `tooltip`, as the two directives it is here: import
 * `SidebarMenuButton` and both come. The file exports both as well: a consumer's `ngc` writes an
 * import of each directive its template matches, and fails with NG3004 for a class the file does
 * not export.
 */
const SidebarMenuButton = [SidebarMenuButtonElement, SidebarMenuButtonWithTooltip] as const

/** `<button uiSidebarMenuAction showOnHover>`, on the element the template writes. */
@Directive({
  selector: '[uiSidebarMenuAction]',
  hostDirectives: [
    { directive: SidebarMenuActionPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-sidebar': 'menu-action', '[class]': 'computedClass()' },
})
class SidebarMenuAction {
  readonly showOnHover = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      sidebarMenuActionClassName,
      this.showOnHover() && sidebarMenuActionHoverClassName,
      this.userClass(),
    ),
  )
}

/** `<span uiSidebarMenuBadge>`. */
@Directive({
  selector: '[uiSidebarMenuBadge]',
  hostDirectives: [
    { directive: SidebarMenuBadgePrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: {
    'data-slot': 'sidebar-menu-badge',
    'data-sidebar': 'menu-badge',
    '[class]': 'computedClass()',
  },
})
class SidebarMenuBadge {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarMenuBadgeClassName, this.userClass()))
}

/**
 * `<div uiSidebarMenuSkeleton showIcon>`: Skeleton items for the icon and the text. base-vega draws
 * a random width from 50% to 90%; here `--skeleton-width` (in `style`) sets it, 70% by default.
 */
@Component({
  selector: '[uiSidebarMenuSkeleton]',
  imports: [Skeleton],
  host: {
    'data-slot': 'sidebar-menu-skeleton',
    'data-sidebar': 'menu-skeleton',
    '[class]': 'computedClass()',
  },
  template: `
    @if (showIcon()) {
      <div uiSkeleton data-sidebar="menu-skeleton-icon" [class]="iconClassName"></div>
    }
    <div uiSkeleton data-sidebar="menu-skeleton-text" [class]="textClassName"></div>
  `,
})
class SidebarMenuSkeleton {
  readonly showIcon = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = sidebarMenuSkeletonIconClassName
  protected readonly textClassName = sidebarMenuSkeletonTextClassName
  protected readonly computedClass = computed(() =>
    cn(sidebarMenuSkeletonClassName, this.userClass()),
  )
}

/** `<ul uiSidebarMenuSub>`: a nested Menu, always visible. */
@Directive({
  selector: '[uiSidebarMenuSub]',
  hostDirectives: [{ directive: SidebarMenuPrimitive, inputs: ['className', 'styleFn'] }],
  host: {
    'data-slot': 'sidebar-menu-sub',
    'data-sidebar': 'menu-sub',
    '[class]': 'computedClass()',
  },
})
class SidebarMenuSub {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarMenuSubClassName, this.userClass()))
}

/** `<li uiSidebarMenuSubItem>`. */
@Directive({
  selector: '[uiSidebarMenuSubItem]',
  hostDirectives: [
    {
      directive: SidebarMenuItemPrimitive,
      inputs: ['open', 'defaultOpen', 'className', 'styleFn'],
      outputs: ['openChange'],
    },
  ],
  host: { 'data-sidebar': 'menu-sub-item', '[class]': 'computedClass()' },
})
class SidebarMenuSubItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarMenuSubItemClassName, this.userClass()),
  )
}

/** `<a uiSidebarMenuSubButton href="/settings">`, on the element the template writes. */
@Directive({
  selector: '[uiSidebarMenuSubButton]',
  hostDirectives: [
    {
      directive: SidebarMenuButtonPrimitive,
      inputs: ['active: isActive', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-sidebar': 'menu-sub-button',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
})
class SidebarMenuSubButton {
  readonly size = input<'sm' | 'md'>('md')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarMenuSubButtonClassName, this.userClass()),
  )
}

/** `<div uiSidebarSubmenu>`: the submenu a menu item opens, inline or as the rail's flyout. */
@Directive({
  selector: '[uiSidebarSubmenu]',
  hostDirectives: [
    {
      directive: SidebarSubmenuPrimitive,
      inputs: ['keepMounted', 'hiddenUntilFound', 'className', 'styleFn'],
    },
  ],
  host: { 'data-sidebar': 'submenu', '[class]': 'computedClass()' },
})
class SidebarSubmenu {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarSubmenuClassName, this.userClass()))
}

/** `<button uiSidebarSubmenuTrigger>`: a menu button that opens its item's submenu, with a chevron. */
@Component({
  selector: '[uiSidebarSubmenuTrigger]',
  hostDirectives: [
    { directive: SidebarSubmenuTriggerPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: {
    'data-sidebar': 'submenu-trigger',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.class]="chevronClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  `,
})
class SidebarSubmenuTrigger {
  readonly variant = input<SidebarMenuButtonVariants['variant']>('default')
  readonly size = input<NonNullable<SidebarMenuButtonVariants['size']>>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly chevronClassName = sidebarSubmenuChevronClassName
  protected readonly computedClass = computed(() =>
    cn(sidebarMenuButtonVariants({ variant: this.variant(), size: this.size() }), this.userClass()),
  )
}

@Directive({
  selector: '[uiSidebarResizeHandle]',
  hostDirectives: [{ directive: SidebarResizeHandlePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'sidebar-resize-handle', '[class]': 'computedClass()' },
})
class SidebarResizeHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(sidebarResizeHandleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSidebarSwipeArea]',
  hostDirectives: [{ directive: SidebarSwipeAreaPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'sidebar-swipe-area', '[class]': 'computedClass()' },
})
class SidebarSwipeArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(sidebarSwipeAreaClassName, this.userClass()))
}

export {
  SidebarSwipeArea,
  SidebarResizeHandle,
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
  SidebarMenuButtonElement,
  SidebarMenuButtonWithTooltip,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarNav,
  SidebarPanel,
  SidebarPlain,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarSubmenu,
  SidebarSubmenuTrigger,
  SidebarTrigger,
  useSidebar,
}
