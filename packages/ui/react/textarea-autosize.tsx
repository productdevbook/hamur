'use client'

import { TextareaAutosize as TextareaAutosizePrimitive } from '@hamur/ui-react/textarea-autosize'
import { textareaAutosizeClassName } from '../styles/textarea-autosize.ts'
import { cn } from '../styles/utils.ts'

function TextareaAutosize({ className, ...props }: TextareaAutosizePrimitive.Props) {
  return (
    <TextareaAutosizePrimitive
      data-slot="textarea-autosize"
      className={cn(textareaAutosizeClassName, className)}
      {...props}
    />
  )
}

export { TextareaAutosize }
