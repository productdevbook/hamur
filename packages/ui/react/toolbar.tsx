'use client'

import { Toolbar as ToolbarPrimitive } from '@hamur/ui-react/toolbar'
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
function Toolbar({ className, ...props }: ToolbarPrimitive.Root.Props) {
  return (
    <ToolbarPrimitive.Root
      data-slot="toolbar"
      className={cn(toolbarClassName, className)}
      {...props}
    />
  )
}

function ToolbarGroup({ className, ...props }: ToolbarPrimitive.Group.Props) {
  return (
    <ToolbarPrimitive.Group
      data-slot="toolbar-group"
      className={cn(toolbarGroupClassName, className)}
      {...props}
    />
  )
}

function ToolbarButton({
  className,
  variant = 'ghost',
  size = 'sm',
  ...props
}: ToolbarPrimitive.Button.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ToolbarPrimitive.Button
      data-slot="toolbar-button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

function ToolbarLink({
  className,
  variant = 'link',
  size = 'sm',
  ...props
}: ToolbarPrimitive.Link.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ToolbarPrimitive.Link
      data-slot="toolbar-link"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

function ToolbarInput({ className, ...props }: ToolbarPrimitive.Input.Props) {
  return (
    <ToolbarPrimitive.Input
      data-slot="toolbar-input"
      className={cn(toolbarInputClassName, className)}
      {...props}
    />
  )
}

function ToolbarSeparator({ className, ...props }: ToolbarPrimitive.Separator.Props) {
  return (
    <ToolbarPrimitive.Separator
      data-slot="toolbar-separator"
      className={cn(toolbarSeparatorClassName, className)}
      {...props}
    />
  )
}

export { Toolbar, ToolbarButton, ToolbarGroup, ToolbarInput, ToolbarLink, ToolbarSeparator }
