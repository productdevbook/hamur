import { DEFAULT_GRID_LIST_LABELS } from './grid-list'
import type { GridListLabels } from './grid-list'
import { DEFAULT_TAG_LIST_LABELS, mergeTagListLabels } from './tag-list'
import type { TagListLabels } from './tag-list'

/** Tag Group's model: the texts and the state. Selection and moves are Grid List's. */

export type TagGroupRemoveReason = 'keyboard' | 'chip-remove-press'

/** The texts of Tag Group: the removal texts, then Grid List's selection and move texts. */
export interface TagGroupLabels extends TagListLabels, GridListLabels {}

export const DEFAULT_TAG_GROUP_LABELS: TagGroupLabels = {
  ...DEFAULT_GRID_LIST_LABELS,
  ...DEFAULT_TAG_LIST_LABELS,
}

export function getTagGroupLabels(labels: Partial<TagGroupLabels> | undefined) {
  return mergeTagListLabels(DEFAULT_TAG_GROUP_LABELS, labels)
}

/** The state of the Root, as its data attributes show it. */
export interface TagGroupState {
  disabled: boolean
  empty: boolean
  selectable: boolean
  multiple: boolean
  moving: boolean
}

export function getTagGroupState(options: TagGroupState): TagGroupState {
  return {
    disabled: options.disabled,
    empty: options.empty,
    selectable: options.selectable,
    multiple: options.multiple,
    moving: options.moving,
  }
}

/** The Root's attributes: the default mapping of the flags. */
export const tagGroupStateAttributes = {}
