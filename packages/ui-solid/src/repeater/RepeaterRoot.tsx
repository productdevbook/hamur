import { createComponent, createEffect, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
import type {
  RepeaterActions,
  RepeaterCanMove,
  RepeaterChangeEventDetails,
  RepeaterChangeEventReason,
  RepeaterDragActivator,
  RepeaterKey,
  RepeaterLabels,
  RepeaterOrientation,
  RepeaterRootState as CoreRepeaterRootState,
} from '@hamur/ui-core'
import { getRepeaterInstructions, repeaterPrimitive, repeaterTags } from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions } from '@hamur/ui-dom/repeater'
import { useDirection } from '../direction-provider'
import { useFieldsetContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefInput } from '../internals/refs'

const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectRemoval = (state: { removal: unknown }) => state.removal
const selectInstructions = (_: unknown, options: any) =>
  getRepeaterInstructions(options as RepeaterOptions)
const selectAtMin = (_: unknown, options: any) =>
  getRepeaterLimitText('atMin', getRepeaterLabels(options.labels), options)
const selectAtMax = (_: unknown, options: any) =>
  getRepeaterLimitText('atMax', getRepeaterLabels(options.labels), options)

const repeaterRoot: RootCapability = (instance, options, props) => {
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const instructions = useSelect(instance, selectInstructions)
  const atMin = useSelect(instance, selectAtMin)
  const atMax = useSelect(instance, selectAtMax)
  const api = instance.api as unknown as RepeaterApi
  createEffect(
    () => [value(), removal(), options.name, options.disabled, options.readOnly] as const,
    () => untrack(() => api.afterRender()),
  )
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return [
          props.children,
          createComponent(parts.Instructions, {
            get children() {
              return instructions()
            },
          }),
          createComponent(parts.AtMin, {
            get children() {
              return atMin()
            },
          }),
          createComponent(parts.AtMax, {
            get children() {
              return atMax()
            },
          }),
          createComponent(parts.Status, {}),
        ]
      },
    }),
  }
}

export const parts = createParts(repeaterPrimitive, repeaterTags, repeaterRoot, () => {
  const direction = useDirection()
  const fieldset = useFieldsetContext()
  return () => ({ direction: direction(), parentDisabled: Boolean(fieldset?.disabled) })
})

/**
 * Groups the rows of a form that the user adds, removes and moves, and owns their list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterRoot<Item = any>(props: RepeaterRootProps<Item>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RepeaterRootState extends CoreRepeaterRootState {}

export type RepeaterRootActions<Item = any> = RepeaterActions<Item>

export type RepeaterRootLabels = RepeaterLabels

export type RepeaterRootChangeEventReason = RepeaterChangeEventReason

export type RepeaterRootChangeEventDetails<Item = any> = RepeaterChangeEventDetails<Item>

export interface RepeaterRootProps<Item = any>
  extends
    PartProps<RepeaterRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  /**
   * The items, one for each row, in order. Use when controlled.
   */
  value?: readonly Item[] | undefined
  /**
   * The items when the component is initially rendered, and what a form reset brings back.
   * Use when uncontrolled.
   * @default []
   */
  defaultValue?: readonly Item[] | undefined
  /**
   * Event handler called when a row is added, removed, brought back or moved.
   */
  onValueChange?:
    | ((value: Item[], eventDetails: RepeaterRootChangeEventDetails<Item>) => void)
    | undefined
  /**
   * Returns the item of a new row, with a key no other item has.
   */
  createItem?: (() => Item) | undefined
  /**
   * Returns the key of an item, which must not change while its row is edited.
   */
  getItemKey?: ((item: Item) => RepeaterKey) | undefined
  /**
   * Converts an item to the text its row is called.
   */
  itemToStringLabel?: ((item: Item, index: number) => string) | undefined
  /**
   * What the names of the rows' fields start with.
   */
  name?: string | undefined
  /**
   * The number of rows below which none can be removed.
   * @default 0
   */
  min?: number | undefined
  /**
   * The number of rows from which none can be added.
   */
  max?: number | undefined
  /**
   * The layout the keys and the drag follow.
   * @default 'vertical'
   */
  orientation?: RepeaterOrientation | undefined
  /**
   * Whether a row may be moved to a place.
   */
  canMove?: RepeaterCanMove<Item> | undefined
  /**
   * What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.
   * @default 'handle'
   */
  dragActivator?: RepeaterDragActivator | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to add, remove and move rows.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * The texts of the names, the descriptions and the announcements. An empty text turns one off.
   */
  labels?: Partial<RepeaterRootLabels> | undefined
  /**
   * A ref to imperative actions: `add`, `remove`, `move` and `undo`.
   */
  actionsRef?: RefInput<RepeaterRootActions<Item>>
}

export namespace RepeaterRoot {
  export type State = RepeaterRootState
  export type Props<Item = any> = RepeaterRootProps<Item>
  export type ChangeEventReason = RepeaterRootChangeEventReason
  export type ChangeEventDetails<Item = any> = RepeaterRootChangeEventDetails<Item>
  export type Actions<Item = any> = RepeaterRootActions<Item>
  export type Labels = RepeaterRootLabels
}
