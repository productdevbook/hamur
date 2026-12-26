import { omit } from 'solid-js'
import { LinkCard as LinkCardPrimitive } from '@hamur/ui-solid/link-card'
import { type LinkCardRootProps, type LinkCardLinkProps } from '@hamur/ui-solid/link-card'
import { linkCardClassName, linkCardLinkClassName } from '../styles/link-card.ts'
import { cn } from '../styles/utils.ts'

function LinkCard(props: LinkCardRootProps) {
  const rest = omit(props, 'class')
  return (
    <LinkCardPrimitive.Root
      data-slot="link-card"
      class={cn(linkCardClassName, props.class)}
      {...rest}
    />
  )
}

function LinkCardLink(props: LinkCardLinkProps) {
  const rest = omit(props, 'class')
  return (
    <LinkCardPrimitive.Link
      data-slot="link-card-link"
      class={cn(linkCardLinkClassName, props.class)}
      {...rest}
    />
  )
}

export { LinkCard, LinkCardLink }
