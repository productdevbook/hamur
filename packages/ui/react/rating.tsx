'use client'

import type * as React from 'react'
import { Rating as RatingPrimitive } from '@hamur/ui-react/rating'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function StarIcon(props: React.ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </SvgIcon>
  )
}

// No shadcn item: one name per Base UI part (BN-331, question 10). The app writes one
// `RatingItem` per star, as the headless anatomy has it; each draws its star.
function Rating({ className, ...props }: RatingPrimitive.Root.Props) {
  return (
    <RatingPrimitive.Root
      data-slot="rating"
      className={cn(ratingClassName, className)}
      {...props}
    />
  )
}

function RatingItem({ className, children, ...props }: RatingPrimitive.Item.Props) {
  return (
    <RatingPrimitive.Item
      data-slot="rating-item"
      className={cn(ratingItemClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <StarIcon className={ratingItemIconClassName} />
          <StarIcon className={ratingItemFillClassName} />
        </>
      )}
    </RatingPrimitive.Item>
  )
}

function RatingClear({ className, children, ...props }: RatingPrimitive.Clear.Props) {
  return (
    <RatingPrimitive.Clear
      data-slot="rating-clear"
      className={cn(ratingClearClassName, className)}
      {...props}
    >
      {children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </RatingPrimitive.Clear>
  )
}

function RatingValue({ className, ...props }: RatingPrimitive.Value.Props) {
  return (
    <RatingPrimitive.Value
      data-slot="rating-value"
      className={cn(ratingValueClassName, className)}
      {...props}
    />
  )
}

export { Rating, RatingClear, RatingItem, RatingValue }
