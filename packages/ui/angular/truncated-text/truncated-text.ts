import { Directive, computed, input } from '@angular/core'
import {
  TruncatedTextRoot as TruncatedTextRootPrimitive,
  TruncatedTextText as TruncatedTextTextPrimitive,
  TruncatedTextPortal as TruncatedTextPortalPrimitive,
  TruncatedTextPositioner as TruncatedTextPositionerPrimitive,
  TruncatedTextPopup as TruncatedTextPopupPrimitive,
  TruncatedTextArrow as TruncatedTextArrowPrimitive,
} from '@hamur/ui-angular/truncated-text'
import {
  truncatedTextTextClassName,
  truncatedTextPortalClassName,
  truncatedTextPositionerClassName,
  truncatedTextPopupClassName,
  truncatedTextArrowClassName,
} from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiTruncatedText]',
  hostDirectives: [
    {
      directive: TruncatedTextRootPrimitive,
      inputs: [
        'truncate',
        'lines',
        'endLength',
        'focusable',
        'open',
        'defaultOpen',
        'actionsRef',
        'disabled',
        'disableHoverablePopup',
        'trackCursorAxis',
      ],
      outputs: ['truncatedChange', 'openChange', 'openChangeComplete'],
    },
  ],
})
class TruncatedText {}

@Directive({
  selector: '[uiTruncatedTextText]',
  hostDirectives: [
    {
      directive: TruncatedTextTextPrimitive,
      inputs: ['text', 'delay', 'closeDelay', 'closeOnClick', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'truncated-text-text', '[class]': 'computedClass()' },
})
class TruncatedTextText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(truncatedTextTextClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTruncatedTextPortal]',
  hostDirectives: [
    {
      directive: TruncatedTextPortalPrimitive,
      inputs: ['keepMounted', 'container', 'attrs', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'truncated-text-portal', '[class]': 'computedClass()' },
})
class TruncatedTextPortal {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(truncatedTextPortalClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTruncatedTextPositioner]',
  hostDirectives: [
    {
      directive: TruncatedTextPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'truncated-text-positioner', '[class]': 'computedClass()' },
})
class TruncatedTextPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(truncatedTextPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTruncatedTextPopup]',
  hostDirectives: [{ directive: TruncatedTextPopupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'truncated-text-popup', '[class]': 'computedClass()' },
})
class TruncatedTextPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(truncatedTextPopupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTruncatedTextArrow]',
  hostDirectives: [{ directive: TruncatedTextArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'truncated-text-arrow', '[class]': 'computedClass()' },
})
class TruncatedTextArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(truncatedTextArrowClassName, this.userClass()),
  )
}

export {
  TruncatedText,
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextText,
}
