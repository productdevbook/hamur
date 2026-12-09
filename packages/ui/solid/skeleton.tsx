import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { skeletonClassName } from '../styles/skeleton.ts'
import { cn } from '../styles/utils.ts'

function Skeleton(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return <div data-slot="skeleton" class={cn(skeletonClassName, props.class)} {...rest} />
}

export { Skeleton }
