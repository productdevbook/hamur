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
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StoriesPrimitive.AutoplayControl
      data-slot="stories-autoplay-control"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesAutoplayControlClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function StoriesMuteButton(props: StoriesMuteButtonProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StoriesPrimitive.MuteButton
      data-slot="stories-mute-button"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesMuteButtonClassName,
        props.class,
      )}
      {...rest}
    />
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
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StoriesPrimitive.Previous
      data-slot="stories-previous"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesPreviousClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function StoriesNext(props: StoriesNextProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <StoriesPrimitive.Next
      data-slot="stories-next"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        storiesNextClassName,
        props.class,
      )}
      {...rest}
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
