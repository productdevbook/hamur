import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { Marquee as MarqueePrimitive } from '@hamur/ui-solid/marquee'
import type {
  MarqueeContentProps,
  MarqueePlayControlProps,
  MarqueeRootProps,
  MarqueeViewportProps,
} from '@hamur/ui-solid/marquee'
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

function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

function Marquee(props: MarqueeRootProps) {
  const rest = omit(props, 'class')
  return (
    <MarqueePrimitive.Root
      data-slot="marquee"
      class={cn(marqueeClassName, props.class)}
      {...rest}
    />
  )
}

function MarqueePlayControl(props: MarqueePlayControlProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <MarqueePrimitive.PlayControl
      data-slot="marquee-play-control"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        marqueePlayControlClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={marqueePlayControlPauseClassName}>
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </SvgIcon>
          <SvgIcon class={marqueePlayControlPlayClassName}>
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </SvgIcon>
        </>
      )}
    </MarqueePrimitive.PlayControl>
  )
}

function MarqueeViewport(props: MarqueeViewportProps) {
  const rest = omit(props, 'class')
  return (
    <MarqueePrimitive.Viewport
      data-slot="marquee-viewport"
      class={cn(marqueeViewportClassName, props.class)}
      {...rest}
    />
  )
}

function MarqueeContent(props: MarqueeContentProps) {
  const rest = omit(props, 'class')
  return (
    <MarqueePrimitive.Content
      data-slot="marquee-content"
      class={cn(marqueeContentClassName, props.class)}
      {...rest}
    />
  )
}

export { Marquee, MarqueeContent, MarqueePlayControl, MarqueeViewport }
