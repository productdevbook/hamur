import { createMemo, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  hasComboboxValue,
  hasNullItemLabel,
  resolveSelectedLabel,
  resolveSelectedLabels,
} from '@hamur/ui-core'
import { comboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { renderLabel } from '../internals/popups/valuePopup'
import { useSelect } from '../internals/primitive'
import { useComboboxInstance } from './store'

function createLiveArray(source: () => unknown): any[] {
  const current = () => {
    const value = source()
    return Array.isArray(value) ? value : []
  }
  return new Proxy([] as any[], {
    get(_, key) {
      const array = current()
      const value = Reflect.get(array, key)
      return typeof value === 'function' ? value.bind(array) : value
    },
    has: (_, key) => Reflect.has(current(), key),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor(_, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(current(), key)
      // `length` is not configurable on the proxy's own target.
      return key === 'length' && descriptor ? { ...descriptor, configurable: false } : descriptor
    },
  })
}

export interface ComboboxValueState {}

export interface ComboboxValueProps {
  /**
   * Accepts a function that returns JSX to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   */
  children?: JSX.Element | ((selectedValue: any) => JSX.Element)
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: JSX.Element | (() => JSX.Element)
}

const valueOf = (state: any, options: any) => comboboxKind.selected(state, options)
const itemsOf = (_: unknown, options: { items?: unknown }) => options.items
const multipleOf = (_: unknown, options: { multiple?: boolean }) => Boolean(options.multiple)

/**
 * The current value of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxValue(props: ComboboxValueProps): JSX.Element {
  const instance = useComboboxInstance()
  const runtime = instance.api as unknown as ComboboxRuntime
  const value = useSelect(instance, valueOf)
  const items = useSelect(instance, itemsOf)
  // A `createItems()` collection resolves its own labels: the runtime's, which also follows the
  // options it reads.
  const itemToStringLabel = useSelect(instance, (_, options: Record<string, any>) => {
    void [
      options.items,
      options.filteredItems,
      options.itemToStringLabel,
      options.isItemEqualToValue,
      options.locale,
    ]
    return runtime.derived().itemToStringLabel
  })
  const multiple = useSelect(instance, multipleOf)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)

  // A multiple selection is handed to a function child as a live array: the child is called once
  // and what it reads from the array follows the selection. Called again per change, it would make
  // new nodes for all it returns, the `Combobox.Input` that the chips pattern renders next to the
  // chips included, which loses focus on every selection.
  const liveSelection = createLiveArray(value)
  const multipleChild = createMemo(() => {
    const child = children()
    return multiple() && typeof child === 'function' && child.length > 0
      ? untrack(() => (child as (value: any) => JSX.Element)(liveSelection))
      : undefined
  })

  return createMemo((): JSX.Element => {
    const child = children()
    if (typeof child === 'function') {
      if (multiple() && child.length > 0) return multipleChild()
      return (child as (value: any) => JSX.Element)(value())
    }
    if (child != null) return child
    const current = value()
    if (
      !hasComboboxValue(current, multiple() ? 'multiple' : 'single') &&
      props.placeholder != null &&
      !hasNullItemLabel(items() as never)
    ) {
      return renderLabel(props.placeholder)
    }
    if (multiple() && Array.isArray(current)) {
      const labels = resolveSelectedLabels(current, items() as never, itemToStringLabel())
      return labels.flatMap((label, index) =>
        index > 0 ? [', ', renderLabel(label)] : [renderLabel(label)],
      ) as JSX.Element
    }
    return renderLabel(resolveSelectedLabel(current, items() as never, itemToStringLabel()))
  }) as unknown as JSX.Element
}
