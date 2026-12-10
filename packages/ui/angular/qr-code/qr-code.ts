import { Directive, computed, input } from '@angular/core'
import {
  QrCodeDownloadTrigger as QrCodeDownloadTriggerPrimitive,
  QrCodeFrame as QrCodeFramePrimitive,
  QrCodeOverlay as QrCodeOverlayPrimitive,
  QrCodePattern as QrCodePatternPrimitive,
  QrCodeRoot as QrCodeRootPrimitive,
} from '@hamur/ui-angular/qr-code'
import type { VariantProps } from 'class-variance-authority'
import {
  qrCodeClassName,
  qrCodeDownloadTriggerClassName,
  qrCodeFrameClassName,
  qrCodeOverlayClassName,
  qrCodePatternClassName,
} from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

/** `<div uiQrCode [value]="link">` around a Frame, an Overlay and a DownloadTrigger. */
@Directive({
  selector: '[uiQrCode]',
  hostDirectives: [
    {
      directive: QrCodeRootPrimitive,
      inputs: [
        'value',
        'errorCorrection',
        'boostErrorCorrection',
        'quietZone',
        'minVersion',
        'labels',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'qr-code', '[class]': 'computedClass()' },
})
class QrCode {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(qrCodeClassName, this.userClass()))
}

/** `<svg uiQrCodeFrame>` around a `<path uiQrCodePattern />`. */
@Directive({
  selector: '[uiQrCodeFrame]',
  hostDirectives: [
    {
      directive: QrCodeFramePrimitive,
      inputs: ['aria-label', 'aria-labelledby', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'qr-code-frame', '[class]': 'computedClass()' },
})
class QrCodeFrame {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(qrCodeFrameClassName, this.userClass()))
}

/** `<path uiQrCodePattern />`: the dark modules, in the Frame. */
@Directive({
  selector: '[uiQrCodePattern]',
  hostDirectives: [{ directive: QrCodePatternPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'qr-code-pattern', '[class]': 'computedClass()' },
})
class QrCodePattern {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(qrCodePatternClassName, this.userClass()))
}

/** `<div uiQrCodeOverlay>`: a logo centred over the Frame. */
@Directive({
  selector: '[uiQrCodeOverlay]',
  hostDirectives: [{ directive: QrCodeOverlayPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'qr-code-overlay', '[class]': 'computedClass()' },
})
class QrCodeOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(qrCodeOverlayClassName, this.userClass()))
}

/** `<button uiQrCodeDownloadTrigger>`: an outline button that saves the code as PNG or SVG. */
@Directive({
  selector: '[uiQrCodeDownloadTrigger]',
  hostDirectives: [
    {
      directive: QrCodeDownloadTriggerPrimitive,
      inputs: [
        'fileName',
        'type',
        'scale',
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'qr-code-download-trigger', '[class]': 'computedClass()' },
})
class QrCodeDownloadTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      qrCodeDownloadTriggerClassName,
      this.userClass(),
    ),
  )
}

export { QrCode, QrCodeDownloadTrigger, QrCodeFrame, QrCodeOverlay, QrCodePattern }
