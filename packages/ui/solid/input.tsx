import { omit } from 'solid-js'
import { Input as InputPrimitive } from '@hamur/ui-solid/input'
import { inputClassName } from '../styles/input.ts'
import { cn } from '../styles/utils.ts'

function Input(props: InputPrimitive.Props) {
  const rest = omit(props, 'class')
  return <InputPrimitive data-slot="input" class={cn(inputClassName, props.class)} {...rest} />
}

export { Input }
