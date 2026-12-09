import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-solid/clipboard'
import type {
  ClipboardIndicatorProps,
  ClipboardInputProps,
  ClipboardLabelProps,
  ClipboardRootProps,
  ClipboardTriggerProps,
  ClipboardValueProps,
} from '@hamur/ui-solid/clipboard'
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

// No shadcn item: Base UI's component ID as slug (docs/design/log/clipboard.md, decision 57).
// The Root's `value` is passed explicitly (`omit`'s rest type loses it).

function Clipboard(props: ClipboardRootProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <ClipboardPrimitive.Root
      value={props.value}
      data-slot="clipboard"
      class={cn(clipboardClassName, props.class)}
      {...rest}
    />
  )
}

function ClipboardLabel(props: ClipboardLabelProps) {
  const rest = omit(props, 'class')
  return (
    <ClipboardPrimitive.Label
      data-slot="clipboard-label"
      class={cn(clipboardLabelClassName, props.class)}
      {...rest}
    />
  )
}

function ClipboardInput(props: ClipboardInputProps) {
  const rest = omit(props, 'class')
  return (
    <ClipboardPrimitive.Input
      data-slot="clipboard-input"
      class={cn(clipboardInputClassName, props.class)}
      {...rest}
    />
  )
}

function ClipboardValue(props: ClipboardValueProps) {
  const rest = omit(props, 'class')
  return (
    <ClipboardPrimitive.Value
      data-slot="clipboard-value"
      class={cn(clipboardValueClassName, props.class)}
      {...rest}
    />
  )
}

function ClipboardTrigger(props: ClipboardTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <ClipboardPrimitive.Trigger
      data-slot="clipboard-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon' }),
        clipboardTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function ClipboardIndicator(props: ClipboardIndicatorProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <ClipboardPrimitive.Indicator
      data-slot="clipboard-indicator"
      class={cn(clipboardIndicatorClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={clipboardIndicatorCopyClassName}>
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </SvgIcon>
          <SvgIcon class={clipboardIndicatorCopiedClassName}>
            <path d="M20 6 9 17l-5-5" />
          </SvgIcon>
          <SvgIcon class={clipboardIndicatorFailedClassName}>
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
