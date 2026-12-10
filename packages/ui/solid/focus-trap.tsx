import { omit } from 'solid-js'
import { FocusTrap as FocusTrapPrimitive } from '@hamur/ui-solid/focus-trap'
import type { FocusTrapProps } from '@hamur/ui-solid/focus-trap'
import { focusTrapClassName } from '../styles/focus-trap.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/focus-trap.md, decision 54).
function FocusTrap(props: FocusTrapProps) {
  const rest = omit(props, 'class')
  return (
    <FocusTrapPrimitive
      data-slot="focus-trap"
      class={cn(focusTrapClassName, props.class)}
      {...rest}
    />
  )
}

export { FocusTrap }
