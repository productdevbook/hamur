'use client'
import * as React from 'react'
import type {
  MentionInputActions,
  MentionInputChangeReason,
  MentionInputInsertEventDetails,
  MentionInputLabels,
  MentionInputQuery,
  MentionInputRootState as CoreMentionInputRootState,
  MentionInputTrigger,
} from '@hamur/ui-core'
import {
  mentionInputKind,
  mentionInputPrimitive,
  mentionInputTags,
} from '@hamur/ui-dom/mention-input'
import type { AriaCombobox } from '../../combobox/root/types'
import { comboboxRootCapability } from '../../combobox/root/comboboxRootCapability'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { usePart } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { Group } from '../../internals/resolveValueLabel'
import { MentionInputRootContext } from './MentionInputRootContext'

const comboboxRoot = comboboxRootCapability(mentionInputKind)

/** The Combobox's root, and the status region the controller announces into after it. */
const mentionInputRoot: RootCapability = (instance, options, props) => {
  const base = comboboxRoot(instance, options, props)
  return {
    ...base,
    after: (
      <React.Fragment>
        {base.after}
        <Status instance={instance} />
      </React.Fragment>
    ),
  }
}

function Status(props: { instance: Parameters<RootCapability>[0] }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const parts = anchoredPopupParts(
  mentionInputPrimitive,
  mentionInputTags,
  'MentionInput',
  mentionInputRoot,
)
const Root = parts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups all parts of the mention input: a text field that suggests items after a trigger
 * character. Doesn't render its own HTML element; the status region is rendered after its
 * children.
 *
 * Documentation: [Base UI Mention Input](https://base-ui.com/react/components/mention-input)
 */
export function MentionInputRoot<ItemValue>(
  props: MentionInputRoot.Props<ItemValue>,
): React.JSX.Element {
  const { inputRef, ...rest } = props
  const id = useLabelableId({ id: props.id })
  const name = useFieldRootContext().name ?? props.name
  return (
    <MentionInputRootContext.Provider value={inputRef}>
      <Root {...(rest as object)} id={id} name={name} />
    </MentionInputRootContext.Provider>
  )
}

export interface MentionInputRootState extends CoreMentionInputRootState {}

export type MentionInputRootChangeEventReason = MentionInputChangeReason
export type MentionInputRootChangeEventDetails =
  BaseUIChangeEventDetails<MentionInputRootChangeEventReason>
export type MentionInputRootOpenChangeEventDetails = MentionInputRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}
export type MentionInputRootInsertEventDetails = MentionInputInsertEventDetails
export type MentionInputRootHighlightEventDetails = AriaCombobox.HighlightEventDetails
export interface MentionInputRootActions extends MentionInputActions {}

export interface MentionInputRootProps<ItemValue> {
  children?: React.ReactNode
  /**
   * The text of the field. Use when controlled.
   */
  value?: string | undefined
  /**
   * The text of the field when it's initially rendered.
   * To render a controlled mention input, use the `value` prop instead.
   */
  defaultValue?: string | undefined
  /**
   * Event handler called when the text of the field changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: MentionInputRootChangeEventDetails) => void)
    | undefined
  /**
   * The characters that start a query: one character, or a list of characters or of
   * `{ char, allowSpaces, startOfLine }`.
   * @default '@'
   */
  trigger?: string | readonly (string | MentionInputTrigger)[] | undefined
  /**
   * The text inserted after an item's text, left out when whitespace already follows the caret.
   * @default ' '
   */
  insertSuffix?: string | undefined
  /**
   * Converts an item to the text that replaces the trigger and the query.
   * Defaults to the trigger followed by `itemToStringValue(item)`.
   */
  itemToInsertText?: ((itemValue: ItemValue, trigger: string) => string) | undefined
  /**
   * Converts an item to the string it is filtered and inserted by.
   * If the shape of the object is `{ value, label }`, the label is used.
   */
  itemToStringValue?: ((itemValue: ItemValue) => string) | undefined
  /**
   * The items to be displayed in the list.
   * Can be either a flat array of items or an array of groups with items.
   */
  items?: readonly ItemValue[] | readonly Group<ItemValue>[] | undefined
  /**
   * Filtered items to display in the list, used instead of filtering `items` by the query.
   */
  filteredItems?: readonly ItemValue[] | readonly Group<ItemValue>[] | undefined
  /**
   * Filter function used to match items against the query. `null` shows the items as given.
   */
  filter?: AriaCombobox.Props<ItemValue, 'none'>['filter'] | undefined
  /**
   * The maximum number of items to display in the list.
   * @default -1
   */
  limit?: number | undefined
  /**
   * The locale used by the default filter.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Event handler called when the query the caret is in changes, or ends (`null`).
   */
  onQueryChange?:
    | ((query: MentionInputQuery | null, eventDetails: MentionInputRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called before an item is inserted. `eventDetails.cancel()` inserts nothing.
   */
  onItemInsert?:
    | ((itemValue: ItemValue, eventDetails: MentionInputRootInsertEventDetails) => void)
    | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: MentionInputRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: ItemValue | undefined,
        eventDetails: MentionInputRootHighlightEventDetails,
      ) => void)
    | undefined
  /**
   * Whether the first enabled item is highlighted when the popup opens and when the list
   * changes.
   * @default true
   */
  autoHighlight?: boolean | undefined
  /**
   * Whether the highlighted item should be preserved when the pointer leaves the list.
   * @default false
   */
  keepHighlight?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the items are arranged in a grid.
   * @default false
   */
  grid?: boolean | undefined
  /**
   * Whether the items are being externally virtualized.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the text.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the field must be filled before the owning form is submitted.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the field.
   */
  form?: string | undefined
  /**
   * The id of the field.
   */
  id?: string | undefined
  /**
   * A ref to the field element.
   */
  inputRef?: React.Ref<HTMLTextAreaElement | HTMLInputElement> | undefined
  /**
   * The texts of the status region, merged over the English defaults.
   */
  labels?: Partial<MentionInputLabels> | undefined
  /**
   * A ref to imperative actions.
   * - `close`: Closes the popup.
   * - `unmount`: Ends the closing phase of the popup after an externally controlled closing
   *   animation finishes.
   * - `insertTrigger`: Focuses the field and inserts a trigger at the caret, which opens the
   *   popup.
   */
  actionsRef?: React.RefObject<MentionInputRootActions | null> | undefined
}

export namespace MentionInputRoot {
  export type Props<ItemValue = any> = MentionInputRootProps<ItemValue>
  export type State = MentionInputRootState
  export type Actions = MentionInputRootActions
  export type ChangeEventReason = MentionInputRootChangeEventReason
  export type ChangeEventDetails = MentionInputRootChangeEventDetails
  export type OpenChangeEventDetails = MentionInputRootOpenChangeEventDetails
  export type InsertEventDetails = MentionInputRootInsertEventDetails
  export type HighlightEventDetails = MentionInputRootHighlightEventDetails
}
