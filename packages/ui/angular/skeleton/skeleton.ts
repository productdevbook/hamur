import { Directive, computed, input } from '@angular/core'
import { skeletonClassName } from '../../styles/skeleton.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiSkeleton]',
  host: { 'data-slot': 'skeleton', '[class]': 'computedClass()' },
})
class Skeleton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(skeletonClassName, this.userClass()))
}

export { Skeleton }
