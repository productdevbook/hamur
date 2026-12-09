import { omit } from 'solid-js'
import { Radio as RadioPrimitive } from '@hamur/ui-solid/radio'
import type { RadioRootProps } from '@hamur/ui-solid/radio'
import { RadioGroup as RadioGroupPrimitive } from '@hamur/ui-solid/radio-group'
import type { RadioGroupProps } from '@hamur/ui-solid/radio-group'
import {
  radioGroupClassName,
  radioGroupIndicatorClassName,
  radioGroupIndicatorDotClassName,
  radioGroupItemClassName,
} from '../styles/radio-group.ts'
import { cn } from '../styles/utils.ts'

function RadioGroup(props: RadioGroupProps) {
  const rest = omit(props, 'class')
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      class={cn(radioGroupClassName, props.class)}
      {...rest}
    />
  )
}

function RadioGroupItem(props: RadioRootProps) {
  const rest = omit(props, 'class')
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      class={cn(radioGroupItemClassName, props.class)}
      {...rest}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-group-indicator"
        class={radioGroupIndicatorClassName}
      >
        <span class={radioGroupIndicatorDotClassName} />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
