import { Component, Directive, booleanAttribute, computed, inject, input } from '@angular/core'
import {
  DrawerBackdrop as DrawerOverlayPrimitive,
  DrawerClose as DrawerClosePrimitive,
  DrawerContent as DrawerContentPrimitive,
  DrawerDescription as DrawerDescriptionPrimitive,
  DrawerPopup as DrawerPopupPrimitive,
  DrawerPortal as DrawerPortalPrimitive,
  DrawerRoot as DrawerPrimitive,
  DrawerSwipeArea as DrawerSwipeAreaPrimitive,
  DrawerTitle as DrawerTitlePrimitive,
  DrawerTrigger as DrawerTriggerPrimitive,
  DrawerViewport as DrawerViewportPrimitive,
} from '@hamur/ui-angular/drawer'
import {
  drawerContentClassName,
  drawerDescriptionClassName,
  drawerFooterClassName,
  drawerHeaderClassName,
  drawerOverlayClassName,
  drawerPopupClassName,
  drawerSwipeHandleClassName,
  drawerTitleClassName,
  drawerViewportClassName,
  drawerSwipeAreaClassName,
} from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * On an `ng-container`, as `Drawer.Root` has no element: `<ng-container uiDrawer>`.
 * `showSwipeHandle` is read by `DrawerContent` (`inject(Drawer)`), with the root's `modal`,
 * `snapPoints` and `swipeDirection`, as React's context of props.
 */
@Directive({
  selector: '[uiDrawer]',
  hostDirectives: [
    {
      directive: DrawerPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'disablePointerDismissal',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
        'swipeDirection',
        'snapPoints',
        'snapToSequentialPoints',
        'snapPoint',
        'defaultSnapPoint',
      ],
      outputs: ['openChange', 'openChangeComplete', 'snapPointChange'],
    },
  ],
})
class Drawer {
  readonly showSwipeHandle = input(false, { transform: booleanAttribute })
}

@Directive({
  selector: '[uiDrawerTrigger]',
  hostDirectives: [
    {
      directive: DrawerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'drawer-trigger' },
})
class DrawerTrigger {}

/** On an `ng-template`: `<ng-template uiDrawerPortal>`. */
@Directive({
  selector: 'ng-template[uiDrawerPortal]',
  hostDirectives: [
    {
      directive: DrawerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class DrawerPortal {}

@Directive({
  selector: '[uiDrawerClose]',
  hostDirectives: [
    {
      directive: DrawerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'drawer-close' },
})
class DrawerClose {}

@Directive({
  selector: '[uiDrawerOverlay]',
  hostDirectives: [
    {
      directive: DrawerOverlayPrimitive,
      inputs: ['forceRender', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'drawer-overlay', '[class]': 'computedClass()' },
})
class DrawerOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(drawerOverlayClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrawerSwipeHandle]',
  host: {
    'data-slot': 'drawer-swipe-handle',
    'aria-hidden': 'true',
    '[class]': 'computedClass()',
  },
})
class DrawerSwipeHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(drawerSwipeHandleClassName, this.userClass()),
  )
}

/**
 * `<div uiDrawerContent>` inside `<ng-template uiDrawerPortal>` (the portal, which React's
 * `DrawerContent` renders itself). The template renders the overlay (for a modal drawer), the
 * viewport and the popup (`data-slot="drawer-popup"`, where `class`, `initialFocus` and
 * `finalFocus` go) with the swipe handle and the Base UI content around the content. The host
 * only holds them (`display: contents`).
 */
@Component({
  selector: '[uiDrawerContent]',
  imports: [
    DrawerContentPrimitive,
    DrawerOverlay,
    DrawerPopupPrimitive,
    DrawerSwipeHandle,
    DrawerViewportPrimitive,
  ],
  host: { style: 'display: contents' },
  template: `
    @if (modal() === true) {
      <div uiDrawerOverlay [attr.data-snap-points]="snapPointsAttribute()"></div>
    }
    <div
      hamurDrawerViewport
      data-slot="drawer-viewport"
      [attr.data-modal]="modal()"
      [class]="viewportClassName"
    >
      <div
        hamurDrawerPopup
        data-slot="drawer-popup"
        [attr.data-swipe-axis]="swipeAxis()"
        [attr.data-snap-points]="snapPointsAttribute()"
        [initialFocus]="initialFocus()"
        [finalFocus]="finalFocus()"
        [class]="computedClass()"
      >
        @if (showSwipeHandle()) {
          <div uiDrawerSwipeHandle></div>
        }
        <div hamurDrawerContent data-slot="drawer-content" [class]="contentClassName">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
class DrawerContent {
  /** The Base UI popup's `initialFocus` and `finalFocus`. */
  readonly initialFocus = input<unknown>(undefined)
  readonly finalFocus = input<unknown>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  // The root's inputs; outside a `Drawer`, the root's defaults.
  private readonly drawer = inject(Drawer, { optional: true })
  private readonly root = inject(DrawerPrimitive, { optional: true })

  protected readonly modal = computed(() => this.root?.modal() ?? true)
  protected readonly showSwipeHandle = computed(() => this.drawer?.showSwipeHandle() ?? false)
  protected readonly swipeAxis = computed(() => {
    const direction = this.root?.swipeDirection() ?? 'down'
    return direction === 'down' || direction === 'up' ? 'y' : 'x'
  })
  protected readonly snapPointsAttribute = computed(() => {
    const snapPoints = this.root?.snapPoints()
    return snapPoints != null && snapPoints.length > 0 ? '' : null
  })
  protected readonly viewportClassName = drawerViewportClassName
  protected readonly contentClassName = drawerContentClassName
  protected readonly computedClass = computed(() => cn(drawerPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrawerHeader]',
  host: { 'data-slot': 'drawer-header', '[class]': 'computedClass()' },
})
class DrawerHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(drawerHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrawerFooter]',
  host: { 'data-slot': 'drawer-footer', '[class]': 'computedClass()' },
})
class DrawerFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(drawerFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrawerTitle]',
  hostDirectives: [{ directive: DrawerTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'drawer-title', '[class]': 'computedClass()' },
})
class DrawerTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(drawerTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiDrawerDescription]',
  hostDirectives: [
    { directive: DrawerDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'drawer-description', '[class]': 'computedClass()' },
})
class DrawerDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(drawerDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDrawerSwipeArea]',
  hostDirectives: [
    {
      directive: DrawerSwipeAreaPrimitive,
      inputs: ['id', 'disabled', 'swipeDirection', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'drawer-swipe-area', '[class]': 'computedClass()' },
})
class DrawerSwipeArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(drawerSwipeAreaClassName, this.userClass()))
}

export {
  DrawerSwipeArea,
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerSwipeHandle,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
