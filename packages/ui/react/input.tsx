import type * as React from 'react'
import { Input as InputPrimitive } from '@hamur/ui-react/input'
import { inputClassName } from '../styles/input.ts'
import { cn } from '../styles/utils.ts'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(inputClassName, className)}
      {...props}
    />
  )
}

export { Input }
