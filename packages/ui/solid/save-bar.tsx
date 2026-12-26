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

function SaveBarSave(props: SaveBarSaveProps) {
  const rest = omit(props, 'class')
  return (
    <SaveBarPrimitive.Save
      data-slot="save-bar-save"
      class={cn(saveBarSaveClassName, props.class)}
      {...rest}
    />
  )
}

function SaveBarDiscard(props: SaveBarDiscardProps) {
  const rest = omit(props, 'class')
  return (
    <SaveBarPrimitive.Discard
      data-slot="save-bar-discard"
      class={cn(saveBarDiscardClassName, props.class)}
      {...rest}
    />
  )
}

export { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard }
