import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { Stories as StoriesPrimitive } from '@hamur/ui-solid/stories'
import type {
  StoriesAutoplayControlProps,
  StoriesItemProps,
  StoriesMuteButtonProps,
  StoriesNextProps,
  StoriesPreviousProps,
  StoriesProgressProps,
  StoriesProgressSegmentProps,
  StoriesRootProps,
  StoriesViewportProps,
} from '@hamur/ui-solid/stories'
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

function Stories(props: StoriesRootProps) {
  const rest = omit(props, 'class')
  return (
    <StoriesPrimitive.Root
      data-slot="stories"
      class={cn(storiesClassName, props.class)}
      {...rest}
    />
  )
}

function StoriesProgress(props: StoriesProgressProps) {
  const rest = omit(props, 'class')
  return (
    <StoriesPrimitive.Progress
      data-slot="stories-progress"
      class={cn(storiesProgressClassName, props.class)}
      {...rest}
    />
  )
}

function StoriesProgressSegment(props: StoriesProgressSegmentProps) {
  const rest = omit(props, 'class')
  return (
    <StoriesPrimitive.ProgressSegment
      data-slot="stories-progress-segment"
      class={cn(storiesProgressSegmentClassName, props.class)}
      {...rest}
    />
  )
}

function StoriesAutoplayControl(props: StoriesAutoplayControlProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <StoriesPrimitive.AutoplayControl
      data-slot="stories-autoplay-control"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesAutoplayControlClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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

function StoriesMuteButton(props: StoriesMuteButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <StoriesPrimitive.MuteButton
      data-slot="stories-mute-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesMuteButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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

function StoriesViewport(props: StoriesViewportProps) {
  const rest = omit(props, 'class')
  return (
    <StoriesPrimitive.Viewport
      data-slot="stories-viewport"
      class={cn(storiesViewportClassName, props.class)}
      {...rest}
    />
  )
}

function StoriesItem(props: StoriesItemProps) {
  const rest = omit(props, 'class')
  return (
    <StoriesPrimitive.Item
      data-slot="stories-item"
      class={cn(storiesItemClassName, props.class)}
      {...rest}
    />
  )
}

function StoriesPrevious(props: StoriesPreviousProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <StoriesPrimitive.Previous
      data-slot="stories-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesPreviousClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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

function StoriesNext(props: StoriesNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <StoriesPrimitive.Next
      data-slot="stories-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesNextClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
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
