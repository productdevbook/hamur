'use client'

import type { VariantProps } from 'class-variance-authority'
import { Stories as StoriesPrimitive } from '@hamur/ui-react/stories'
import {
  storiesAutoplayControlClassName,
  storiesClassName,
  storiesItemClassName,
  storiesMuteButtonClassName,
  storiesNextClassName,
  storiesPreviousClassName,
  storiesProgressClassName,
  storiesProgressSegmentClassName,
  storiesViewportClassName,
} from '../styles/stories.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function Stories({ className, ...props }: StoriesPrimitive.Root.Props) {
  return (
    <StoriesPrimitive.Root
      data-slot="stories"
      className={cn(storiesClassName, className)}
      {...props}
    />
  )
}

function StoriesProgress({ className, ...props }: StoriesPrimitive.Progress.Props) {
  return (
    <StoriesPrimitive.Progress
      data-slot="stories-progress"
      className={cn(storiesProgressClassName, className)}
      {...props}
    />
  )
}

function StoriesProgressSegment({ className, ...props }: StoriesPrimitive.ProgressSegment.Props) {
  return (
    <StoriesPrimitive.ProgressSegment
      data-slot="stories-progress-segment"
      className={cn(storiesProgressSegmentClassName, className)}
      {...props}
    />
  )
}

function StoriesAutoplayControl({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: StoriesPrimitive.AutoplayControl.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.AutoplayControl
      data-slot="stories-autoplay-control"
      className={cn(buttonVariants({ variant, size }), storiesAutoplayControlClassName, className)}
      {...props}
    />
  )
}

function StoriesMuteButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: StoriesPrimitive.MuteButton.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.MuteButton
      data-slot="stories-mute-button"
      className={cn(buttonVariants({ variant, size }), storiesMuteButtonClassName, className)}
      {...props}
    />
  )
}

function StoriesViewport({ className, ...props }: StoriesPrimitive.Viewport.Props) {
  return (
    <StoriesPrimitive.Viewport
      data-slot="stories-viewport"
      className={cn(storiesViewportClassName, className)}
      {...props}
    />
  )
}

function StoriesItem({ className, ...props }: StoriesPrimitive.Item.Props) {
  return (
    <StoriesPrimitive.Item
      data-slot="stories-item"
      className={cn(storiesItemClassName, className)}
      {...props}
    />
  )
}

function StoriesPrevious({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: StoriesPrimitive.Previous.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.Previous
      data-slot="stories-previous"
      className={cn(buttonVariants({ variant, size }), storiesPreviousClassName, className)}
      {...props}
    />
  )
}

function StoriesNext({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: StoriesPrimitive.Next.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.Next
      data-slot="stories-next"
      className={cn(buttonVariants({ variant, size }), storiesNextClassName, className)}
      {...props}
    />
  )
}

export {
  Stories,
  StoriesAutoplayControl,
  StoriesItem,
  StoriesMuteButton,
  StoriesNext,
  StoriesPrevious,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesViewport,
}
