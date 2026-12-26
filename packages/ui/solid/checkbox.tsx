import { omit } from 'solid-js'
import { Checkbox as CheckboxPrimitive } from '@hamur/ui-solid/checkbox'
import type { CheckboxRootProps } from '@hamur/ui-solid/checkbox'
import {
  checkboxCheckClassName,
  checkboxClassName,
  checkboxDashClassName,
  checkboxIndicatorClassName,
} from '../styles/checkbox.ts'
import { cn } from '../styles/utils.ts'

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path class={checkboxCheckClassName} d="M20 6 9 17l-5-5" />
      <path class={checkboxDashClassName} d="M5 12h14" />
    </svg>
  )
}

function Checkbox(props: CheckboxRootProps) {
  const rest = omit(props, 'class')
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      class={cn(checkboxClassName, props.class)}
      {...rest}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        class={checkboxIndicatorClassName}
      >
        <CheckIcon />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
