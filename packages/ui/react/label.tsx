'use client'

import type * as React from 'react'
import { labelClassName } from '../styles/label.ts'
import { cn } from '../styles/utils.ts'

function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return <label data-slot="label" className={cn(labelClassName, className)} {...props} />
}

export { Label }
