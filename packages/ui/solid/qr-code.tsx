import { omit } from 'solid-js'
import { QrCode as QrCodePrimitive } from '@hamur/ui-solid/qr-code'
import type {
  QrCodeDownloadTriggerProps,
  QrCodeFrameProps,
  QrCodeOverlayProps,
  QrCodePatternProps,
  QrCodeRootProps,
} from '@hamur/ui-solid/qr-code'
import type { VariantProps } from 'class-variance-authority'
import {
  qrCodeClassName,
  qrCodeDownloadTriggerClassName,
  qrCodeFrameClassName,
  qrCodeOverlayClassName,
  qrCodePatternClassName,
} from '../styles/qr-code.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function QrCode(props: QrCodeRootProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <QrCodePrimitive.Root
      value={props.value}
      data-slot="qr-code"
      class={cn(qrCodeClassName, props.class)}
      {...rest}
    />
  )
}

function QrCodeFrame(props: QrCodeFrameProps) {
  const rest = omit(props, 'class')
  return (
    <QrCodePrimitive.Frame
      data-slot="qr-code-frame"
      class={cn(qrCodeFrameClassName, props.class)}
      {...rest}
    />
  )
}

function QrCodePattern(props: QrCodePatternProps) {
  const rest = omit(props, 'class')
  return (
    <QrCodePrimitive.Pattern
      data-slot="qr-code-pattern"
      class={cn(qrCodePatternClassName, props.class)}
      {...rest}
    />
  )
}

function QrCodeOverlay(props: QrCodeOverlayProps) {
  const rest = omit(props, 'class')
  return (
    <QrCodePrimitive.Overlay
      data-slot="qr-code-overlay"
      class={cn(qrCodeOverlayClassName, props.class)}
      {...rest}
    />
  )
}

function QrCodeDownloadTrigger(props: QrCodeDownloadTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <QrCodePrimitive.DownloadTrigger
      data-slot="qr-code-download-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'default' }),
        qrCodeDownloadTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export { QrCode, QrCodeDownloadTrigger, QrCodeFrame, QrCodeOverlay, QrCodePattern }
