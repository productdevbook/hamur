'use client'

import { CheckboxGroup as CheckboxGroupPrimitive } from '@hamur/ui-react/checkbox-group'
import { checkboxGroupClassName } from '../styles/checkbox-group.ts'
import { cn } from '../styles/utils.ts'

function CheckboxGroup({ className, ...props }: CheckboxGroupPrimitive.Props) {
  return (
    <CheckboxGroupPrimitive
      data-slot="checkbox-group"
      className={cn(checkboxGroupClassName, className)}
      {...props}
    />
  )
}

export { CheckboxGroup }
