import { createContext, omit, Show, useContext } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Drawer as DrawerPrimitive } from '@hamur/ui-solid/drawer'
import type {
  DrawerBackdropProps,
  DrawerCloseProps,
  DrawerDescriptionProps,
  DrawerPopupProps,
  DrawerPortalProps,
  DrawerRootProps,
  DrawerSwipeDirection,
  DrawerTitleProps,
  DrawerTriggerProps,
} from '@hamur/ui-solid/drawer'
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
} from '../styles/drawer.ts'
import { cn } from '../styles/utils.ts'

type DrawerContextValue = {
  hasSnapPoints: boolean
  modal: DrawerRootProps['modal']
  showSwipeHandle: boolean
  swipeDirection: DrawerSwipeDirection
}

// The root's props that `DrawerContent` writes as base-vega's attributes (as in shadcn); the
// context holds the root's props only (getters), no state. Outside a `Drawer` it gives the root's
// defaults.
const DrawerContext = createContext<DrawerContextValue>({
  hasSnapPoints: false,
  modal: true,
  showSwipeHandle: false,
  swipeDirection: 'down',
})

function Drawer(
  props: DrawerRootProps & {
    showSwipeHandle?: boolean
  },
) {
  const rest = omit(props, 'modal', 'showSwipeHandle', 'snapPoints', 'swipeDirection')
  const modal = () => props.modal ?? true
  const swipeDirection = () => props.swipeDirection ?? 'down'
  return (
    <DrawerContext
      value={{
        get hasSnapPoints() {
          return props.snapPoints != null && props.snapPoints.length > 0
        },
        get modal() {
          return modal()
        },
        get showSwipeHandle() {
          return props.showSwipeHandle ?? false
        },
        get swipeDirection() {
          return swipeDirection()
        },
      }}
    >
      <DrawerPrimitive.Root
        data-slot="drawer"
        modal={modal()}
        snapPoints={props.snapPoints}
        swipeDirection={swipeDirection()}
        {...rest}
      />
    </DrawerContext>
  )
}

function DrawerTrigger(props: DrawerTriggerProps) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal(props: DrawerPortalProps) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose(props: DrawerCloseProps) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay(props: DrawerBackdropProps) {
  const rest = omit(props, 'class')
  return (
    <DrawerPrimitive.Backdrop
      data-slot="drawer-overlay"
      class={cn(drawerOverlayClassName, props.class)}
      {...rest}
    />
  )
}

function DrawerSwipeHandle(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="drawer-swipe-handle"
      aria-hidden="true"
      class={cn(drawerSwipeHandleClassName, props.class)}
      {...rest}
    />
  )
}

// The popup's children go in the Base UI content beside the swipe handle, so they are elements,
// not a function of the popup's state.
function DrawerContent(
  props: Omit<DrawerPopupProps, 'children'> & {
    children?: JSX.Element
  },
) {
  const context = useContext(DrawerContext)
  const rest = omit(props, 'class', 'children')
  const swipeAxis = () =>
    context.swipeDirection === 'down' || context.swipeDirection === 'up' ? 'y' : 'x'
  const snapPoints = () => (context.hasSnapPoints ? '' : undefined)

  return (
    <DrawerPortal>
      <Show when={context.modal === true}>
        <DrawerOverlay data-snap-points={snapPoints()} />
      </Show>
      <DrawerPrimitive.Viewport
        data-slot="drawer-viewport"
        data-modal={String(context.modal)}
        class={drawerViewportClassName}
      >
        <DrawerPrimitive.Popup
          data-slot="drawer-popup"
          data-swipe-axis={swipeAxis()}
          data-snap-points={snapPoints()}
          class={cn(drawerPopupClassName, props.class)}
          {...rest}
        >
          <Show when={context.showSwipeHandle}>
            <DrawerSwipeHandle />
          </Show>
          <DrawerPrimitive.Content data-slot="drawer-content" class={drawerContentClassName}>
            {props.children}
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPortal>
  )
}

function DrawerHeader(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="drawer-header" class={cn(drawerHeaderClassName, props.class)} {...rest} />
}

function DrawerFooter(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="drawer-footer" class={cn(drawerFooterClassName, props.class)} {...rest} />
}

function DrawerTitle(props: DrawerTitleProps) {
  const rest = omit(props, 'class')
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      class={cn(drawerTitleClassName, props.class)}
      {...rest}
    />
  )
}

function DrawerDescription(props: DrawerDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      class={cn(drawerDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function DrawerSwipeArea(props: ComponentProps<typeof DrawerPrimitive.SwipeArea>) {
  const rest = omit(props, 'class')
  return (
    <DrawerPrimitive.SwipeArea
      data-slot="drawer-swipe-area"
      class={cn(drawerSwipeAreaClassName, props.class)}
      {...rest}
    />
  )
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
