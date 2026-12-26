import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-solid/animated-image'
import type {
  AnimatedImageImageProps,
  AnimatedImagePlayControlProps,
  AnimatedImageRootProps,
  AnimatedImageStillProps,
} from '@hamur/ui-solid/animated-image'
import {
  animatedImageClassName,
  animatedImageImageClassName,
  animatedImagePlayControlClassName,
  animatedImageStillClassName,
} from '../styles/animated-image.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function AnimatedImage(props: AnimatedImageRootProps) {
  const rest = omit(props, 'class')
  return (
    <AnimatedImagePrimitive.Root
      data-slot="animated-image"
      class={cn(animatedImageClassName, props.class)}
      {...rest}
    />
  )
}

function AnimatedImagePlayControl(props: AnimatedImagePlayControlProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <AnimatedImagePrimitive.PlayControl
      data-slot="animated-image-play-control"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        animatedImagePlayControlClassName,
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
    </AnimatedImagePrimitive.PlayControl>
  )
}

function AnimatedImageImage(props: AnimatedImageImageProps) {
  const rest = omit(props, 'class')
  return (
    <AnimatedImagePrimitive.Image
      data-slot="animated-image-image"
      class={cn(animatedImageImageClassName, props.class)}
      {...rest}
    />
  )
}

function AnimatedImageStill(props: AnimatedImageStillProps) {
  const rest = omit(props, 'class')
  return (
    <AnimatedImagePrimitive.Still
      data-slot="animated-image-still"
      class={cn(animatedImageStillClassName, props.class)}
      {...rest}
    />
  )
}

export { AnimatedImage, AnimatedImageImage, AnimatedImagePlayControl, AnimatedImageStill }
