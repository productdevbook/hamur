import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { textareaClassName } from '../styles/textarea.ts'
import { cn } from '../styles/utils.ts'

function Textarea(props: ComponentProps<'textarea'>) {
  const rest = omit(props, 'class')
  return <textarea data-slot="textarea" class={cn(textareaClassName, props.class)} {...rest} />
}

export { Textarea }
