import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import type { VariantProps } from 'class-variance-authority'
import {
  inputGroupAddonVariants,
  inputGroupButtonVariants,
  inputGroupClassName,
  inputGroupInputClassName,
  inputGroupTextareaClassName,
  inputGroupTextClassName,
} from '../styles/input-group.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import { Input } from './input.tsx'
import { Textarea } from './textarea.tsx'

function InputGroup(props: ComponentProps<'div'>) {
  const rest = omit(props, 'class')
  return (
    <div
      data-slot="input-group"
      role="group"
      class={cn(inputGroupClassName, props.class)}
      {...rest}
    />
  )
}

// Unlike shadcn's, the addon does not focus the input when clicked: these files hold markup only,
// no event handlers of their own. Wrap the group in a `<label>` to get the same click target.
function InputGroupAddon(
  props: ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>,
) {
  const rest = omit(props, 'class', 'align')
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={props.align ?? 'inline-start'}
      class={cn(inputGroupAddonVariants({ align: props.align ?? 'inline-start' }), props.class)}
      {...rest}
    />
  )
}

function InputGroupButton(
  props: Omit<ComponentProps<typeof Button>, 'size' | 'type'> &
    VariantProps<typeof inputGroupButtonVariants> & {
      type?: 'button' | 'submit' | 'reset'
    },
) {
  const rest = omit(props, 'class', 'type', 'variant', 'size')
  return (
    <Button
      type={props.type ?? 'button'}
      data-size={props.size ?? 'xs'}
      variant={props.variant ?? 'ghost'}
      class={cn(inputGroupButtonVariants({ size: props.size ?? 'xs' }), props.class)}
      {...rest}
    />
  )
}

function InputGroupText(props: ComponentProps<'span'>) {
  const rest = omit(props, 'class')
  return <span class={cn(inputGroupTextClassName, props.class)} {...rest} />
}

function InputGroupInput(props: ComponentProps<typeof Input>) {
  const rest = omit(props, 'class')
  return (
    <Input
      data-slot="input-group-control"
      class={cn(inputGroupInputClassName, props.class)}
      {...rest}
    />
  )
}

function InputGroupTextarea(props: ComponentProps<'textarea'>) {
  const rest = omit(props, 'class')
  return (
    <Textarea
      data-slot="input-group-control"
      class={cn(inputGroupTextareaClassName, props.class)}
      {...rest}
    />
  )
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea,
}
