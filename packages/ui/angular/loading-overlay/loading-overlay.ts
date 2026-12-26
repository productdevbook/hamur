import { Directive, computed, input } from '@angular/core'
import {
  LoadingOverlayRoot as LoadingOverlayRootPrimitive,
  LoadingOverlayContent as LoadingOverlayContentPrimitive,
  LoadingOverlayOverlay as LoadingOverlayOverlayPrimitive,
} from '@hamur/ui-angular/loading-overlay'
import {
  loadingOverlayClassName,
  loadingOverlayContentClassName,
  loadingOverlayOverlayClassName,
} from '../../styles/loading-overlay.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiLoadingOverlay]',
  hostDirectives: [
    {
      directive: LoadingOverlayRootPrimitive,
      inputs: ['loading', 'delay', 'minDuration', 'labels', 'finalFocus', 'className', 'styleFn'],
      outputs: ['blockedChange'],
    },
  ],
  host: { 'data-slot': 'loading-overlay', '[class]': 'computedClass()' },
})
class LoadingOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(loadingOverlayClassName, this.userClass()))
}

@Directive({
  selector: '[uiLoadingOverlayContent]',
  hostDirectives: [{ directive: LoadingOverlayContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'loading-overlay-content', '[class]': 'computedClass()' },
})
class LoadingOverlayContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(loadingOverlayContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiLoadingOverlayOverlay]',
  hostDirectives: [
    { directive: LoadingOverlayOverlayPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'loading-overlay-overlay', '[class]': 'computedClass()' },
})
class LoadingOverlayOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(loadingOverlayOverlayClassName, this.userClass()),
  )
}

export { LoadingOverlay, LoadingOverlayContent, LoadingOverlayOverlay }
