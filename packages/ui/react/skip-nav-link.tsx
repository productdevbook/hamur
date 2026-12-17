'use client'

import { SkipNavLink as SkipNavLinkPrimitive } from '@hamur/ui-react/skip-nav-link'
import { skipNavLinkClassName } from '../styles/skip-nav-link.ts'
import { cn } from '../styles/utils.ts'

function SkipNavLink({ className, ...props }: SkipNavLinkPrimitive.Props) {
  return (
    <SkipNavLinkPrimitive
      data-slot="skip-nav-link"
      className={cn(skipNavLinkClassName, className)}
      {...props}
    />
  )
}

export { SkipNavLink }
