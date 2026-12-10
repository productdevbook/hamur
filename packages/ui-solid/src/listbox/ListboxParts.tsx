import { createComponent, createMemo, createSignal, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { isListboxValueSelected, listboxValueOf } from '@hamur/ui-dom/listbox'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { watchPre } from '../internals/popups/effects'
import { useMountTransition } from '../internals/popups/valuePopup'
import type {
  ValueItemIndicatorProps,
  ValueItemIndicatorState,
} from '../internals/popups/ValueItemIndicator'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { parts } from './ListboxRoot'
import {
  ListboxGroupContextProvider,
  useListboxGroupContext,
  useListboxInstance,
  useListboxItemValue,
} from './context'

export type ListboxItemIndicatorState = ValueItemIndicatorState

export interface ListboxItemIndicatorProps extends ValueItemIndicatorProps {
  /** Whether to keep the HTML element in the DOM when the item is not selected. */
  keepMounted?: boolean | undefined
}

/**
 * Indicates whether the listbox item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxItemIndicator(props: ListboxItemIndicatorProps): JSX.Element {
  const instance = useListboxInstance()
  const value = useListboxItemValue()
  const current = useSelect(instance, listboxValueOf)
  const selected = createMemo(() =>
    isListboxValueSelected(instance.state as never, instance.options as never, value(), current()),
  )
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(selected, ref)
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      partKey: createUniqueId(),
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get value() {
        return value()
      },
      get keepMounted() {
        return props.keepMounted || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
      get children() {
        return props.children ?? '✔️'
      },
    }) as UsePartProps,
    'span',
  )
}

export interface ListboxItemTextState {}

export interface ListboxItemTextProps extends PartProps<ListboxItemTextState> {
  [attribute: string]: any
}

/**
 * A text label of the listbox item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxItemText(props: ListboxItemTextProps): JSX.Element {
  return createComponent(parts.ItemText, props as never)
}

export interface ListboxGroupState {}

export interface ListboxGroupProps extends PartProps<ListboxGroupState> {
  [attribute: string]: any
}

/**
 * Groups related listbox items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxGroup(props: ListboxGroupProps): JSX.Element {
  const instance = useListboxInstance()
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  // Kept outside the signal too: a label that unmounts in the update that mounts its replacement
  // clears its id from the cleanup, where the signal can still read the earlier value.
  let current: string | undefined
  const register = (
    next: string | undefined | ((current: string | undefined) => string | undefined),
  ) => {
    if (isServer) return
    current = typeof next === 'function' ? next(current) : next
    const value = current
    setLabelId(() => value)
  }
  return createComponent(ListboxGroupContextProvider, {
    value: { register },
    get children() {
      return usePart(
        instance,
        'group',
        merge(props, {
          get labelId() {
            return labelId()
          },
        }) as UsePartProps,
        'div',
      )
    },
  })
}

export interface ListboxGroupLabelState {}

export interface ListboxGroupLabelProps extends PartProps<ListboxGroupLabelState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxGroupLabel(props: ListboxGroupLabelProps): JSX.Element {
  const instance = useListboxInstance()
  const id = useBaseUiId(() => props.id)
  const group = useListboxGroupContext()
  watchPre(
    id,
    (value) => {
      group.register(value)
      return () => group.register((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return usePart(
    instance,
    'groupLabel',
    merge(props, {
      get id() {
        return id()
      },
    }) as UsePartProps,
    'div',
  )
}

export interface ListboxEmptyState {}

export interface ListboxEmptyProps extends PartProps<ListboxEmptyState> {
  [attribute: string]: any
}

/**
 * Content shown while the listbox has no items. Renders nothing otherwise.
 * It has no ARIA role, since only options and groups may sit inside a listbox.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxEmpty(props: ListboxEmptyProps): JSX.Element {
  return createComponent(parts.Empty, props as never)
}

export interface ListboxSeparatorState {
  /** The orientation of the separator. */
  orientation: 'horizontal' | 'vertical'
}

export interface ListboxSeparatorProps extends PartProps<ListboxSeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  [attribute: string]: any
}

/**
 * A visual separator between the items of a listbox.
 * Renders a `<div>` element.
 */
export function ListboxSeparator(props: ListboxSeparatorProps): JSX.Element {
  return createComponent(parts.Separator, props as never)
}
