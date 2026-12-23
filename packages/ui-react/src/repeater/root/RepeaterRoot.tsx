'use client'
import * as React from 'react'
import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
import type {
  RepeaterActions,
  RepeaterCanMove,
  RepeaterChangeDetails,
  RepeaterChangeEventReason,
  RepeaterDragActivator,
  RepeaterKey,
  RepeaterLabels,
  RepeaterOrientation,
  RepeaterRootState as CoreRepeaterRootState,
  RepeaterRowChangeEventReason,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getRepeaterInstructions, repeaterPrimitive, repeaterTags } from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions } from '@hamur/ui-dom/repeater'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  createParts,
  instanceContext,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'

const selectValue = (state: { value: readonly unknown[] }) => state.value
const selectRemoval = (state: { removal: unknown }) => state.removal
const selectInstructions = (_: unknown, options: RepeaterOptions) =>
  getRepeaterInstructions(options)
const selectAtMin = (_: unknown, options: RepeaterOptions) =>
  getRepeaterLimitText('atMin', getRepeaterLabels(options.labels), options)
const selectAtMax = (_: unknown, options: RepeaterOptions) =>
  getRepeaterLimitText('atMax', getRepeaterLabels(options.labels), options)

function Text(props: {
  instance: AnyInstance
  slot: string
  select: (state: unknown, options: RepeaterOptions) => string
}) {
  const text = useSelect(props.instance, props.select)
  return usePart(props.instance, props.slot, { children: text }, 'span')
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const repeaterRoot: RootCapability = (instance, _, props) => {
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const api = instance.api as unknown as RepeaterApi
  const children = (
    <React.Fragment>
      {props.children as React.ReactNode}
      <Text instance={instance} slot="instructions" select={selectInstructions} />
      <Text instance={instance} slot="atMin" select={selectAtMin} />
      <Text instance={instance} slot="atMax" select={selectAtMax} />
      <Status instance={instance} />
    </React.Fragment>
  )
  return {
    props: { ...props, children },
    commit: () => api.afterRender(),
    deps: [props, value, removal],
  }
}

export const repeaterParts = createParts(repeaterPrimitive, repeaterTags, repeaterRoot)
const Root = repeaterParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(repeaterPrimitive)

/** The instance of the enclosing Repeater.Root. */
export const useRepeaterInstance = () => useRootInstance(InstanceContext, 'Repeater')

export const RepeaterItemContext = React.createContext<{ value: unknown } | undefined>(undefined)

export function useRepeaterItemPart(slot: string, props: object, tag: string) {
  const instance = useRepeaterInstance()
  const item = React.useContext(RepeaterItemContext)
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    {
      ...(props as Record<string, unknown>),
      partKey,
      item: item?.value,
      inItem: item !== undefined,
    },
    tag,
  )
}

/**
 * Groups the rows of a form that the user adds, removes and moves, and owns their list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterRoot = function RepeaterRoot(props: RepeaterRoot.Props) {
  return (
    <Root
      {...(props as object)}
      direction={useDirection()}
      parentDisabled={useFieldsetRootContext(true)?.disabled}
    />
  )
} as {
  <Item>(
    props: RepeaterRoot.Props<Item> & { ref?: React.Ref<HTMLDivElement> | undefined },
  ): React.JSX.Element
}

export interface RepeaterRootState extends CoreRepeaterRootState {
  /**
   * The layout the keys and the drag follow.
   */
  orientation: RepeaterOrientation
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to add, remove and move rows.
   */
  readOnly: boolean
  /**
   * Whether there are no rows.
   */
  empty: boolean
  /**
   * Whether a row is picked up or dragged.
   */
  sorting: boolean
  /**
   * Whether no row can be removed because of `min`.
   */
  atMin: boolean
  /**
   * Whether no row can be added because of `max`.
   */
  atMax: boolean
}

export interface RepeaterRootProps<Item = any> extends Omit<
  BaseUIComponentProps<'div', RepeaterRootState>,
  'defaultValue'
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
    | ((value: Item[], eventDetails: RepeaterRoot.ChangeEventDetails<Item>) => void)
    | undefined
  /**
   * Returns the item of a new row, with a key no other item has. Runs when Add is pressed, never
   * on the server.
   */
  createItem?: (() => Item) | undefined
  /**
   * Returns the key of an item, which must not change while its row is edited. By default the item
   * itself when it is a string or a number, else its `id`.
   */
  getItemKey?: ((item: Item) => RepeaterKey) | undefined
  /**
   * Converts an item to the text its row is called in the names of its buttons and in the
   * announcements.
   */
  itemToStringLabel?: ((item: Item, index: number) => string) | undefined
  /**
   * What the names of the rows' fields start with: with `lines`, a row's `name('price')` is
   * `lines.0.price`.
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
  labels?: Partial<RepeaterRoot.Labels> | undefined
  /**
   * A ref to imperative actions: `add`, `remove`, `move` and `undo`.
   */
  actionsRef?: React.Ref<RepeaterRoot.Actions<Item>> | undefined
}

export type RepeaterRootActions<Item = any> = RepeaterActions<Item>

export type RepeaterRootLabels = RepeaterLabels

export type RepeaterRootChangeEventReason = RepeaterChangeEventReason

export type RepeaterRootChangeEventDetails<Item = any> =
  | BaseUIChangeEventDetails<RepeaterRowChangeEventReason, RepeaterChangeDetails<Item>>
  | BaseUIChangeEventDetails<typeof REASONS.none>

export namespace RepeaterRoot {
  export type State = RepeaterRootState
  export type Props<Item = any> = RepeaterRootProps<Item>
  export type ChangeEventReason = RepeaterRootChangeEventReason
  export type ChangeEventDetails<Item = any> = RepeaterRootChangeEventDetails<Item>
  export type Actions<Item = any> = RepeaterRootActions<Item>
  export type Labels = RepeaterRootLabels
}
