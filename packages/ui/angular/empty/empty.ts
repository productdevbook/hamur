import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  emptyClassName,
  emptyContentClassName,
  emptyDescriptionClassName,
  emptyHeaderClassName,
  emptyMediaVariants,
  emptyTitleClassName,
} from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

type EmptyMediaVariants = VariantProps<typeof emptyMediaVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiEmpty]',
  host: { 'data-slot': 'empty', '[class]': 'computedClass()' },
})
class Empty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmptyHeader]',
  host: { 'data-slot': 'empty-header', '[class]': 'computedClass()' },
})
class EmptyHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emptyHeaderClassName, this.userClass()))
}

/** shadcn's slot for the media is `empty-icon`. */
@Directive({
  selector: '[uiEmptyMedia]',
  host: {
    'data-slot': 'empty-icon',
    '[attr.data-variant]': 'variant()',
    '[class]': 'computedClass()',
  },
})
class EmptyMedia {
  readonly variant = input<EmptyMediaVariants['variant']>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(emptyMediaVariants({ variant: this.variant(), className: this.userClass() })),
  )
}

@Directive({
  selector: '[uiEmptyTitle]',
  host: { 'data-slot': 'empty-title', '[class]': 'computedClass()' },
})
class EmptyTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emptyTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmptyDescription]',
  host: { 'data-slot': 'empty-description', '[class]': 'computedClass()' },
})
class EmptyDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emptyDescriptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiEmptyContent]',
  host: { 'data-slot': 'empty-content', '[class]': 'computedClass()' },
})
class EmptyContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(emptyContentClassName, this.userClass()))
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia }
