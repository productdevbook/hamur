'use client'

import { QrCode as QrCodePrimitive } from '@hamur/ui-react/qr-code'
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

function QrCode({ className, ...props }: QrCodePrimitive.Root.Props) {
  return (
    <QrCodePrimitive.Root
      data-slot="qr-code"
      className={cn(qrCodeClassName, className)}
      {...props}
    />
  )
}

function QrCodeFrame({ className, ...props }: QrCodePrimitive.Frame.Props) {
  return (
    <QrCodePrimitive.Frame
      data-slot="qr-code-frame"
      className={cn(qrCodeFrameClassName, className)}
      {...props}
    />
  )
}

function QrCodePattern({ className, ...props }: QrCodePrimitive.Pattern.Props) {
  return (
    <QrCodePrimitive.Pattern
      data-slot="qr-code-pattern"
      className={cn(qrCodePatternClassName, className)}
      {...props}
    />
  )
}

function QrCodeOverlay({ className, ...props }: QrCodePrimitive.Overlay.Props) {
  return (
    <QrCodePrimitive.Overlay
      data-slot="qr-code-overlay"
      className={cn(qrCodeOverlayClassName, className)}
      {...props}
    />
  )
}

function QrCodeDownloadTrigger({
  className,
  variant = 'outline',
  size = 'default',
  ...props
}: QrCodePrimitive.DownloadTrigger.Props & ButtonVariants) {
  return (
    <QrCodePrimitive.DownloadTrigger
      data-slot="qr-code-download-trigger"
      className={cn(buttonVariants({ variant, size }), qrCodeDownloadTriggerClassName, className)}
      {...props}
    />
  )
}

export { QrCode, QrCodeDownloadTrigger, QrCodeFrame, QrCodeOverlay, QrCodePattern }
