'use client'

import type { VariantProps } from 'class-variance-authority'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-react/animated-image'
import {
  animatedImageClassName,
  animatedImageImageClassName,
  animatedImagePlayControlClassName,
  animatedImageStillClassName,
} from '../styles/animated-image.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function AnimatedImage({ className, ...props }: AnimatedImagePrimitive.Root.Props) {
  return (
    <AnimatedImagePrimitive.Root
      data-slot="animated-image"
      className={cn(animatedImageClassName, className)}
      {...props}
    />
  )
}

function AnimatedImagePlayControl({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: AnimatedImagePrimitive.PlayControl.Props & ButtonVariants) {
  return (
    <AnimatedImagePrimitive.PlayControl
      data-slot="animated-image-play-control"
      className={cn(
        buttonVariants({ variant, size }),
        animatedImagePlayControlClassName,
        className,
      )}
      {...props}
    />
  )
}

function AnimatedImageImage({ className, ...props }: AnimatedImagePrimitive.Image.Props) {
  return (
    <AnimatedImagePrimitive.Image
      data-slot="animated-image-image"
      className={cn(animatedImageImageClassName, className)}
      {...props}
    />
  )
}

function AnimatedImageStill({ className, ...props }: AnimatedImagePrimitive.Still.Props) {
  return (
    <AnimatedImagePrimitive.Still
      data-slot="animated-image-still"
      className={cn(animatedImageStillClassName, className)}
      {...props}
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
