'use client'

import { Toggle as TogglePrimitive } from '@hamur/ui-react/toggle'
import type { VariantProps } from 'class-variance-authority'
import { toggleVariants } from '../styles/toggle.ts'
import { cn } from '../styles/utils.ts'

function Toggle({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
