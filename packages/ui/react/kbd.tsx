import type * as React from 'react'
import { kbdClassName, kbdGroupClassName } from '../styles/kbd.ts'
import { cn } from '../styles/utils.ts'

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return <kbd data-slot="kbd" className={cn(kbdClassName, className)} {...props} />
}

function KbdGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return <kbd data-slot="kbd-group" className={cn(kbdGroupClassName, className)} {...props} />
}

export { Kbd, KbdGroup }
