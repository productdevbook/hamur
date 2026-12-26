import { omit } from 'solid-js'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-solid/save-bar'
import {
  type SaveBarBarProps,
  type SaveBarStatusProps,
  type SaveBarSaveProps,
  type SaveBarDiscardProps,
} from '@hamur/ui-solid/save-bar'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../styles/save-bar.ts'
import { cn } from '../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

const SaveBar = SaveBarPrimitive.Root

function SaveBarBar(props: SaveBarBarProps) {
  const rest = omit(props, 'class')
  return (
    <SaveBarPrimitive.Bar
      data-slot="save-bar-bar"
      class={cn(saveBarBarClassName, props.class)}
      {...rest}
    />
  )
}

function SaveBarStatus(props: SaveBarStatusProps) {
  const rest = omit(props, 'class')
  return (
    <SaveBarPrimitive.Status
      data-slot="save-bar-status"
      class={cn(saveBarStatusClassName, props.class)}
      {...rest}
    />
  )
}

function SaveBarSave(props: SaveBarSaveProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SaveBarPrimitive.Save
      data-slot="save-bar-save"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        saveBarSaveClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function SaveBarDiscard(props: SaveBarDiscardProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <SaveBarPrimitive.Discard
      data-slot="save-bar-discard"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        saveBarDiscardClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

export { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard }
