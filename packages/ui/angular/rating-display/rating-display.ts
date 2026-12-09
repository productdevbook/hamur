import { Component, Directive, computed, input } from '@angular/core'
import {
  RatingDisplayItem as RatingDisplayItemPrimitive,
  RatingDisplayRoot as RatingDisplayRootPrimitive,
} from '@hamur/ui-angular/rating-display'
import {
  ratingDisplayClassName,
  ratingDisplayItemClassName,
  ratingDisplayItemFillClassName,
  ratingDisplayItemIconClassName,
} from '../../styles/rating-display.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10).

/** `<div uiRatingDisplay [value]="4.5">` around one `uiRatingDisplayItem` per star. */
@Directive({
  selector: '[uiRatingDisplay]',
  hostDirectives: [
    {
      directive: RatingDisplayRootPrimitive,
      inputs: ['value', 'max', 'labels', 'locale', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'rating-display', '[class]': 'computedClass()' },
})
class RatingDisplay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(ratingDisplayClassName, this.userClass()))
}

/**
 * `<span uiRatingDisplayItem [index]="1">`: lucide's Star twice, the outline and the filled copy
 * cut at `--rating-item-fill`, unless it has content of its own.
 */
@Component({
  selector: '[uiRatingDisplayItem]',
  hostDirectives: [
    { directive: RatingDisplayItemPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'rating-display-item', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="iconClassName"
      >
        <path
          d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"
        />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="fillClassName"
      >
        <path
          d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"
        />
      </svg>
    </ng-content>
  `,
})
class RatingDisplayItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = ratingDisplayItemIconClassName
  protected readonly fillClassName = ratingDisplayItemFillClassName
  protected readonly computedClass = computed(() =>
    cn(ratingDisplayItemClassName, this.userClass()),
  )
}

export { RatingDisplay, RatingDisplayItem }
