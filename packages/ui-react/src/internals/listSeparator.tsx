'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { ListboxSeparator } from '../utils/listbox-separator/ListboxSeparator'
import type { ListboxSeparatorProps } from '../utils/listbox-separator/ListboxSeparator'
import { usePart } from './primitive'

interface SlotProps extends ListboxSeparatorProps {
  instance: AnyInstance
  keyed: boolean
}

function SlotSeparator({ instance, keyed, ...props }: SlotProps) {
  const partKey = React.useId()
  return usePart(instance, 'separator', keyed ? { ...props, partKey } : props, 'div')
}

/** A list's Separator: the `separator` slot of the root it is in, a plain element outside one. */
export function createListSeparator(context: React.Context<AnyInstance | null>, keyed: boolean) {
  return function Separator(props: ListboxSeparatorProps) {
    const instance = React.useContext(context)
    return instance ? (
      <SlotSeparator instance={instance} keyed={keyed} {...props} />
    ) : (
      <ListboxSeparator {...props} />
    )
  }
}
