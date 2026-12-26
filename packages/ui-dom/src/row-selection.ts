import {
  getListboxRangeValue,
  getListboxToggleAllValue,
  getListboxValueAfterPress,
  isListboxItemSelected,
  isSelectedValueDirty,
} from '@hamur/ui-core'
import type { ItemEqualityComparer } from '@hamur/ui-core'

/**
 * Row selection shared by Grid List and Data Table: the anchor, the toggle of one row, the range
 * from the anchor and select-all, over an index view of the rows. The widget commits the value
 * and turns the events into its own announcements.
 */

/** The rows a range or select-all works on, in order. */
export interface RowSelectionView {
  count: number
  value(index: number): unknown
  /** Whether a range or select-all takes the row. */
  selectable(index: number): boolean
  indexOf(value: unknown): number
}

/** What a selection gesture did, for the widget's announcement. */
export type RowSelectionEvent =
  | { type: 'selected'; value: unknown }
  | { type: 'deselected'; value: unknown }
  | { type: 'selectedCount'; count: number }
  | { type: 'selectedAll'; count: number }
  | { type: 'clearedAll' }

export interface RowSelectionParams<Reason> {
  multiple: boolean
  disallowEmptySelection: boolean
  comparer: ItemEqualityComparer
  getValue(): unknown
  /** Reports a new value; returns whether it was applied (not canceled). */
  commit(value: unknown, reason: Reason, event: Event): boolean
  /** Called after an applied change. */
  announce(event: RowSelectionEvent): void
}

interface SelectionParams {
  multiple: boolean
  disallowEmptySelection: boolean
  getValue(): unknown
}

export function selectionPress(
  params: SelectionParams,
  itemValue: unknown,
  comparer: ItemEqualityComparer,
  clearSingle = false,
) {
  const { multiple, disallowEmptySelection } = params
  const result = getListboxValueAfterPress({ multiple, value: params.getValue(), itemValue, comparer })
  if (!result) return clearSingle && !disallowEmptySelection ? { value: null } : undefined
  if (multiple && disallowEmptySelection && !toArray(result.value).length) return
  return result
}

export interface RangeAnchor {
  value: unknown
  baseValue: unknown[]
}

export class SelectionEffects<A extends RangeAnchor = RangeAnchor> {
  private applied: A | null = null
  private pending?: (() => boolean) | undefined
  private candidate: A | null = null

  constructor(private readonly matches: (value: unknown) => boolean) {}

  get anchor() {
    return this.pending?.() ? this.candidate : this.applied
  }

  set anchor(value: A | null) {
    this.pending = undefined
    this.applied = value
  }

  stage(next: unknown, anchor: A | null, announce?: () => void) {
    this.applied = this.anchor
    this.candidate = anchor
    const accepted = () => this.matches(next)
    this.pending = accepted
    // A renderer may expose a provisional value until the event settles.
    setTimeout(() => {
      if (this.pending !== accepted) return
      this.pending = undefined
      if (accepted()) {
        this.applied = anchor
        announce?.()
      }
    }, 0)
  }
}

export function selectionMatches(
  params: { getValue(): unknown; isItemEqualToValue: ItemEqualityComparer },
  next: unknown,
) {
  return !isSelectedValueDirty(next, params.getValue(), params.isItemEqualToValue)
}

export class RowSelection<Reason> {
  private anchor: { value: unknown; baseValue: unknown[]; lastValue: unknown[] } | null = null

  constructor(private readonly getParams: () => RowSelectionParams<Reason>) {}

  /** Whether a range has a starting row. */
  get hasAnchor() {
    return this.anchor != null
  }

  clearAnchor() {
    this.anchor = null
  }

  /** Makes `value` the anchor unless there is one, with the current selection as the base. */
  ensureAnchor(value: unknown) {
    if (!this.anchor) {
      const baseValue = toArray(this.getParams().getValue())
      this.anchor = { value, baseValue, lastValue: baseValue }
    }
  }

  isSelected(value: unknown) {
    const params = this.getParams()
    return isListboxItemSelected(params.getValue(), value, params.multiple, params.comparer)
  }

  private announceChange(next: unknown, event: RowSelectionEvent) {
    // A controlled value can be provisional until the renderer finishes the event.
    setTimeout(() => {
      const params = this.getParams()
      if (!isSelectedValueDirty(next, params.getValue(), params.comparer)) {
        params.announce(event)
      }
    }, 0)
  }

  /**
   * Selects or toggles one row and makes it the anchor. `silent` skips the announcement;
   * `clearSingle` lets a single selection be cleared by toggling its selected row.
   */
  toggle(
    value: unknown,
    reason: Reason,
    event: Event,
    options: { silent?: boolean; clearSingle?: boolean } = {},
  ) {
    const params = this.getParams()
    const result = getListboxValueAfterPress({
      multiple: params.multiple,
      value: params.getValue(),
      itemValue: value,
      comparer: params.comparer,
    })
    if (
      result &&
      params.multiple &&
      params.disallowEmptySelection &&
      Array.isArray(result.value) &&
      result.value.length === 0
    ) {
      return
    }
    const next =
      result ??
      (options.clearSingle && !params.multiple && !params.disallowEmptySelection
        ? { value: null }
        : undefined)
    if (!next) {
      return
    }
    const wasSelected = this.isSelected(value)
    if (!params.commit(next.value, reason, event)) {
      return
    }
    const baseValue = toArray(next.value)
    this.anchor = { value, baseValue, lastValue: baseValue }
    if (!options.silent) {
      this.announceChange(
        next.value,
        wasSelected ? { type: 'deselected', value } : { type: 'selected', value },
      )
    }
  }

  /** Selects the base selection plus every selectable row from the anchor to `targetIndex`. */
  selectRange(view: RowSelectionView, targetIndex: number, reason: Reason, event: Event) {
    const params = this.getParams()
    this.ensureAnchor(view.value(targetIndex))
    const anchor = this.anchor!
    const current = toArray(params.getValue())
    if (isSelectedValueDirty(anchor.lastValue, current, params.comparer)) {
      anchor.baseValue = current
    }
    const anchorIndex = view.indexOf(anchor.value)
    const next = getListboxRangeValue({
      baseValue: anchor.baseValue,
      itemValues: Array.from({ length: view.count }, (_, index) => view.value(index)),
      disabled: Array.from({ length: view.count }, (_, index) => !view.selectable(index)),
      anchorIndex: anchorIndex === -1 ? targetIndex : anchorIndex,
      targetIndex,
      comparer: params.comparer,
    })
    if (params.commit(next, reason, event)) {
      anchor.lastValue = next
      this.announceChange(next, { type: 'selectedCount', count: next.length })
    }
  }

  /** Selects every selectable row, or clears them when all are selected; others keep their state. */
  selectAll(view: RowSelectionView, reason: Reason, event: Event) {
    const params = this.getParams()
    const value = toArray(params.getValue())
    const next = getListboxToggleAllValue({
      value,
      itemValues: Array.from({ length: view.count }, (_, index) => view.value(index)),
      disabled: Array.from({ length: view.count }, (_, index) => !view.selectable(index)),
      comparer: params.comparer,
    })
    if (params.disallowEmptySelection && next.length === 0) {
      return
    }
    if (!params.commit(next, reason, event)) {
      return
    }
    this.anchor = null
    if (next.length === 0) {
      this.announceChange(next, { type: 'clearedAll' })
    } else if (next.length < value.length) {
      this.announceChange(next, { type: 'selectedCount', count: next.length })
    } else {
      this.announceChange(next, { type: 'selectedAll', count: next.length })
    }
  }
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
