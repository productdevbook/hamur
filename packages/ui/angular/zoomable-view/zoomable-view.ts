import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  ZoomableViewRoot as ZoomableViewRootPrimitive,
  ZoomableViewViewport as ZoomableViewViewportPrimitive,
  ZoomableViewContent as ZoomableViewContentPrimitive,
  ZoomableViewZoomOut as ZoomableViewZoomOutPrimitive,
  ZoomableViewValue as ZoomableViewValuePrimitive,
  ZoomableViewZoomIn as ZoomableViewZoomInPrimitive,
  ZoomableViewReset as ZoomableViewResetPrimitive,
  ZoomableViewPan as ZoomableViewPanPrimitive,
} from '@hamur/ui-angular/zoomable-view'
import {
  zoomableViewClassName,
  zoomableViewContentClassName,
  zoomableViewPanClassName,
  zoomableViewResetClassName,
  zoomableViewValueClassName,
  zoomableViewViewportClassName,
  zoomableViewZoomInClassName,
  zoomableViewZoomOutClassName,
} from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiZoomableView]',
  hostDirectives: [
    {
      directive: ZoomableViewRootPrimitive,
      inputs: [
        'zoom',
        'defaultZoom',
        'minZoom',
        'maxZoom',
        'zoomStep',
        'wheelZoom',
        'pinchZoom',
        'doubleTapZoom',
        'disabled',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['zoomChange', 'panChange'],
    },
  ],
  host: { 'data-slot': 'zoomable-view', '[class]': 'computedClass()' },
})
class ZoomableView {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(zoomableViewClassName, this.userClass()))
}

@Directive({
  selector: '[uiZoomableViewViewport]',
  hostDirectives: [
    { directive: ZoomableViewViewportPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'zoomable-view-viewport', '[class]': 'computedClass()' },
})
class ZoomableViewViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(zoomableViewViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiZoomableViewContent]',
  hostDirectives: [{ directive: ZoomableViewContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'zoomable-view-content', '[class]': 'computedClass()' },
})
class ZoomableViewContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(zoomableViewContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiZoomableViewZoomOut]',
  hostDirectives: [
    {
      directive: ZoomableViewZoomOutPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'zoomable-view-zoom-out', '[class]': 'computedClass()' },
})
class ZoomableViewZoomOut {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      zoomableViewZoomOutClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiZoomableViewValue]',
  hostDirectives: [{ directive: ZoomableViewValuePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'zoomable-view-value', '[class]': 'computedClass()' },
})
class ZoomableViewValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(zoomableViewValueClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiZoomableViewZoomIn]',
  hostDirectives: [
    {
      directive: ZoomableViewZoomInPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'zoomable-view-zoom-in', '[class]': 'computedClass()' },
})
class ZoomableViewZoomIn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      zoomableViewZoomInClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiZoomableViewReset]',
  hostDirectives: [
    {
      directive: ZoomableViewResetPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'zoomable-view-reset', '[class]': 'computedClass()' },
})
class ZoomableViewReset {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      zoomableViewResetClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiZoomableViewPan]',
  hostDirectives: [
    {
      directive: ZoomableViewPanPrimitive,
      inputs: ['disabled', 'nativeButton', 'direction', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'zoomable-view-pan', '[class]': 'computedClass()' },
})
class ZoomableViewPan {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      zoomableViewPanClassName,
      this.userClass(),
    ),
  )
}

export {
  ZoomableView,
  ZoomableViewContent,
  ZoomableViewPan,
  ZoomableViewReset,
  ZoomableViewValue,
  ZoomableViewViewport,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
}
