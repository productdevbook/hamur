'use client'

import { Radio as RadioPrimitive } from '@hamur/ui-react/radio'
import { RadioGroup as RadioGroupPrimitive } from '@hamur/ui-react/radio-group'
import {
  radioGroupClassName,
  radioGroupIndicatorClassName,
  radioGroupIndicatorDotClassName,
  radioGroupItemClassName,
} from '../styles/radio-group.ts'
import { cn } from '../styles/utils.ts'

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn(radioGroupClassName, className)}
      {...props}
    />
  )
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(radioGroupItemClassName, className)}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        className={radioGroupIndicatorClassName}
      >
        <span className={radioGroupIndicatorDotClassName} />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
