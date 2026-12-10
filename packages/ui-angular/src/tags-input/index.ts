import type {
  ChangeEventDetails,
  TagsInputChangeDetails,
  TagsInputChangeReason,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import type { TagsInputActions, TagsInputRejectDetails } from '@hamur/ui-dom/tags-input'
import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputRoot,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from './parts'

export {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputRoot,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
}
export type {
  TagsInputClearState,
  TagsInputInputState,
  TagsInputListState,
  TagsInputRootState,
  TagsInputTagContentState,
  TagsInputTagEditInputState,
  TagsInputTagRemoveState,
  TagsInputTagState,
  TagsInputTagTextState,
} from './parts'
export type { TagsInputValueChangeEvent } from './tagsInputParts'

export type { TagsInputLabels, TagsInputRejectDetails, TagsInputRejection, TagsInputValidate }
export type TagsInputRootActions = TagsInputActions
export type TagsInputRootChangeEventReason = TagsInputChangeReason
export type TagsInputRootChangeEventDetails = TagsInputChangeDetails
export type TagsInputRootInputValueChangeEventReason = TagsInputInputValueChangeReason
export type TagsInputRootInputValueChangeEventDetails =
  ChangeEventDetails<TagsInputRootInputValueChangeEventReason>
export type TagsInputRootRejectEventReason = TagsInputChangeReason
export type TagsInputRootRejectEventDetails = ChangeEventDetails<TagsInputRootRejectEventReason>

/** `inputValueChange`: the text of the Input changes. */
export interface TagsInputInputValueChangeEvent {
  value: string
  details: TagsInputRootInputValueChangeEventDetails
}

/** `tagReject`: the entries of a gesture that were not added, each with its errors. */
export interface TagsInputTagRejectEvent {
  rejections: TagsInputRejection[]
  details: TagsInputRootRejectEventDetails
}
