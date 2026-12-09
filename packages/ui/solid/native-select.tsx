import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import {
  nativeSelectClassName,
  nativeSelectIconClassName,
  nativeSelectOptGroupClassName,
  nativeSelectOptionClassName,
  nativeSelectWrapperClassName,
} from '../styles/native-select.ts'
import { cn } from '../styles/utils.ts'

type NativeSelectProps = Omit<ComponentProps<'select'>, 'size'> & {
  size?: 'sm' | 'default'
}

function NativeSelect(props: NativeSelectProps) {
  const rest = omit(props, 'class', 'size')
  return (
    <div
      class={cn(nativeSelectWrapperClassName, props.class)}
      data-slot="native-select-wrapper"
      data-size={props.size ?? 'default'}
    >
      <select
        data-slot="native-select"
        data-size={props.size ?? 'default'}
        class={nativeSelectClassName}
        {...rest}
      />
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class={nativeSelectIconClassName}
        aria-hidden="true"
        data-slot="native-select-icon"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  )
}

function NativeSelectOption(props: ComponentProps<'option'>) {
  const rest = omit(props, 'class')
  return (
    <option
      data-slot="native-select-option"
      class={cn(nativeSelectOptionClassName, props.class)}
      {...rest}
    />
  )
}

function NativeSelectOptGroup(props: ComponentProps<'optgroup'>) {
  const rest = omit(props, 'class')
  return (
    <optgroup
      data-slot="native-select-optgroup"
      class={cn(nativeSelectOptGroupClassName, props.class)}
      {...rest}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
