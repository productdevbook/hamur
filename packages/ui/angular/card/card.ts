import { Directive, computed, input } from '@angular/core'
import {
  cardActionClassName,
  cardClassName,
  cardContentClassName,
  cardDescriptionClassName,
  cardFooterClassName,
  cardHeaderClassName,
  cardTitleClassName,
} from '../../styles/card.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiCard size="sm">`; `size` is written to `data-size`, which the classes read. */
@Directive({
  selector: '[uiCard]',
  host: { 'data-slot': 'card', '[attr.data-size]': 'size()', '[class]': 'computedClass()' },
})
class Card {
  readonly size = input<'default' | 'sm'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardHeader]',
  host: { 'data-slot': 'card-header', '[class]': 'computedClass()' },
})
class CardHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardTitle]',
  host: { 'data-slot': 'card-title', '[class]': 'computedClass()' },
})
class CardTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardDescription]',
  host: { 'data-slot': 'card-description', '[class]': 'computedClass()' },
})
class CardDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardDescriptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardAction]',
  host: { 'data-slot': 'card-action', '[class]': 'computedClass()' },
})
class CardAction {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardActionClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardContent]',
  host: { 'data-slot': 'card-content', '[class]': 'computedClass()' },
})
class CardContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardContentClassName, this.userClass()))
}

@Directive({
  selector: '[uiCardFooter]',
  host: { 'data-slot': 'card-footer', '[class]': 'computedClass()' },
})
class CardFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cardFooterClassName, this.userClass()))
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent }
