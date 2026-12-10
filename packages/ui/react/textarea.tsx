import type * as React from 'react'
import { textareaClassName } from '../styles/textarea.ts'
import { cn } from '../styles/utils.ts'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn(textareaClassName, className)} {...props} />
}

export { Textarea }
