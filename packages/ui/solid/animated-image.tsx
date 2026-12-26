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
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <AnimatedImagePrimitive.PlayControl
      data-slot="animated-image-play-control"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        animatedImagePlayControlClassName,
        props.class,
      )}
      {...rest}
    />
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

export {
  AnimatedImage,
  AnimatedImageImage,
  AnimatedImagePlayControl,
  AnimatedImageStill,
  AnimatedImagePicture,
  AnimatedImageSource,
}
