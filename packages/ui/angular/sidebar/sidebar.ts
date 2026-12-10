import { NgTemplateOutlet } from '@angular/common'
import { Component, Directive, booleanAttribute, computed, inject, input } from '@angular/core'
import {
  CollapsibleRoot as CollapsibleRootPrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/collapsible'
import {
  DialogBackdrop as SheetBackdropPrimitive,
  DialogPopup as SheetPopupPrimitive,
  DialogPortal as SheetPortalPrimitive,
  DialogTrigger as SheetTriggerPrimitive,
  createDialogHandle,
} from '@hamur/ui-angular/dialog'
import {
  TooltipPortal as TooltipPortalPrimitive,
  TooltipRoot as TooltipRootPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from '@hamur/ui-angular/tooltip'
import { useMediaQuery } from '@hamur/ui-angular/unstable-use-media-query'
import type { VariantProps } from 'class-variance-authority'
import type { buttonVariants } from '../../styles/button.ts'
import { sheetContentClassName, sheetOverlayClassName } from '../../styles/sheet.ts'
import {
  sidebarClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarContentClassName,
  sidebarDesktopClassName,
  sidebarFooterClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarGroupActionClassName,
  sidebarGroupClassName,
  sidebarGroupContentClassName,
  sidebarGroupLabelClassName,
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
  sidebarMobileClassName,
  sidebarMobileHeaderClassName,
  sidebarMobileInnerClassName,
  sidebarRailClassName,
  sidebarSeparatorClassName,
  sidebarTriggerIconClassName,
  sidebarTriggerLabelClassName,
  sidebarWrapperClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button/button.ts'
import { Input } from '../input/input.ts'
import { Separator } from '../separator/separator.ts'
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from '../sheet/sheet.ts'
import { Skeleton } from '../skeleton/skeleton.ts'
import { TooltipContent } from '../tooltip/tooltip.ts'

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = VariantProps<typeof buttonVariants>
type SidebarMenuButtonVariants = VariantProps<typeof sidebarMenuButtonVariants>

// shadcn's SidebarProvider keeps `open` and `openMobile` in React state, writes a cookie, listens
// for ⌘B and runs a media query. Here the state lives in the parts the sidebar composes
// (10 · As built, BN-324): the desktop sidebar's open state is a Base UI Collapsible (the
// provider is its root, `SidebarTrigger` and `SidebarRail` its triggers), the mobile sheet's is a
// Base UI Dialog (the Sheet item) whose triggers reach it through a handle, and `isMobile` is Base
// UI's `useMediaQuery`. The cookie and the shortcut are left to the app.

const SIDEBAR_WIDTH = '16rem'
const SIDEBAR_WIDTH_MOBILE = '18rem'
const SIDEBAR_WIDTH_ICON = '3rem'
// shadcn's `use-mobile` breakpoint: below 768px.
const SIDEBAR_MOBILE_QUERY = '(max-width: 767px)'

// The mobile sheet's Base UI handle, module-level as toast's manager: `SidebarTrigger` and
// `SidebarRail` open the sheet that `Sidebar` renders below the breakpoint, wherever they are.
const sidebarSheet = createDialogHandle()

/**
 * `<div uiSidebarProvider>`: the wrapper and a Base UI Collapsible root, open at first
 * (`defaultOpen` true through `provideDefaultInputs`; a bound one wins), with `open` and
 * `(openChange)` for a controlled sidebar. The parts read its state through `useSidebar()`.
 */
@Directive({
  selector: '[uiSidebarProvider]',
  hostDirectives: [
    {
      directive: CollapsibleRootPrimitive,
      inputs: ['open', 'defaultOpen', 'disabled'],
      outputs: ['openChange'],
    },
  ],
  providers: [provideDefaultInputs(CollapsibleRootPrimitive, { defaultOpen: true })],
  host: {
    'data-slot': 'sidebar-wrapper',
    style: `--sidebar-width: ${SIDEBAR_WIDTH}; --sidebar-width-icon: ${SIDEBAR_WIDTH_ICON}`,
    '[class]': 'computedClass()',
  },
})
class SidebarProvider {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly collapsible = inject(CollapsibleRootPrimitive)
  /** The Collapsible's open state: the desktop sidebar is expanded. */
  readonly open = computed(() => this.collapsible.isOpen())
  readonly state = computed(() => (this.open() ? 'expanded' : 'collapsed'))
  /** Below the `md` breakpoint, where `Sidebar` is a sheet. */
  readonly isMobile = useMediaQuery(SIDEBAR_MOBILE_QUERY)

  protected readonly computedClass = computed(() => cn(sidebarWrapperClassName, this.userClass()))
}

/**
 * shadcn's context, read from the Collapsible's state and the media query, as signals. Call from
 * an injection context below a `SidebarProvider`.
 */
function useSidebar() {
  const provider = inject(SidebarProvider, { optional: true })
  if (!provider) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their open state from it. ' +
        'Wrap the sidebar and its trigger in <div uiSidebarProvider>.',
    )
  }

  return { state: provider.state, open: provider.open, isMobile: provider.isMobile }
}

/**
 * `<div uiSidebar collapsible="icon">`. With `collapsible="none"` the host is the plain column. On
 * desktop the host is the `group` and `peer` (`data-state`, `data-collapsible`), and the template
 * renders the gap and the fixed container (where `class` goes) with the content. Below the
 * breakpoint the host has no box (`display: contents`) and the template renders the Sheet item's
 * root on the module's handle, with the overlay and the popup (`data-slot="sidebar"`) in Base UI's
 * portal; the content moves into it.
 */
@Component({
  selector: '[uiSidebar]',
  imports: [
    NgTemplateOutlet,
    Sheet,
    SheetBackdropPrimitive,
    SheetDescription,
    SheetHeader,
    SheetPopupPrimitive,
    SheetPortalPrimitive,
    SheetTitle,
  ],
  host: {
    '[attr.data-slot]': "mode() === 'mobile' ? null : 'sidebar'",
    '[attr.data-state]': "mode() === 'desktop' ? sidebar.state() : null",
    '[attr.data-collapsible]':
      "mode() === 'desktop' ? (sidebar.state() === 'collapsed' ? collapsible() : '') : null",
    '[attr.data-variant]': "mode() === 'desktop' ? variant() : null",
    '[attr.data-side]': "mode() === 'desktop' ? side() : null",
    '[style.display]': "mode() === 'mobile' ? 'contents' : null",
    '[class]': 'hostClass()',
  },
  template: `
    <ng-template #content><ng-content /></ng-template>
    @switch (mode()) {
      @case ('none') {
        <ng-container [ngTemplateOutlet]="content" />
      }
      @case ('mobile') {
        <ng-container uiSheet [handle]="sheet">
          <ng-template hamurDialogPortal>
            <div hamurDialogBackdrop data-slot="sheet-overlay" [class]="overlayClassName"></div>
            <div
              hamurDialogPopup
              data-sidebar="sidebar"
              data-slot="sidebar"
              data-mobile="true"
              [attr.data-side]="side()"
              [attr.dir]="dir()"
              [style.--sidebar-width]="mobileWidth"
              [class]="mobileClassName"
            >
              <div uiSheetHeader [class]="mobileHeaderClassName">
                <h2 uiSheetTitle>Sidebar</h2>
                <p uiSheetDescription>Displays the mobile sidebar.</p>
              </div>
              <div [class]="mobileInnerClassName">
                <ng-container [ngTemplateOutlet]="content" />
              </div>
            </div>
          </ng-template>
        </ng-container>
      }
      @default {
        <div data-slot="sidebar-gap" [class]="gapClass()"></div>
        <div data-slot="sidebar-container" [attr.data-side]="side()" [class]="containerClass()">
          <div data-sidebar="sidebar" data-slot="sidebar-inner" [class]="innerClassName">
            <ng-container [ngTemplateOutlet]="content" />
          </div>
        </div>
      }
    }
  `,
})
class Sidebar {
  readonly side = input<'left' | 'right'>('left')
  readonly variant = input<'sidebar' | 'floating' | 'inset'>('sidebar')
  readonly collapsible = input<'offcanvas' | 'icon' | 'none'>('offcanvas')
  /** The mobile sheet's `dir`, as React's passes it to the sheet only. */
  readonly dir = input<string | undefined>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly sidebar = useSidebar()
  protected readonly sheet = sidebarSheet
  protected readonly mode = computed(() =>
    this.collapsible() === 'none' ? 'none' : this.sidebar.isMobile() ? 'mobile' : 'desktop',
  )
  private readonly floating = computed(
    () => this.variant() === 'floating' || this.variant() === 'inset',
  )

  /**
   * With a container (desktop) or no box (mobile), `class` belongs to the container, as React's
   * `className`. Angular also renders a static `class` on the host, so its names the host's own
   * classes lack are bound `false` here, which takes them off (`absolute h-full` on the host took
   * it, and the gap in it, out of the provider's row).
   */
  protected readonly hostClass = computed(() => {
    const mode = this.mode()
    if (mode === 'none') {
      return cn(sidebarClassName, this.userClass())
    }
    const own = mode === 'desktop' ? sidebarDesktopClassName.split(' ') : []
    const value = this.userClass()
    const written = (typeof value === 'string' ? value : cn(value)).split(/\s+/)
    return Object.fromEntries([
      ...written.filter(Boolean).map((name) => [name, false] as const),
      ...own.map((name) => [name, true] as const),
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
  protected readonly overlayClassName = sheetOverlayClassName
  protected readonly mobileClassName = cn(sheetContentClassName, sidebarMobileClassName)
  protected readonly mobileHeaderClassName = sidebarMobileHeaderClassName
  protected readonly mobileInnerClassName = sidebarMobileInnerClassName
  protected readonly mobileWidth = SIDEBAR_WIDTH_MOBILE
}

/**
 * `<div uiSidebarTrigger>`: an element without a box (`display: contents`) holding the trigger
 * button (`data-slot="sidebar-trigger"`, the Button item, where `class`, `variant` and `size`
 * go). The button toggles the Collapsible on desktop and opens the mobile sheet below the
 * breakpoint, as React's renders one or the other.
 */
@Component({
  selector: '[uiSidebarTrigger]',
  imports: [Button, CollapsibleTriggerPrimitive, NgTemplateOutlet, SheetTriggerPrimitive],
  host: { style: 'display: contents' },
  template: `
    <ng-template #label>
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
    </ng-template>
    @if (sidebar.isMobile()) {
      <button
        hamurDialogTrigger
        uiButton
        data-sidebar="trigger"
        data-slot="sidebar-trigger"
        [handle]="sheet"
        [variant]="variant()"
        [size]="size()"
        [class]="userClass()"
      >
        <ng-container [ngTemplateOutlet]="label" />
      </button>
    } @else {
      <button
        hamurCollapsibleTrigger
        uiButton
        data-sidebar="trigger"
        data-slot="sidebar-trigger"
        [variant]="variant()"
        [size]="size()"
        [class]="userClass()"
      >
        <ng-container [ngTemplateOutlet]="label" />
      </button>
    }
  `,
})
class SidebarTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly sidebar = useSidebar()
  protected readonly sheet = sidebarSheet
  protected readonly iconClassName = sidebarTriggerIconClassName
  protected readonly labelClassName = sidebarTriggerLabelClassName
}

/**
 * `<div uiSidebarRail>`: an element without a box (`display: contents`) holding the rail button
 * (`data-slot="sidebar-rail"`, where `class` goes), a trigger as `SidebarTrigger` is.
 */
@Component({
  selector: '[uiSidebarRail]',
  imports: [CollapsibleTriggerPrimitive, SheetTriggerPrimitive],
  host: { style: 'display: contents' },
  template: `
    @if (sidebar.isMobile()) {
      <button
        hamurDialogTrigger
        data-sidebar="rail"
        data-slot="sidebar-rail"
        aria-label="Toggle Sidebar"
        tabindex="-1"
        title="Toggle Sidebar"
        [handle]="sheet"
        [class]="computedClass()"
      ></button>
    } @else {
      <button
        hamurCollapsibleTrigger
        data-sidebar="rail"
        data-slot="sidebar-rail"
        aria-label="Toggle Sidebar"
        tabindex="-1"
        title="Toggle Sidebar"
        [class]="computedClass()"
      ></button>
    }
  `,
})
class SidebarRail {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly sidebar = useSidebar()
  protected readonly sheet = sidebarSheet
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

/** `<div uiSidebarHeader>`. */
@Directive({
  selector: '[uiSidebarHeader]',
  host: { 'data-slot': 'sidebar-header', 'data-sidebar': 'header', '[class]': 'computedClass()' },
})
class SidebarHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarHeaderClassName, this.userClass()))
}

/** `<div uiSidebarFooter>`. */
@Directive({
  selector: '[uiSidebarFooter]',
  host: { 'data-slot': 'sidebar-footer', 'data-sidebar': 'footer', '[class]': 'computedClass()' },
})
class SidebarFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarFooterClassName, this.userClass()))
}

/** `<div uiSidebarSeparator>`: the Separator item. */
@Directive({ selector: '[uiSidebarSeparator]', host: { 'data-sidebar': 'separator' } })
class SidebarSeparator extends Separator {
  protected override readonly slot = 'sidebar-separator'
  protected override readonly partClass = sidebarSeparatorClassName
}

/** `<div uiSidebarContent>`. */
@Directive({
  selector: '[uiSidebarContent]',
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

/** `<div uiSidebarGroup>`. */
@Directive({
  selector: '[uiSidebarGroup]',
  host: { 'data-slot': 'sidebar-group', 'data-sidebar': 'group', '[class]': 'computedClass()' },
})
class SidebarGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarGroupClassName, this.userClass()))
}

/** `<div uiSidebarGroupLabel>`, on the element the template writes (React's `render`). */
@Directive({
  selector: '[uiSidebarGroupLabel]',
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

/** `<button uiSidebarGroupAction>`, on the element the template writes (React's `render`). */
@Directive({
  selector: '[uiSidebarGroupAction]',
  host: {
    'data-slot': 'sidebar-group-action',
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

/** `<div uiSidebarGroupContent>`. */
@Directive({
  selector: '[uiSidebarGroupContent]',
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
  host: { 'data-slot': 'sidebar-menu', 'data-sidebar': 'menu', '[class]': 'computedClass()' },
})
class SidebarMenu {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sidebarMenuClassName, this.userClass()))
}

/** `<li uiSidebarMenuItem>`. */
@Directive({
  selector: '[uiSidebarMenuItem]',
  host: {
    'data-slot': 'sidebar-menu-item',
    'data-sidebar': 'menu-item',
    '[class]': 'computedClass()',
  },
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
  host: {
    'data-slot': 'sidebar-menu-button',
    'data-sidebar': 'menu-button',
    '[attr.data-size]': 'size()',
    '[attr.data-active]': "isActive() ? '' : null",
    '[class]': 'computedClass()',
  },
})
class SidebarMenuButtonElement {
  readonly isActive = input(false, { transform: booleanAttribute })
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
 * the sidebar is collapsed on desktop, as in base-vega.
 */
@Component({
  selector: '[uiSidebarMenuButton][tooltip]',
  imports: [TooltipContent, TooltipPortalPrimitive],
  hostDirectives: [TooltipRootPrimitive, TooltipTriggerPrimitive],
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
class SidebarMenuButtonWithTooltip extends SidebarMenuButtonElement {
  readonly tooltip = input.required<string | SidebarMenuButtonTooltipContent>()

  private readonly sidebar = useSidebar()
  protected readonly content = computed(() => {
    const tooltip = this.tooltip()
    return typeof tooltip === 'string' ? { children: tooltip } : tooltip
  })
  protected readonly hidden = computed(
    () => this.sidebar.state() !== 'collapsed' || this.sidebar.isMobile(),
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
  host: {
    'data-slot': 'sidebar-menu-action',
    'data-sidebar': 'menu-action',
    '[class]': 'computedClass()',
  },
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

/** `<div uiSidebarMenuBadge>`. */
@Directive({
  selector: '[uiSidebarMenuBadge]',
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

/** `<ul uiSidebarMenuSub>`. */
@Directive({
  selector: '[uiSidebarMenuSub]',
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
  host: {
    'data-slot': 'sidebar-menu-sub-item',
    'data-sidebar': 'menu-sub-item',
    '[class]': 'computedClass()',
  },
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
  host: {
    'data-slot': 'sidebar-menu-sub-button',
    'data-sidebar': 'menu-sub-button',
    '[attr.data-size]': 'size()',
    '[attr.data-active]': "isActive() ? '' : null",
    '[class]': 'computedClass()',
  },
})
class SidebarMenuSubButton {
  readonly size = input<'sm' | 'md'>('md')
  readonly isActive = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(sidebarMenuSubButtonClassName, this.userClass()),
  )
}

export {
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
  SidebarMenuButtonElement,
  SidebarMenuButtonWithTooltip,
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
}
