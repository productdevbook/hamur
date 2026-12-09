'use client'

import type * as React from 'react'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-react/clipboard'
import type { VariantProps } from 'class-variance-authority'
import {
  clipboardClassName,
  clipboardIndicatorClassName,
  clipboardIndicatorCopiedClassName,
  clipboardIndicatorCopyClassName,
  clipboardIndicatorFailedClassName,
  clipboardInputClassName,
  clipboardLabelClassName,
  clipboardTriggerClassName,
  clipboardValueClassName,
} from '../styles/clipboard.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

// No shadcn item: Base UI's component ID as slug (docs/design/log/clipboard.md, decision 57).
// One name per part; the Indicator goes inside the Trigger.

function Clipboard({ className, ...props }: ClipboardPrimitive.Root.Props) {
  return (
    <ClipboardPrimitive.Root
      data-slot="clipboard"
      className={cn(clipboardClassName, className)}
      {...props}
    />
  )
}

function ClipboardLabel({ className, ...props }: ClipboardPrimitive.Label.Props) {
  return (
    <ClipboardPrimitive.Label
      data-slot="clipboard-label"
      className={cn(clipboardLabelClassName, className)}
      {...props}
    />
  )
}

function ClipboardInput({ className, ...props }: ClipboardPrimitive.Input.Props) {
  return (
    <ClipboardPrimitive.Input
      data-slot="clipboard-input"
      className={cn(clipboardInputClassName, className)}
      {...props}
    />
  )
}

function ClipboardValue({ className, ...props }: ClipboardPrimitive.Value.Props) {
  return (
    <ClipboardPrimitive.Value
      data-slot="clipboard-value"
      className={cn(clipboardValueClassName, className)}
      {...props}
    />
  )
}

function ClipboardTrigger({
  className,
  variant = 'outline',
  size = 'icon',
  ...props
}: ClipboardPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <ClipboardPrimitive.Trigger
      data-slot="clipboard-trigger"
      className={cn(buttonVariants({ variant, size }), clipboardTriggerClassName, className)}
      {...props}
    />
  )
}

function ClipboardIndicator({ className, children, ...props }: ClipboardPrimitive.Indicator.Props) {
  return (
    <ClipboardPrimitive.Indicator
      data-slot="clipboard-indicator"
      className={cn(clipboardIndicatorClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={clipboardIndicatorCopyClassName}>
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </SvgIcon>
          <SvgIcon className={clipboardIndicatorCopiedClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon className={clipboardIndicatorFailedClassName}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </SvgIcon>
        </>
      )}
    </ClipboardPrimitive.Indicator>
  )
}

export {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
  ClipboardValue,
}
