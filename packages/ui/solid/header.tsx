import { omit } from 'solid-js'
import { Header as HeaderPrimitive } from '@hamur/ui-solid/header'
import { type HeaderRootProps, type HeaderRowProps } from '@hamur/ui-solid/header'
import { headerClassName, headerRowClassName } from '../styles/header.ts'
import { cn } from '../styles/utils.ts'

function Header(props: HeaderRootProps) {
  const rest = omit(props, 'class')
  return (
    <HeaderPrimitive.Root data-slot="header" class={cn(headerClassName, props.class)} {...rest} />
  )
}

function HeaderRow(props: HeaderRowProps) {
  const rest = omit(props, 'class')
  return (
    <HeaderPrimitive.Row
      data-slot="header-row"
      class={cn(headerRowClassName, props.class)}
      {...rest}
    />
  )
}

export { Header, HeaderRow }
