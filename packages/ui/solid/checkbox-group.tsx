import { omit } from 'solid-js'
import { CheckboxGroup as CheckboxGroupPrimitive } from '@hamur/ui-solid/checkbox-group'
import type { CheckboxGroupProps } from '@hamur/ui-solid/checkbox-group'
import { checkboxGroupClassName } from '../styles/checkbox-group.ts'
import { cn } from '../styles/utils.ts'

function CheckboxGroup(props: CheckboxGroupProps) {
  const rest = omit(props, 'class')
  return (
    <CheckboxGroupPrimitive
      data-slot="checkbox-group"
      class={cn(checkboxGroupClassName, props.class)}
      {...rest}
    />
  )
}

export { CheckboxGroup }
