import { defineComponent, inject, onBeforeUnmount, onMounted, provide, useId } from 'vue'
import type { InjectionKey } from 'vue'
import {
  createDrawerHandle,
  drawerContext,
  DrawerHandle,
  drawerPrimitive,
  drawerProviderPrimitive,
  drawerProviderTags,
  drawerTags,
  drawerVirtualKeyboard,
  nearestDrawer,
} from '@hamur/ui-dom/drawer'
import type { DrawerContext, DrawerProviderApi } from '@hamur/ui-dom/drawer'
import { createBareParts, useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { injectInstance, popupParts } from '../primitive-popup'
import { createStyleApplier } from '../style'
import type { SwipeDirection } from '@hamur/ui-core'

// Names

const CSS_VARS = {
  nestedDrawers: '--nested-drawers',
  height: '--drawer-height',
  frontmostHeight: '--drawer-frontmost-height',
  swipeMovementX: '--drawer-swipe-movement-x',
  swipeMovementY: '--drawer-swipe-movement-y',
  snapPointOffset: '--drawer-snap-point-offset',
  swipeStrength: '--drawer-swipe-strength',
  swipeProgress: '--drawer-swipe-progress',
  keyboardInset: '--drawer-keyboard-inset',
} as const

export const DrawerBackdropCssVariables = {
  /** The swipe progress of the drawer, from 0 (open) to 1 (dismissed). */
  swipeProgress: CSS_VARS.swipeProgress,
} as const
export const DrawerBackdropDataAttributes = {
  /** Present when the drawer is open. */
  open: 'data-open',
  /** Present when the drawer is closed. */
  closed: 'data-closed',
  /** Present when the drawer is animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the drawer is animating out. */
  endingStyle: 'data-ending-style',
} as const
export const DrawerPopupCssVariables = {
  nestedDrawers: CSS_VARS.nestedDrawers,
  height: CSS_VARS.height,
  frontmostHeight: CSS_VARS.frontmostHeight,
  swipeMovementX: CSS_VARS.swipeMovementX,
  swipeMovementY: CSS_VARS.swipeMovementY,
  snapPointOffset: CSS_VARS.snapPointOffset,
  swipeStrength: CSS_VARS.swipeStrength,
} as const
export const DrawerPopupDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  expanded: 'data-expanded',
  nestedDrawerOpen: 'data-nested-drawer-open',
  nestedDrawerSwiping: 'data-nested-drawer-swiping',
  swipeDismiss: 'data-swipe-dismiss',
  swipeDirection: 'data-swipe-direction',
  swiping: 'data-swiping',
} as const
export const DrawerSwipeAreaDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  disabled: 'data-disabled',
  swipeDirection: 'data-swipe-direction',
  swiping: 'data-swiping',
} as const
export const DrawerViewportCssVariables = {
  /** The inset the on-screen keyboard leaves at the bottom of the viewport. */
  keyboardInset: CSS_VARS.keyboardInset,
} as const
export const DrawerViewportDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  nested: 'data-nested',
} as const
export const DrawerTriggerDataAttributes = {
  /** Present when the trigger is disabled. */
  disabled: 'data-disabled',
  /** Present when the popup is open. */
  popupOpen: 'data-popup-open',
} as const
export const DrawerCloseDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const

export type DrawerSwipeDirection = SwipeDirection
export type DrawerSnapPoint = number | string

export interface DrawerChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface DrawerSnapPointChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export { DrawerHandle, createDrawerHandle }

// The runtime writes the swipe progress and the movement to these elements: Vue's patch must not set them back.
const styled: PartLife = (_, __, ___, element) => ({
  style: createStyleApplier(() => element() as HTMLElement | null),
})
// A swipe area is keyed by its `id`, or a generated one.
const keyed: PartLife = (_, props, attrs) => {
  const key = `base-ui-${useId()}`
  return {
    props: new Proxy(props, {
      get: (target, name) =>
        name === 'partKey' ? ((attrs.id as string | undefined) ?? key) : target[name as string],
    }),
  }
}
const parts = popupParts(
  drawerPrimitive,
  drawerTags,
  'Drawer',
  {},
  {
    lives: { popup: styled, backdrop: styled, content: styled, swipeArea: keyed },
    root: () => ({ provider: injectInstance(drawerProviderPrimitive) }),
  },
)
// Outside a provider the indent reads an instance no drawer reports to: always inactive.
const provider = /* @__PURE__ */ createBareParts(
  drawerProviderPrimitive,
  drawerProviderTags,
  undefined,
  { indent: styled },
  true,
)

export type DrawerProviderContext = DrawerProviderApi & { readonly active: boolean }
export type DrawerRootContext = DrawerContext

const activeOf = (state: { active: boolean }) => state.active
const rendered = (state: Record<string, unknown>) =>
  [
    typeof state.snapPoint,
    state.snapPoint,
    state.popupHeight,
    state.frontmostHeight,
    state.hasNestedDrawer,
    state.nestedSwiping,
  ].join('|')

/** The nearest `Drawer.Provider`'s registry, `undefined` without one. */
export function useDrawerProviderContext(): DrawerProviderContext | undefined {
  const instance = injectInstance(drawerProviderPrimitive)
  if (!instance) return undefined
  const active = useOption(instance, activeOf)
  const api = instance.api as DrawerProviderApi
  return {
    setDrawerOpen: api.setDrawerOpen,
    removeDrawer: api.removeDrawer,
    visualStateStore: api.visualStateStore,
    get active() {
      return active.value
    },
  }
}

const tracked = new WeakMap<object, DrawerRootContext>()

/** The root's context, whose state members follow the instance in a render or a computed. */
export function useDrawerRootContext(optional?: false): DrawerRootContext
export function useDrawerRootContext(optional: true): DrawerRootContext | undefined
export function useDrawerRootContext(optional?: boolean) {
  const instance = nearestDrawer(injectInstance(drawerPrimitive))
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  let context = tracked.get(instance)
  if (!context) {
    const base = drawerContext(instance)
    const follow = (key: keyof DrawerContext) => ({
      get() {
        void useOption(instance, rendered).value
        return base[key]
      },
    })
    context = Object.create(base, {
      activeSnapPoint: follow('activeSnapPoint'),
      popupHeight: follow('popupHeight'),
      frontmostHeight: follow('frontmostHeight'),
      hasNestedDrawer: follow('hasNestedDrawer'),
      nestedSwiping: follow('nestedSwiping'),
    }) as DrawerRootContext
    tracked.set(instance, context)
  }
  return context
}

interface DrawerVirtualKeyboardContext {
  onTouchStart: (event: TouchEvent) => void
  onTouchMove: (event: TouchEvent) => void
  onTouchEnd: (event: TouchEvent) => void
  onTouchCancel: () => void
}

const DrawerVirtualKeyboardKey: InjectionKey<DrawerVirtualKeyboardContext> =
  Symbol('DrawerVirtualKeyboard')

export function useDrawerVirtualKeyboardContext() {
  return inject(DrawerVirtualKeyboardKey, undefined)
}

export const DrawerProvider = provider.Root
export const DrawerRoot = parts.Root
export const DrawerTrigger = parts.Trigger
export const DrawerClose = parts.Close
export const DrawerPortal = parts.Portal
export const DrawerTitle = parts.Title
export const DrawerDescription = parts.Description
export const DrawerBackdrop = parts.Backdrop
export const DrawerContent = parts.Content
export const DrawerPopup = parts.Popup
export const DrawerViewport = parts.Viewport

export const DrawerSwipeArea = parts.SwipeArea
export const DrawerIndent = provider.Indent
export const DrawerIndentBackground = provider.IndentBackground

/** Provides keyboard-aware focus and scroll handling for bottom-sheet drawers with form fields. */
export const DrawerVirtualKeyboardProvider = /* @__PURE__ */ defineComponent({
  name: 'DrawerVirtualKeyboardProvider',
  setup(_, { slots }) {
    const instance = nearestDrawer(injectInstance(drawerPrimitive))
    if (!instance) {
      throw new Error(
        'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
      )
    }
    const keyboard = drawerVirtualKeyboard(instance)
    let disconnect: (() => void) | undefined
    onMounted(() => (disconnect = keyboard.connect()))
    onBeforeUnmount(() => disconnect?.())
    provide(DrawerVirtualKeyboardKey, keyboard)
    return () => slots.default?.()
  },
})

export const Drawer = {
  Provider: DrawerProvider,
  Root: DrawerRoot,
  Trigger: DrawerTrigger,
  Portal: DrawerPortal,
  Backdrop: DrawerBackdrop,
  Viewport: DrawerViewport,
  Popup: DrawerPopup,
  Content: DrawerContent,
  Title: DrawerTitle,
  Description: DrawerDescription,
  Close: DrawerClose,
  SwipeArea: DrawerSwipeArea,
  Indent: DrawerIndent,
  IndentBackground: DrawerIndentBackground,
  VirtualKeyboardProvider: DrawerVirtualKeyboardProvider,
  Handle: DrawerHandle,
  createHandle: createDrawerHandle,
}
