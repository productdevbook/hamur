'use client'

import { Header as HeaderPrimitive } from '@hamur/ui-react/header'
import { headerClassName, headerRowClassName } from '../styles/header.ts'
import { cn } from '../styles/utils.ts'

function Header({ className, ...props }: HeaderPrimitive.Root.Props) {
  return (
    <HeaderPrimitive.Root
      data-slot="header"
      className={
        typeof className === 'function'
          ? (state) => cn(headerClassName, className(state))
          : cn(headerClassName, className)
      }
      {...props}
    />
  )
}

function HeaderRow({ className, ...props }: HeaderPrimitive.Row.Props) {
  return (
    <HeaderPrimitive.Row
      data-slot="header-row"
      className={
        typeof className === 'function'
          ? (state) => cn(headerRowClassName, className(state))
          : cn(headerRowClassName, className)
      }
      {...props}
    />
  )
}

export { Header, HeaderRow }
