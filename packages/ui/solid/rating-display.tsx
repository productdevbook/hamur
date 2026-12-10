import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { RatingDisplay as RatingDisplayPrimitive } from '@hamur/ui-solid/rating-display'
import type { RatingDisplayItemProps, RatingDisplayRootProps } from '@hamur/ui-solid/rating-display'
import {
  ratingDisplayClassName,
  ratingDisplayItemClassName,
  ratingDisplayItemFillClassName,
  ratingDisplayItemIconClassName,
} from '../styles/rating-display.ts'
import { cn } from '../styles/utils.ts'

// lucide's Star, inline and hidden from assistive technology (10 · As built, BN-309).
function StarIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </svg>
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes one
// `RatingDisplayItem` per star; each draws its star. `value` and `index` are passed explicitly
// (`omit`'s rest type loses them).
function RatingDisplay(props: RatingDisplayRootProps) {
  const rest = omit(props, 'class', 'value')
  return (
    <RatingDisplayPrimitive.Root
      value={props.value}
      data-slot="rating-display"
      class={cn(ratingDisplayClassName, props.class)}
      {...rest}
    />
  )
}

function RatingDisplayItem(props: RatingDisplayItemProps) {
  const rest = omit(props, 'class', 'children', 'index')
  return (
    <RatingDisplayPrimitive.Item
      index={props.index}
      data-slot="rating-display-item"
      class={cn(ratingDisplayItemClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <StarIcon class={ratingDisplayItemIconClassName} />
          <StarIcon class={ratingDisplayItemFillClassName} />
        </>
      )}
    </RatingDisplayPrimitive.Item>
  )
}

export { RatingDisplay, RatingDisplayItem }
