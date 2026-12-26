'use client'

import { LinkCard as LinkCardPrimitive } from '@hamur/ui-react/link-card'
import { linkCardClassName, linkCardLinkClassName } from '../styles/link-card.ts'
import { cn } from '../styles/utils.ts'

function LinkCard({ className, ...props }: LinkCardPrimitive.Root.Props) {
  return (
    <LinkCardPrimitive.Root
      data-slot="link-card"
      className={
        typeof className === 'function'
          ? (state) => cn(linkCardClassName, className(state))
          : cn(linkCardClassName, className)
      }
      {...props}
    />
  )
}

function LinkCardLink({ className, ...props }: LinkCardPrimitive.Link.Props) {
  return (
    <LinkCardPrimitive.Link
      data-slot="link-card-link"
      className={
        typeof className === 'function'
          ? (state) => cn(linkCardLinkClassName, className(state))
          : cn(linkCardLinkClassName, className)
      }
      {...props}
    />
  )
}

export { LinkCard, LinkCardLink }
