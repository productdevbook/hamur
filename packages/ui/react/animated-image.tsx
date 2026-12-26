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
  children,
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
    </AnimatedImagePrimitive.PlayControl>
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

export { AnimatedImage, AnimatedImageImage, AnimatedImagePlayControl, AnimatedImageStill }
