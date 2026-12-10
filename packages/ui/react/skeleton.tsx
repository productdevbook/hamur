import type * as React from 'react'
import { skeletonClassName } from '../styles/skeleton.ts'
import { cn } from '../styles/utils.ts'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="skeleton" className={cn(skeletonClassName, className)} {...props} />
}

export { Skeleton }
