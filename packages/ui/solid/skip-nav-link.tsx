import { omit } from 'solid-js'
import { SkipNavLink as SkipNavLinkPrimitive } from '@hamur/ui-solid/skip-nav-link'
import type { SkipNavLinkProps } from '@hamur/ui-solid/skip-nav-link'
import { skipNavLinkClassName } from '../styles/skip-nav-link.ts'
import { cn } from '../styles/utils.ts'

function SkipNavLink(props: SkipNavLinkProps) {
  const rest = omit(props, 'class')
  return (
    <SkipNavLinkPrimitive
      data-slot="skip-nav-link"
      class={cn(skipNavLinkClassName, props.class)}
      {...rest}
    />
  )
}

export { SkipNavLink }
