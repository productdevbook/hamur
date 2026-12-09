import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Rating as RatingPrimitive } from '@hamur/ui-solid/rating'
import type {
  RatingClearProps,
  RatingItemProps,
  RatingRootProps,
  RatingValueProps,
} from '@hamur/ui-solid/rating'
import {
  ratingClassName,
  ratingClearClassName,
  ratingItemClassName,
  ratingItemFillClassName,
  ratingItemIconClassName,
  ratingValueClassName,
} from '../styles/rating.ts'
import { cn } from '../styles/utils.ts'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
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
    />
  )
}

function StarIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </SvgIcon>
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes one
// `RatingItem` per star, as the headless anatomy has it; each draws its star. `value` is passed
// explicitly (`omit`'s rest type loses it).
function Rating(props: RatingRootProps) {
  const rest = omit(props, 'class')
  return (
    <RatingPrimitive.Root data-slot="rating" class={cn(ratingClassName, props.class)} {...rest} />
  )
}

function RatingItem(props: RatingItemProps) {
  const rest = omit(props, 'class', 'children', 'value')
  return (
    <RatingPrimitive.Item
      value={props.value}
      data-slot="rating-item"
      class={cn(ratingItemClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <>
          <StarIcon class={ratingItemIconClassName} />
          <StarIcon class={ratingItemFillClassName} />
        </>
      )}
    </RatingPrimitive.Item>
  )
}

function RatingClear(props: RatingClearProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <RatingPrimitive.Clear
      data-slot="rating-clear"
      class={cn(ratingClearClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </RatingPrimitive.Clear>
  )
}

function RatingValue(props: RatingValueProps) {
  const rest = omit(props, 'class')
  return (
    <RatingPrimitive.Value
      data-slot="rating-value"
      class={cn(ratingValueClassName, props.class)}
      {...rest}
    />
  )
}

export { Rating, RatingClear, RatingItem, RatingValue }
