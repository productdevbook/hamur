'use client'

import { FocusTrap as FocusTrapPrimitive } from '@hamur/ui-react/focus-trap'
import { focusTrapClassName } from '../styles/focus-trap.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/focus-trap.md, decision 54).
function FocusTrap({ className, ...props }: FocusTrapPrimitive.Props) {
  return (
    <FocusTrapPrimitive
      data-slot="focus-trap"
      className={cn(focusTrapClassName, className)}
      {...props}
    />
  )
}

export { FocusTrap }
