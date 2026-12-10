'use client'

import type * as React from 'react'
import type { VariantProps } from 'class-variance-authority'
import {
  inputGroupAddonVariants,
  inputGroupButtonVariants,
  inputGroupClassName,
  inputGroupInputClassName,
  inputGroupTextareaClassName,
  inputGroupTextClassName,
} from '../styles/input-group.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import { Input } from './input.tsx'
import { Textarea } from './textarea.tsx'

function InputGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(inputGroupClassName, className)}
      {...props}
    />
  )
}

// Unlike shadcn's, the addon does not focus the input when clicked: these files hold markup only,
// no event handlers of their own. Wrap the group in a `<label>` to get the same click target.
function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      {...props}
    />
  )
}

function InputGroupButton({
  className,
  type = 'button',
  variant = 'ghost',
  size = 'xs',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'size' | 'type'> &
  VariantProps<typeof inputGroupButtonVariants> & {
    type?: 'button' | 'submit' | 'reset'
  }) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  )
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={cn(inputGroupTextClassName, className)} {...props} />
}

function InputGroupInput({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(inputGroupInputClassName, className)}
      {...props}
    />
  )
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn(inputGroupTextareaClassName, className)}
      {...props}
    />
  )
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea,
}
