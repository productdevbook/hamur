import { omit } from 'solid-js'
import { MaskedInput as MaskedInputPrimitive } from '@hamur/ui-solid/masked-input'
import type {
  MaskedInputGuideProps,
  MaskedInputInputProps,
  MaskedInputRootProps,
} from '@hamur/ui-solid/masked-input'
import {
  maskedInputClassName,
  maskedInputGuideClassName,
  maskedInputInputClassName,
} from '../styles/masked-input.ts'
import { cn } from '../styles/utils.ts'

function MaskedInput(props: MaskedInputRootProps) {
  const rest = omit(props, 'class')
  return (
    <MaskedInputPrimitive.Root
      data-slot="masked-input"
      class={cn(maskedInputClassName, props.class)}
      {...rest}
    />
  )
}

function MaskedInputInput(props: MaskedInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <MaskedInputPrimitive.Input
      data-slot="masked-input-input"
      class={cn(maskedInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function MaskedInputGuide(props: MaskedInputGuideProps) {
  const rest = omit(props, 'class')
  return (
    <MaskedInputPrimitive.Guide
      data-slot="masked-input-guide"
      class={cn(maskedInputGuideClassName, props.class)}
      {...rest}
    />
  )
}

export { MaskedInput, MaskedInputGuide, MaskedInputInput }
