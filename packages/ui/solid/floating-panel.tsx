import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-solid/floating-panel'
import type {
  FloatingPanelBodyProps,
  FloatingPanelCloseProps,
  FloatingPanelDescriptionProps,
  FloatingPanelDragHandleProps,
  FloatingPanelMaximizeProps,
  FloatingPanelMinimizeProps,
  FloatingPanelPopupProps,
  FloatingPanelPortalProps,
  FloatingPanelResizeHandleProps,
  FloatingPanelRootProps,
  FloatingPanelTitleProps,
  FloatingPanelTriggerProps,
} from '@hamur/ui-solid/floating-panel'
import type { VariantProps } from 'class-variance-authority'
import {
  floatingPanelBodyClassName,
  floatingPanelButtonClassName,
  floatingPanelCloseLabelClassName,
  floatingPanelDescriptionClassName,
  floatingPanelDragHandleClassName,
  floatingPanelMaximizeClassName,
  floatingPanelMaximizeIconClassName,
  floatingPanelPopupClassName,
  floatingPanelResizeHandleClassName,
  floatingPanelResizeHandleGripClassName,
  floatingPanelRestoreIconClassName,
  floatingPanelTitleClassName,
} from '../styles/floating-panel.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

const ghostButton = (props: ButtonVariants) =>
  buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' })

// No shadcn item: one name per Base UI part (docs/design/log/floating-panel.md, decision 60).
function FloatingPanel<Payload = unknown>(props: FloatingPanelRootProps<Payload>) {
  return <FloatingPanelPrimitive.Root {...props} />
}

function FloatingPanelTrigger(props: FloatingPanelTriggerProps) {
  return <FloatingPanelPrimitive.Trigger data-slot="floating-panel-trigger" {...props} />
}

function FloatingPanelPortal(props: FloatingPanelPortalProps) {
  return <FloatingPanelPrimitive.Portal data-slot="floating-panel-portal" {...props} />
}

function FloatingPanelPopup(props: FloatingPanelPopupProps) {
  const rest = omit(props, 'class')
  return (
    <FloatingPanelPrimitive.Popup
      data-slot="floating-panel-popup"
      class={cn(floatingPanelPopupClassName, props.class)}
      {...rest}
    />
  )
}

function FloatingPanelDragHandle(props: FloatingPanelDragHandleProps) {
  const rest = omit(props, 'class')
  return (
    <FloatingPanelPrimitive.DragHandle
      data-slot="floating-panel-drag-handle"
      class={cn(floatingPanelDragHandleClassName, props.class)}
      {...rest}
    />
  )
}

function FloatingPanelTitle(props: FloatingPanelTitleProps) {
  const rest = omit(props, 'class')
  return (
    <FloatingPanelPrimitive.Title
      data-slot="floating-panel-title"
      class={cn(floatingPanelTitleClassName, props.class)}
      {...rest}
    />
  )
}

function FloatingPanelDescription(props: FloatingPanelDescriptionProps) {
  const rest = omit(props, 'class')
  return (
    <FloatingPanelPrimitive.Description
      data-slot="floating-panel-description"
      class={cn(floatingPanelDescriptionClassName, props.class)}
      {...rest}
    />
  )
}

function FloatingPanelBody(props: FloatingPanelBodyProps) {
  const rest = omit(props, 'class')
  return (
    <FloatingPanelPrimitive.Body
      data-slot="floating-panel-body"
      class={cn(floatingPanelBodyClassName, props.class)}
      {...rest}
    />
  )
}

function FloatingPanelMinimize(props: FloatingPanelMinimizeProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <FloatingPanelPrimitive.Minimize
      data-slot="floating-panel-minimize"
      class={cn(ghostButton(props), floatingPanelButtonClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M5 12h14" />
        </SvgIcon>
      )}
    </FloatingPanelPrimitive.Minimize>
  )
}

function FloatingPanelMaximize(props: FloatingPanelMaximizeProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <FloatingPanelPrimitive.Maximize
      data-slot="floating-panel-maximize"
      class={cn(
        ghostButton(props),
        floatingPanelButtonClassName,
        floatingPanelMaximizeClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={floatingPanelMaximizeIconClassName}>
            <rect width="18" height="18" x="3" y="3" rx="2" />
          </SvgIcon>
          <SvgIcon class={floatingPanelRestoreIconClassName}>
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </SvgIcon>
        </>
      )}
    </FloatingPanelPrimitive.Maximize>
  )
}

function FloatingPanelClose(props: FloatingPanelCloseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <FloatingPanelPrimitive.Close
      data-slot="floating-panel-close"
      class={cn(ghostButton(props), floatingPanelButtonClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
          <span class={floatingPanelCloseLabelClassName}>Close</span>
        </>
      )}
    </FloatingPanelPrimitive.Close>
  )
}

function FloatingPanelResizeHandle(props: FloatingPanelResizeHandleProps) {
  const rest = omit(props, 'class', 'position', 'children')
  return (
    <FloatingPanelPrimitive.ResizeHandle
      position={props.position}
      data-slot="floating-panel-resize-handle"
      class={cn(floatingPanelResizeHandleClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={floatingPanelResizeHandleGripClassName}>
          <path d="M21 13 13 21" />
          <path d="M21 19 19 21" />
        </SvgIcon>
      )}
    </FloatingPanelPrimitive.ResizeHandle>
  )
}

export {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
}
