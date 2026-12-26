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
  children,
  ...props
}: StoriesPrimitive.AutoplayControl.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.AutoplayControl
      data-slot="stories-autoplay-control"
      className={cn(buttonVariants({ variant, size }), storiesAutoplayControlClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="play"
          >
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </svg>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="pause"
          >
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </svg>
        </>
      )}
    </StoriesPrimitive.AutoplayControl>
  )
}

function StoriesMuteButton({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: StoriesPrimitive.MuteButton.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.MuteButton
      data-slot="stories-mute-button"
      className={cn(buttonVariants({ variant, size }), storiesMuteButtonClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="volume"
          >
            <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728" />
          </svg>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="muted"
          >
            <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM22 9 16 15M16 9 22 15" />
          </svg>
        </>
      )}
    </StoriesPrimitive.MuteButton>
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
  children,
  ...props
}: StoriesPrimitive.Previous.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.Previous
      data-slot="stories-previous"
      className={cn(buttonVariants({ variant, size }), storiesPreviousClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="previous"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </>
      )}
    </StoriesPrimitive.Previous>
  )
}

function StoriesNext({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: StoriesPrimitive.Next.Props & ButtonVariants) {
  return (
    <StoriesPrimitive.Next
      data-slot="stories-next"
      className={cn(buttonVariants({ variant, size }), storiesNextClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="next"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </>
      )}
    </StoriesPrimitive.Next>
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
