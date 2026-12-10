import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-solid/signature-pad'
import type {
  SignaturePadClearProps,
  SignaturePadControlProps,
  SignaturePadGuideProps,
  SignaturePadRedoProps,
  SignaturePadRootProps,
  SignaturePadStrokesProps,
  SignaturePadUndoProps,
} from '@hamur/ui-solid/signature-pad'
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

// No shadcn item: one name per Base UI part (docs/design/log/signature-pad.md, decision 52).
function SignaturePad(props: SignaturePadRootProps) {
  const rest = omit(props, 'class')
  return (
    <SignaturePadPrimitive.Root
      data-slot="signature-pad"
      class={cn(signaturePadClassName, props.class)}
      {...rest}
    />
  )
}

function SignaturePadControl(props: SignaturePadControlProps) {
  const rest = omit(props, 'class')
  return (
    <SignaturePadPrimitive.Control
      data-slot="signature-pad-control"
      class={cn(signaturePadControlClassName, props.class)}
      {...rest}
    />
  )
}

function SignaturePadStrokes(props: SignaturePadStrokesProps) {
  const rest = omit(props, 'class')
  return (
    <SignaturePadPrimitive.Strokes
      data-slot="signature-pad-strokes"
      class={cn(signaturePadStrokesClassName, props.class)}
      {...rest}
    />
  )
}

function SignaturePadGuide(props: SignaturePadGuideProps) {
  const rest = omit(props, 'class')
  return (
    <SignaturePadPrimitive.Guide
      data-slot="signature-pad-guide"
      class={cn(signaturePadGuideClassName, props.class)}
      {...rest}
    />
  )
}

function SignaturePadUndo(props: SignaturePadUndoProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SignaturePadPrimitive.Undo
      data-slot="signature-pad-undo"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        signaturePadButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
        </SvgIcon>
      )}
    </SignaturePadPrimitive.Undo>
  )
}

function SignaturePadRedo(props: SignaturePadRedoProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SignaturePadPrimitive.Redo
      data-slot="signature-pad-redo"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        signaturePadButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
        </SvgIcon>
      )}
    </SignaturePadPrimitive.Redo>
  )
}

function SignaturePadClear(props: SignaturePadClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SignaturePadPrimitive.Clear
      data-slot="signature-pad-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        signaturePadButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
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
