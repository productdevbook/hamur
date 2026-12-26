import { Component, Directive, computed, input } from '@angular/core'
import {
  RatingClear as RatingClearPrimitive,
  RatingItem as RatingItemPrimitive,
  RatingRoot as RatingRootPrimitive,
  RatingValue as RatingValuePrimitive,
} from '@hamur/ui-angular/rating'
import {
  ratingClassName,
  ratingClearClassName,
  ratingItemClassName,
  ratingItemFillClassName,
  ratingItemIconClassName,
  ratingValueClassName,
} from '../../styles/rating.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10).

/**
 * `<div uiRating aria-label="Rating" [defaultValue]="3">` around one `uiRatingItem` per star, as
 * the headless anatomy has it.
 */
@Directive({
  selector: '[uiRating]',
  hostDirectives: [
    {
      directive: RatingRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'max',
        'step',
        'min',
        'disabled',
        'readOnly',
        'required',
        'allowClear',
        'previewOnHover',
        'loopFocus',
        'orientation',
        'labels',
        'locale',
        'name',
        'form',
        'id',
        'inputRef',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange', 'previewValueChange'],
    },
  ],
  host: { 'data-slot': 'rating', '[class]': 'computedClass()' },
})
class Rating {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(ratingClassName, this.userClass()))
}

/**
 * `<span uiRatingItem [value]="1">`: lucide's Star twice, the outline and the filled copy cut at
 * `--rating-item-fill`, unless it has content of its own.
 */
@Component({
  selector: '[uiRatingItem]',
  hostDirectives: [
    {
      directive: RatingItemPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'rating-item', '[class]': 'computedClass()' },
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
class RatingItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = ratingItemIconClassName
  protected readonly fillClassName = ratingItemFillClassName
  protected readonly computedClass = computed(() => cn(ratingItemClassName, this.userClass()))
}

/** `<button uiRatingClear>`: lucide's X unless it has content of its own. */
@Component({
  selector: '[uiRatingClear]',
  hostDirectives: [
    {
      directive: RatingClearPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'rating-clear', '[class]': 'computedClass()' },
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
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class RatingClear {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(ratingClearClassName, this.userClass()))
}

/** `<span uiRatingValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiRatingValue]',
  hostDirectives: [
    { directive: RatingValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'rating-value', '[class]': 'computedClass()' },
})
class RatingValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(ratingValueClassName, this.userClass()))
}

export { Rating, RatingClear, RatingItem, RatingValue }
