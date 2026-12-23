import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  For,
  merge,
  omit,
  onSettled,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ActionDetails } from '@hamur/ui-core'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import {
  flattenLeafItems,
  handleHiddenInputInvalid,
  hasComboboxValue,
  isGroupedItems,
  stringifyAsValue,
} from '@hamur/ui-core'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import {
  ComboboxFieldLink,
  comboboxKind,
  comboboxPrimitive,
  comboboxTags,
} from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxKind } from '@hamur/ui-dom/combobox-primitive'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import { Frame } from '@hamur/ui-dom/popups/timeout'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import {
  useFieldContext,
  useFormContext,
  useLabelableContext,
  useLabelableId,
} from '../internals/field'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import { toSolidProps } from '../internals/props'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { VirtualizerHostProvider } from '../virtualizer/context'
import type {
  ComboboxChangeEventDetails,
  ComboboxHighlightEventDetails,
  ComboboxOpenChangeEventDetails,
} from './store'

type Props = Record<string, any>

/**
 * The root of a combobox kind: its Field link (`ComboboxFieldLink`), the hidden inputs a form
 * reads, and the Virtualizer host its list shares with a `Virtualizer`.
 */
export const comboboxRoot =
  (kind: ComboboxKind, hiddenTag: 'input' | 'textarea' = 'input'): RootCapability =>
  (instance, options, props) => {
    const field = useFieldContext()
    const form = useFormContext()
    const labelable = useLabelableContext()
    const { validation } = field
    const renderer = (instance.options as Props).renderer
    const api = instance.api as unknown as ComboboxRuntime
    // The root commits the effects it held for a change of its options.
    renderer.commit = () => instance.destroyed || api.commit()
    const mode = () => kind.selectionMode(options)
    const value = useSelect(instance, (state, current) =>
      kind.selectionMode(current) === 'none'
        ? kind.input(state, current)
        : kind.selected(state, current),
    )
    const selected = useSelect(instance, (state, current) => kind.selected(state, current))
    const filtered = useSelect(instance, (state) => state.filteredItems as readonly any[])
    const rootId = useSelect(instance, (_, current: Props) => current.id as string | undefined)
    const link = new ComboboxFieldLink(instance, kind)
    const input = {
      field,
      form,
      labelable,
      scope: undefined,
      get id() {
        return rootId() as string
      },
    }
    const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
    const write = () => untrack(() => link.write(input as never))
    write()
    createRenderEffect(
      () =>
        [
          fieldStateOf(field, rootId() as string, rootId() as string),
          labelable.labelId,
          describedBy(),
          options.disabled,
          field.disabled,
        ] as const,
      write,
      { defer: true },
    )
    // The Field validates the hidden input as the DOM has it: what the slot writes of the change is
    // written after this effect, so the input is brought up to date first.
    const refreshHidden = () => {
      const element = validation.inputRef.current as HTMLInputElement | null
      if (!element) return
      const state = instance.state as never
      const own = instance.options as Props
      const multipleValue = kind.selectionMode(own) === 'multiple'
      const current =
        kind.selectionMode(own) === 'none' ? kind.input(state, own) : kind.selected(state, own)
      element.value = Array.isArray(current)
        ? ''
        : stringifyAsValue(
            current,
            own.inputQuery === undefined && !kind.detached ? own.itemToStringValue : undefined,
          )
      element.required =
        Boolean(own.required) && !(multipleValue && hasComboboxValue(current, 'multiple'))
    }
    createEffect(
      () =>
        [
          rootId(),
          value(),
          options.disabled,
          options.name,
          field.name,
          field.disabled,
          labelable.labelId,
          describedBy(),
        ] as const,
      () =>
        untrack(() => {
          refreshHidden()
          link.sync(input as never)
        }),
    )
    onSettled(() => (kind.detached ? queueMicrotask(renderer.commit) : untrack(() => api.commit())))
    const engine = instance.api as unknown as {
      listbox: { highlightedElement: HTMLElement | null }
    }
    const open = useSelect(instance, (state) => state.open as boolean)
    createEffect(open, (isOpen) => {
      if (!isOpen) return undefined
      // The open's first scroll comes before the list has its height: a frame later the
      // highlighted item is brought into view once more, as `block: 'nearest'` would.
      const frame = new Frame()
      frame.request(() => scrollNearest(engine.listbox.highlightedElement))
      return () => frame.cancel()
    })

    const disabled = () => Boolean(field.disabled || options.disabled)
    const name = () => field.name ?? options.name
    const multiple = () => mode() === 'multiple'
    const setHiddenInput = (element: HTMLInputElement | null) => {
      if (element === validation.inputRef.current) return
      validation.inputRef.current = element
      applyRefs(
        untrack(() => options.inputRef),
        element,
      )
    }
    const hiddenInputProps = createMemo(() =>
      toSolidProps({
        ...validation.getValidationProps(disabled(), { onFocus: () => api.focusControl() }),
        ...(hiddenTag === 'input' && {
          type: getHiddenInputType(
            field.provided,
            name(),
            options.autoComplete,
            Boolean(options.required),
            options.inputRef,
          ),
        }),
        style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<
          string,
          unknown
        >,
        onInvalid: handleHiddenInputInvalid,
      }),
    )
    const entries = createMemo(() => {
      const current = selected()
      return multiple() && Array.isArray(current) && name()
        ? current.map((entry: unknown) => stringifyAsValue(entry, options.itemToStringValue))
        : []
    })

    const host = createVirtualizerHost({
      componentName: 'Combobox',
      itemAria: 'set',
      registry: api.virtualizer,
      getItemKey: (item: unknown, index: number) => getVirtualizerValueKey(item, index),
    })
    const state = createMemo(() => {
      const items = filtered()
      const grouped = isGroupedItems(items as never)
      return {
        collection: grouped ? flattenLeafItems<any>(items as never) : items,
        groups: grouped ? (items as any[]) : null,
        activeItem: null,
        columns: null,
      }
    })
    return {
      props: merge(omit(props, 'children'), {
        get children() {
          return createComponent(VirtualizerHostProvider, {
            host,
            state: state as never,
            get children() {
              return props.children
            },
          })
        },
      }),
      after: () =>
        untrack(() => (
          <>
            {usePart(
              instance,
              'hiddenInput',
              merge(hiddenInputProps as never, {
                ref: setHiddenInput,
                'aria-hidden': 'true',
              }) as UsePartProps,
              hiddenTag,
            )}
            <For each={entries()}>
              {(entry) => (
                <input
                  type="hidden"
                  form={options.form}
                  name={name()}
                  value={entry}
                  disabled={disabled()}
                />
              )}
            </For>
          </>
        )),
    }
  }

/**
 * The id and name a combobox root gives its primitive: the Field's, else its own. Called in the
 * root's body; the root reads the result with the props, so a prop set later is still seen.
 */
export const fieldIdentity = (props: Props) => {
  const field = useFieldContext()
  const id = useLabelableId({ id: () => props.id })
  return () => ({ id: id(), name: field.name ?? props.name })
}

/** Scrolls the nearest scrollable ancestor of `item` by what shows it, as `scrollIntoView`. */
function scrollNearest(item: HTMLElement | null) {
  for (let box = item?.parentElement; item && box; box = box.parentElement) {
    if (
      box.scrollHeight <= box.clientHeight ||
      !/auto|scroll/.test(getComputedStyle(box).overflowY)
    ) {
      continue
    }
    const from = box.getBoundingClientRect()
    const at = item.getBoundingClientRect()
    if (at.top < from.top) box.scrollTop -= from.top - at.top
    else if (at.bottom > from.bottom) box.scrollTop += at.bottom - from.bottom
    return
  }
}

/** The parts of the primitive; Autocomplete's parts are these, on its own root. */
export const parts = anchoredPopupParts(
  comboboxPrimitive,
  comboboxTags,
  'Combobox',
  undefined,
  comboboxRoot(comboboxKind),
  fieldIdentity,
)

/**
 * Groups all parts of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxRoot(props: ComboboxRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ComboboxRootActions {
  unmount: () => void
  close: () => void
}

/** The props `Combobox.Root` and `Autocomplete.Root` share. */
export interface ComboboxSharedProps {
  /** The id of the combobox. */
  id?: string | undefined
  /**
   * Whether the popup is initially open.
   *
   * To render a controlled popup, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Whether the popup is currently open. Use when controlled. */
  open?: boolean | undefined
  /** Event handler called when the popup is opened or closed. */
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the popup is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item value (or `undefined` if no item is highlighted) and event details with a `reason` property describing why the highlight changed.
   */
  onItemHighlighted?: ((value: any, details: ComboboxHighlightEventDetails) => void) | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. Useful when the combobox is rendered outside the form. */
  form?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to choose a different option from the popup.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** A ref to access the hidden input element. */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * Whether list items are presented in a grid layout.
   * When enabled, arrow keys navigate across rows and columns inferred from DOM rows.
   * @default false
   */
  grid?: boolean | undefined
  /**
   * The items to filter and render in the list.
   * Pass an array of items, an array of groups with `items`, or the result of `createItems()`.
   */
  items?: any
  /** The items to render, already filtered. Takes precedence over `items` for what the list shows. */
  filteredItems?: any
  /**
   * Filter function used to match items against the input query.
   * Pass `null` to turn the filtering off.
   */
  filter?: any
  /**
   * Whether the first matching item is highlighted automatically while filtering.
   * @default false
   */
  autoHighlight?: boolean | 'always' | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the list is rendered virtualized, so the items are not all mounted.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).
   * Keyboard navigation and typeahead check it before the mounted item's own `disabled`.
   */
  isItemDisabled?: ((itemValue: any, index: number) => boolean) | undefined
  /**
   * Whether the list is rendered inline, without a popup. The popup is always considered open.
   * @default false
   */
  inline?: boolean | undefined
  /**
   * Determines if the popup enters a modal state when open.
   * @default false
   */
  modal?: boolean | undefined
  /**
   * The maximum number of items to display in the list.
   * @default -1
   */
  limit?: number | undefined
  /** The locale to use for string comparison. */
  locale?: Intl.LocalesArgument | undefined
  /** Whether the popup opens when the input is clicked. */
  openOnInputClick?: boolean | undefined
  /** Receives `{ unmount, close }` to control the combobox imperatively. */
  actionsRef?: { current: ComboboxRootActions | null } | undefined
  /** Provides a hint to the browser for autofill. */
  autoComplete?: string | undefined
  children?: JSX.Element
}

export interface ComboboxRootProps extends ComboboxSharedProps {
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /** The selected value of the combobox. Use when controlled. */
  value?: any
  /**
   * The uncontrolled selected value of the combobox when it's initially rendered.
   *
   * To render a controlled combobox, use the `value` prop instead.
   */
  defaultValue?: any
  /** Event handler called when the selected value of the combobox changes. */
  onValueChange?: ((value: any, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the combobox shows the new value and its parts have
   * `data-pending`; when it rejects, the combobox shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: any, details: ActionDetails<ComboboxChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: ComboboxChangeEventDetails) => void) | undefined
  /** The input value of the combobox. Use when controlled. */
  inputValue?: string | number | readonly string[] | undefined
  /** The uncontrolled input value of the combobox when it's initially rendered. */
  defaultInputValue?: string | number | readonly string[] | undefined
  /** Event handler called when the input value changes. */
  onInputValueChange?: ((value: string, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for display in the input.
   * If the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.
   */
  itemToStringLabel?: ((item: any) => string) | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for form submission.
   * If the shape of the object is `{ value, label }`, the value will be used automatically without needing to specify this prop.
   */
  itemToStringValue?: ((item: any) => string) | undefined
  /**
   * Custom comparison logic used to determine if a combobox item value matches the current selected value. Useful when item values are objects without matching referentially.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: any, value: any) => boolean) | undefined
}
