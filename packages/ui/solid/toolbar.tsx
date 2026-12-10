import { omit } from 'solid-js'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-solid/toolbar'
import type {
  ToolbarButtonProps,
  ToolbarGroupProps,
  ToolbarInputProps,
  ToolbarLinkProps,
  ToolbarRootProps,
  ToolbarSeparatorProps,
} from '@hamur/ui-solid/toolbar'
import type { VariantProps } from 'class-variance-authority'
import {
  toolbarClassName,
  toolbarGroupClassName,
  toolbarInputClassName,
  toolbarSeparatorClassName,
} from '../styles/toolbar.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

// No shadcn item: one name per Base UI part (BN-331, question 10), styled from base-vega's
// neighbours (styles/toolbar.ts). Buttons and links take `buttonVariants`, ghost and link at size
// sm by default, so a toolbar reads like a row of ghost buttons.
function Toolbar(props: ToolbarRootProps) {
  const rest = omit(props, 'class')
  return (
    <ToolbarPrimitive.Root
      data-slot="toolbar"
      class={cn(toolbarClassName, props.class)}
      {...rest}
    />
  )
}

function ToolbarGroup(props: ToolbarGroupProps) {
  const rest = omit(props, 'class')
  return (
    <ToolbarPrimitive.Group
      data-slot="toolbar-group"
      class={cn(toolbarGroupClassName, props.class)}
      {...rest}
    />
  )
}

function ToolbarButton(props: ToolbarButtonProps & VariantProps<typeof buttonVariants>) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ToolbarPrimitive.Button
      data-slot="toolbar-button"
      class={cn(
        buttonVariants({
          variant: props.variant ?? 'ghost',
          size: props.size ?? 'sm',
          class: props.class,
        }),
      )}
      {...rest}
    />
  )
}

function ToolbarLink(props: ToolbarLinkProps & VariantProps<typeof buttonVariants>) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ToolbarPrimitive.Link
      data-slot="toolbar-link"
      class={cn(
        buttonVariants({
          variant: props.variant ?? 'link',
          size: props.size ?? 'sm',
          class: props.class,
        }),
      )}
      {...rest}
    />
  )
}

function ToolbarInput(props: ToolbarInputProps) {
  const rest = omit(props, 'class')
  return (
    <ToolbarPrimitive.Input
      data-slot="toolbar-input"
      class={cn(toolbarInputClassName, props.class)}
      {...rest}
    />
  )
}

function ToolbarSeparator(props: ToolbarSeparatorProps) {
  const rest = omit(props, 'class')
  return (
    <ToolbarPrimitive.Separator
      data-slot="toolbar-separator"
      class={cn(toolbarSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

export { Toolbar, ToolbarButton, ToolbarGroup, ToolbarInput, ToolbarLink, ToolbarSeparator }
