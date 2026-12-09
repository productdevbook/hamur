import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { labelClassName } from '../styles/label.ts'
import { cn } from '../styles/utils.ts'

function Label(props: ComponentProps<'label'>) {
  const rest = omit(props, 'class')
  return <label data-slot="label" class={cn(labelClassName, props.class)} {...rest} />
}

export { Label }
