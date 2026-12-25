'use client'

import { Checkbox as CheckboxPrimitive } from '@hamur/ui-react/checkbox'
import { checkboxClassName, checkboxIndicatorClassName } from '../styles/checkbox.ts'
import { cn } from '../styles/utils.ts'

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className="in-data-indeterminate:hidden" d="M20 6 9 17l-5-5" />
      <path className="hidden in-data-indeterminate:block" d="M5 12h14" />
    </svg>
  )
}

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(checkboxClassName, className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className={checkboxIndicatorClassName}
      >
        <CheckIcon />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
