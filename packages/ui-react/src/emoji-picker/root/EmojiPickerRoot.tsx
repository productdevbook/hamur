'use client'
import * as React from 'react'
import type {
  EmojiData,
  EmojiPickerDataSource,
  EmojiPickerEmoji,
  EmojiPickerLabelsInput,
  EmojiPickerSelectEventDetails,
  EmojiPickerSkinTone,
  EmojiPickerValueEventDetails,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { emojiPickerPrimitive, emojiPickerTags } from '@hamur/ui-dom/emoji-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  createParts,
  instanceContext,
  usePart,
  useRootInstance,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

const emojiPickerRoot: RootCapability = (instance, options, props) => {
  const control = formControl(instance, options, props)
  return {
    ...control,
    after: (
      <React.Fragment>
        {control.after}
        <Status instance={instance} />
      </React.Fragment>
    ),
  }
}

const Root = createParts(emojiPickerPrimitive, emojiPickerTags, emojiPickerRoot)
  .Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(emojiPickerPrimitive)

/** The instance of the enclosing EmojiPicker.Root. */
export const useEmojiPickerInstance = () => useRootInstance(InstanceContext, 'EmojiPicker')

/**
 * Groups all parts of the emoji picker. Loads the emoji data, holds the search, the skin tone and
 * the value, and is followed by the status region.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerRoot(props: EmojiPickerRoot.Props & React.RefAttributes<HTMLDivElement>) {
  return <Root {...(props as object)} direction={useDirection()} />
}

export interface EmojiPickerRootState {
  /**
   * Whether the data is loading.
   */
  loading: boolean
  /**
   * Whether no emoji matches the search or the data has none.
   */
  empty: boolean
  /**
   * Whether a search is active.
   */
  searching: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to choose an emoji.
   */
  readOnly: boolean
  /**
   * The number of emoji shown.
   */
  count: number
}

export type EmojiPickerRootEmojiSelectEventReason = typeof REASONS.itemPress | typeof REASONS.keyboard
export type EmojiPickerRootEmojiSelectEventDetails = EmojiPickerSelectEventDetails
export type EmojiPickerRootValueChangeEventReason = typeof REASONS.itemPress | typeof REASONS.keyboard
export type EmojiPickerRootValueChangeEventDetails = EmojiPickerValueEventDetails
export type EmojiPickerRootSearchChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.clearPress
  | typeof REASONS.escapeKey
export type EmojiPickerRootSearchChangeEventDetails =
  BaseUIChangeEventDetails<EmojiPickerRootSearchChangeEventReason>
export type EmojiPickerRootSkinToneChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.none
export type EmojiPickerRootSkinToneChangeEventDetails =
  BaseUIChangeEventDetails<EmojiPickerRootSkinToneChangeEventReason>

export interface EmojiPickerRootProps extends Omit<
  BaseUIComponentProps<'div', EmojiPickerRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The emoji: an `EmojiData` object, or a function that returns one or a promise of one. The
   * picker holds no emoji of its own.
   */
  data?: EmojiPickerDataSource | undefined
  /**
   * The emoji in each row.
   * @default 8
   */
  columns?: number | undefined
  /**
   * The skin tone applied to every emoji that has variants. Use when controlled.
   * @default 'none'
   */
  skinTone?: EmojiPickerSkinTone | undefined
  /**
   * The skin tone when the picker is initially rendered. Use when uncontrolled.
   * @default 'none'
   */
  defaultSkinTone?: EmojiPickerSkinTone | undefined
  /**
   * Event handler called when the skin tone changes.
   */
  onSkinToneChange?:
    | ((
        skinTone: EmojiPickerSkinTone,
        eventDetails: EmojiPickerRootSkinToneChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The search text. Use when controlled.
   * @default ''
   */
  search?: string | undefined
  /**
   * The search text when the picker is initially rendered. Use when uncontrolled.
   * @default ''
   */
  defaultSearch?: string | undefined
  /**
   * Event handler called when the search text changes.
   */
  onSearchChange?:
    | ((search: string, eventDetails: EmojiPickerRootSearchChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an emoji is chosen. Cancel the details to stop the `value` change.
   */
  onEmojiSelect?:
    | ((emoji: EmojiPickerEmoji, eventDetails: EmojiPickerRootEmojiSelectEventDetails) => void)
    | undefined
  /**
   * Whether the chosen emoji is the picker's value: turns on `value`, `aria-selected` and the form
   * value.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * The chosen emoji: its glyph, or a custom emoji's `id`. Use when controlled; only with
   * `selectable`.
   */
  value?: string | null | undefined
  /**
   * The chosen emoji when the picker is initially rendered. Use when uncontrolled.
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the chosen emoji changes.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: EmojiPickerRootValueChangeEventDetails) => void)
    | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * The id of the form the hidden input belongs to.
   */
  form?: string | undefined
  /**
   * Whether the user must choose an emoji before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to choose an emoji or change the skin tone.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * The recently chosen emoji, newest first, as `EmojiPickerEmoji.value`. Shown as the first group
   * while there is no search. Keep the list with `addRecent`.
   */
  recent?: readonly string[] | undefined
  /**
   * The ids of the groups to show, in order. All groups of the data by default.
   */
  groups?: readonly string[] | undefined
  /**
   * The highest Emoji version shown. `auto` hides what the platform cannot draw once mounted; a
   * number turns the detection off.
   * @default 'auto'
   */
  emojiVersion?: number | 'auto' | undefined
  /**
   * Replaces the search match. Results keep the data order.
   */
  filter?: ((emoji: EmojiData['emojis'][number], query: string) => boolean) | undefined
  /**
   * Whether focus stays in the search field: it becomes a combobox that points at the highlighted
   * emoji.
   * @default false
   */
  keepSearchFocus?: boolean | undefined
  /**
   * Whether only the rows near the scroll position are rendered.
   * @default true
   */
  virtualized?: boolean | undefined
  /**
   * The texts the picker adds.
   */
  labels?: EmojiPickerLabelsInput | undefined
}

export namespace EmojiPickerRoot {
  export type State = EmojiPickerRootState
  export type Props = EmojiPickerRootProps
  export type EmojiSelectEventReason = EmojiPickerRootEmojiSelectEventReason
  export type EmojiSelectEventDetails = EmojiPickerRootEmojiSelectEventDetails
  export type ValueChangeEventReason = EmojiPickerRootValueChangeEventReason
  export type ValueChangeEventDetails = EmojiPickerRootValueChangeEventDetails
  export type SearchChangeEventReason = EmojiPickerRootSearchChangeEventReason
  export type SearchChangeEventDetails = EmojiPickerRootSearchChangeEventDetails
  export type SkinToneChangeEventReason = EmojiPickerRootSkinToneChangeEventReason
  export type SkinToneChangeEventDetails = EmojiPickerRootSkinToneChangeEventDetails
}
