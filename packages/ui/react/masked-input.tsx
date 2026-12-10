'use client'

import { MaskedInput as MaskedInputPrimitive } from '@hamur/ui-react/masked-input'
import {
  maskedInputClassName,
  maskedInputGuideClassName,
  maskedInputInputClassName,
} from '../styles/masked-input.ts'
import { cn } from '../styles/utils.ts'

function MaskedInput({ className, ...props }: MaskedInputPrimitive.Root.Props) {
  return (
    <MaskedInputPrimitive.Root
      data-slot="masked-input"
      className={cn(maskedInputClassName, className)}
      {...props}
    />
  )
}

function MaskedInputInput({ className, ...props }: MaskedInputPrimitive.Input.Props) {
  return (
    <MaskedInputPrimitive.Input
      data-slot="masked-input-input"
      className={cn(maskedInputInputClassName, className)}
      {...props}
    />
  )
}

function MaskedInputGuide({ className, ...props }: MaskedInputPrimitive.Guide.Props) {
  return (
    <MaskedInputPrimitive.Guide
      data-slot="masked-input-guide"
      className={cn(maskedInputGuideClassName, className)}
      {...props}
    />
  )
}

export { MaskedInput, MaskedInputGuide, MaskedInputInput }
