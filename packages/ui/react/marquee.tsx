'use client'

import type * as React from 'react'
import { Marquee as MarqueePrimitive } from '@hamur/ui-react/marquee'
import type { VariantProps } from 'class-variance-authority'
import {
  marqueeClassName,
  marqueeContentClassName,
  marqueePlayControlClassName,
  marqueePlayControlPauseClassName,
  marqueePlayControlPlayClassName,
  marqueeViewportClassName,
} from '../styles/marquee.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

function Marquee({ className, ...props }: MarqueePrimitive.Root.Props) {
  return (
    <MarqueePrimitive.Root
      data-slot="marquee"
      className={cn(marqueeClassName, className)}
      {...props}
    />
  )
}

function MarqueePlayControl({
  className,
  variant = 'outline',
  size = 'icon-sm',
  children,
  ...props
}: MarqueePrimitive.PlayControl.Props & ButtonVariants) {
  return (
    <MarqueePrimitive.PlayControl
      data-slot="marquee-play-control"
      className={cn(buttonVariants({ variant, size }), marqueePlayControlClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <SvgIcon className={marqueePlayControlPauseClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
          <SvgIcon className={marqueePlayControlPlayClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
        </>
      )}
    </MarqueePrimitive.PlayControl>
  )
}

function MarqueeViewport({ className, ...props }: MarqueePrimitive.Viewport.Props) {
  return (
    <MarqueePrimitive.Viewport
      data-slot="marquee-viewport"
      className={cn(marqueeViewportClassName, className)}
      {...props}
    />
  )
}

function MarqueeContent({ className, ...props }: MarqueePrimitive.Content.Props) {
  return (
    <MarqueePrimitive.Content
      data-slot="marquee-content"
      className={cn(marqueeContentClassName, className)}
      {...props}
    />
  )
}

export { Marquee, MarqueeContent, MarqueePlayControl, MarqueeViewport }
