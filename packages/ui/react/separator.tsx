'use client'

import { Separator as SeparatorPrimitive } from '@hamur/ui-react/separator'
import { separatorClassName } from '../styles/separator.ts'
import { cn } from '../styles/utils.ts'

function Separator({ className, orientation = 'horizontal', ...props }: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(separatorClassName, className)}
      {...props}
    />
  )
}

export { Separator }
