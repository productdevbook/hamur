import { omit } from 'solid-js'
import { TextareaAutosize as TextareaAutosizePrimitive } from '@hamur/ui-solid/textarea-autosize'
import type { TextareaAutosizeProps } from '@hamur/ui-solid/textarea-autosize'
import { textareaAutosizeClassName } from '../styles/textarea-autosize.ts'
import { cn } from '../styles/utils.ts'

function TextareaAutosize(props: TextareaAutosizeProps) {
  const rest = omit(props, 'class')
  return (
    <TextareaAutosizePrimitive
      data-slot="textarea-autosize"
      class={cn(textareaAutosizeClassName, props.class)}
      {...rest}
    />
  )
}

export { TextareaAutosize }
