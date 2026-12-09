import type * as React from 'react'
import { aspectRatioClassName } from '../styles/aspect-ratio.ts'
import { cn } from '../styles/utils.ts'

function AspectRatio({
  ratio,
  className,
  ...props
}: React.ComponentProps<'div'> & { ratio: number }) {
  return (
    <div
      data-slot="aspect-ratio"
      style={
        {
          '--ratio': ratio,
        } as React.CSSProperties
      }
      className={cn(aspectRatioClassName, className)}
      {...props}
    />
  )
}

export { AspectRatio }
