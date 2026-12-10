import { Directive, computed, input, numberAttribute } from '@angular/core'
import { aspectRatioClassName } from '../../styles/aspect-ratio.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiAspectRatio [ratio]="16 / 9">`; `ratio` is written to `--ratio`. */
@Directive({
  selector: '[uiAspectRatio]',
  host: {
    'data-slot': 'aspect-ratio',
    '[style.--ratio]': 'ratio()',
    '[class]': 'computedClass()',
  },
})
class AspectRatio {
  readonly ratio = input.required({ transform: numberAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(aspectRatioClassName, this.userClass()))
}

export { AspectRatio }
