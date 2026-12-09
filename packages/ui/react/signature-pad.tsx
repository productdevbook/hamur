'use client'

import type * as React from 'react'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-react/signature-pad'
import type { VariantProps } from 'class-variance-authority'
import {
  signaturePadButtonClassName,
  signaturePadClassName,
  signaturePadControlClassName,
  signaturePadGuideClassName,
  signaturePadStrokesClassName,
} from '../styles/signature-pad.ts'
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

// No shadcn item: one name per Base UI part (docs/design/log/signature-pad.md, decision 52).
function SignaturePad({ className, ...props }: SignaturePadPrimitive.Root.Props) {
  return (
    <SignaturePadPrimitive.Root
      data-slot="signature-pad"
      className={cn(signaturePadClassName, className)}
      {...props}
    />
  )
}

function SignaturePadControl({ className, ...props }: SignaturePadPrimitive.Control.Props) {
  return (
    <SignaturePadPrimitive.Control
      data-slot="signature-pad-control"
      className={cn(signaturePadControlClassName, className)}
      {...props}
    />
  )
}

function SignaturePadStrokes({ className, ...props }: SignaturePadPrimitive.Strokes.Props) {
  return (
    <SignaturePadPrimitive.Strokes
      data-slot="signature-pad-strokes"
      className={cn(signaturePadStrokesClassName, className)}
      {...props}
    />
  )
}

function SignaturePadGuide({ className, ...props }: SignaturePadPrimitive.Guide.Props) {
  return (
    <SignaturePadPrimitive.Guide
      data-slot="signature-pad-guide"
      className={cn(signaturePadGuideClassName, className)}
      {...props}
    />
  )
}

function SignaturePadUndo({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: SignaturePadPrimitive.Undo.Props & ButtonVariants) {
  return (
    <SignaturePadPrimitive.Undo
      data-slot="signature-pad-undo"
      className={cn(buttonVariants({ variant, size }), signaturePadButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
        </SvgIcon>
      )}
    </SignaturePadPrimitive.Undo>
  )
}

function SignaturePadRedo({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: SignaturePadPrimitive.Redo.Props & ButtonVariants) {
  return (
    <SignaturePadPrimitive.Redo
      data-slot="signature-pad-redo"
      className={cn(buttonVariants({ variant, size }), signaturePadButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
        </SvgIcon>
      )}
    </SignaturePadPrimitive.Redo>
  )
}

function SignaturePadClear({
  className,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  ...props
}: SignaturePadPrimitive.Clear.Props & ButtonVariants) {
  return (
    <SignaturePadPrimitive.Clear
      data-slot="signature-pad-clear"
      className={cn(buttonVariants({ variant, size }), signaturePadButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21" />
          <path d="m5.082 11.09 8.828 8.828" />
        </SvgIcon>
      )}
    </SignaturePadPrimitive.Clear>
  )
}

export {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
}
