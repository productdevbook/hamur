import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  For,
  merge,
  omit,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { NOOP } from '@hamur/ui-utils/empty'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { handleHiddenInputInvalid } from '@hamur/ui-core'
import type {
  ActionDetails,
  FieldRootState,
  SortableListActions,
  SortableListCanMoveDetails,
  SortableListChangeEventDetails,
  SortableListChangeEventReason,
  SortableListDragActivator,
  SortableListLabels,
  SortableListOrientation,
  SortableListRootState as CoreSortableListRootState,
} from '@hamur/ui-core'
import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import {
  SortableListFieldLink,
  getSortableListInstructions,
  sortableListPrimitive,
  sortableListTags,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListApi } from '@hamur/ui-dom/sortable-list'
import { useDirection } from '../direction-provider'
import { FieldsetRootContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import {
  FieldRootContext,
  LabelableRootContext,
  useFieldContext,
  useFormContext,
  useLabelableContext,
} from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { toSolidProps } from '../internals/props'
import type { RefInput } from '../internals/refs'

const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectInstructions = (_: unknown, options: any) => getSortableListInstructions(options)

/**
 * The Root is a Field control (`SortableListFieldLink`) that renders the instructions, the status
 * region and its hidden inputs as its last children; the controller runs after each change of
 * what it renders.
 */
const sortableListRoot: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const { validation } = field
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, selectValue)
  const instructions = useSelect(instance, selectInstructions)
  const api = instance.api as unknown as SortableListApi
  const link = new SortableListFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, id(), undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        options.readOnly,
        options.form,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () =>
      untrack(() => {
        link.sync(input)
        api.afterRender()
      }),
  )

  const disabled = () => Boolean(field.disabled || options.disabled)
  const name = () => field.name ?? options.name
  const hidden = createMemo(() =>
    getListboxHiddenInputs({
      value: value(),
      multiple: true,
      name: name(),
      id: id(),
      required: false,
      itemToStringValue: options.itemToStringValue ?? String,
    }),
  )
  const hiddenInputProps = createMemo(() =>
    toSolidProps({
      ...validation.getValidationProps(disabled(), { onFocus: () => api.focusFirstHandle() }),
      ...hidden().input,
      form: options.form,
      type: getHiddenInputType(field.provided, name(), undefined, false, undefined),
      disabled: disabled(),
      readOnly: Boolean(options.readOnly),
      style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return [
          createComponent(FieldRootContext, {
            value: null,
            get children() {
              return createComponent(LabelableRootContext, {
                value: null,
                get children() {
                  return createComponent(FieldsetRootContext, {
                    value: null,
                    get children() {
                      return props.children
                    },
                  })
                },
              })
            },
          }),
          createComponent(parts.Instructions, {
            get children() {
              return instructions()
            },
          }),
          createComponent(parts.Status, {}),
          <For each={hidden().entries}>
            {(entry) => (
              <input
                type="hidden"
                form={options.form}
                name={entry.name}
                value={entry.value}
                disabled={disabled()}
              />
            )}
          </For>,
          <input
            {...hiddenInputProps()}
            ref={(element: HTMLInputElement | null) => (validation.inputRef.current = element)}
            onChange={NOOP}
          />,
        ]
      },
    }),
  }
}

const parts = createParts(sortableListPrimitive, sortableListTags, sortableListRoot, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
})

/**
 * Groups a sortable list and owns its value: every item, in order.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export function SortableListRoot<Item = any>(props: SortableListRootProps<Item>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SortableListRootState extends CoreSortableListRootState, FieldRootState {
  /**
   * The layout the keys and the drag follow.
   */
  orientation: SortableListOrientation
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to move items.
   */
  readOnly: boolean
  /**
   * Whether the value has no items.
   */
  empty: boolean
  /**
   * Whether a keyboard grab or a pointer drag is in progress.
   */
  sorting: boolean
}

export type SortableListRootActions<Item = any> = SortableListActions<Item>

export type SortableListRootLabels = SortableListLabels

export type SortableListRootChangeEventReason = SortableListChangeEventReason

export type SortableListRootChangeEventDetails<Item = any> = SortableListChangeEventDetails<Item>

export interface SortableListRootProps<Item = any>
  extends
    PartProps<SortableListRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
    > {
  /**
   * Every item, in order. Use when controlled.
   */
  value?: readonly Item[] | undefined
  /**
   * Every item, in order, when the component is initially rendered, and what a form reset
   * brings back. Use when uncontrolled.
   * @default []
   */
  defaultValue?: readonly Item[] | undefined
  /**
   * Event handler called once per committed move.
   */
  onValueChange?:
    | ((value: Item[], eventDetails: SortableListRootChangeEventDetails<Item>) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the list shows the new order and has `data-pending`;
   * when it rejects, the list shows the last confirmed order again, once the drag in progress, if
   * any, has ended.
   */
  valueChangeAction?:
    | ((
        value: Item[],
        eventDetails: ActionDetails<SortableListRootChangeEventDetails<Item>>,
      ) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SortableListRootChangeEventDetails<Item>) => void)
    | undefined
  /**
   * Custom comparison logic used to tell two items apart.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((item: Item, other: Item) => boolean) | undefined
  /**
   * Converts an item to the text its Handle and MoveButtons are named and announced with.
   */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /**
   * Converts an item to the string submitted with a form.
   */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Whether an item may be moved to a place. A refused place is never a target: keys and
   * MoveButtons pass over it, and a drag keeps the last allowed place.
   */
  canMove?: ((details: SortableListCanMoveDetails<Item>) => boolean) | undefined
  /**
   * The layout the keys and the drag follow: a column, a row, or a wrapping grid.
   * @default 'vertical'
   */
  orientation?: SortableListOrientation | undefined
  /**
   * What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.
   * @default 'handle'
   */
  dragActivator?: SortableListDragActivator | undefined
  /**
   * How long, in milliseconds, a touch on an Item's body is held before it drags.
   * @default 250
   */
  longPressDelay?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to move items. The hidden inputs still submit.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted: one entry per item, in order.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the sortable list is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The texts of the names, the instructions and the announcements. `{name}`, `{position}` and
   * `{count}` are filled in; an empty string turns a text off.
   */
  labels?: Partial<SortableListRootLabels> | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: RefInput<SortableListRootActions<Item>>
  id?: string | undefined
}

export namespace SortableListRoot {
  export type State = SortableListRootState
  export type Props<Item = any> = SortableListRootProps<Item>
  export type ChangeEventReason = SortableListRootChangeEventReason
  export type ChangeEventDetails<Item = any> = SortableListRootChangeEventDetails<Item>
  export type Actions<Item = any> = SortableListRootActions<Item>
  export type Labels = SortableListRootLabels
}
