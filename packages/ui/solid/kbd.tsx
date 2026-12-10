import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { kbdClassName, kbdGroupClassName } from '../styles/kbd.ts'
import { cn } from '../styles/utils.ts'

function Kbd(props: ComponentProps<'kbd'>) {
  const rest = omit(props, 'class')
  return <kbd data-slot="kbd" class={cn(kbdClassName, props.class)} {...rest} />
}

function KbdGroup(props: ComponentProps<'kbd'>) {
  const rest = omit(props, 'class')
  return <kbd data-slot="kbd-group" class={cn(kbdGroupClassName, props.class)} {...rest} />
}

export { Kbd, KbdGroup }
