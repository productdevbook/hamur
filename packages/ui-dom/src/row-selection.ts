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
  multiple?: boolean | undefined
  disallowEmptySelection?: boolean | undefined
  getValue(): unknown
}

export function selectionPress(
  params: SelectionParams,
  itemValue: unknown,
  comparer: ItemEqualityComparer,
  clearSingle = false,
) {
  const { multiple = false, disallowEmptySelection } = params
  const result = getListboxValueAfterPress({
    multiple,
    value: params.getValue(),
    itemValue,
    comparer,
  })
  if (!result) return clearSingle && !disallowEmptySelection ? { value: null } : undefined
  if (multiple && disallowEmptySelection && !toArray(result.value).length) return
  return result
}

export interface RangeAnchor {
  value: unknown
  baseValue: unknown[]
  lastValue?: unknown[]
}

export function rangeStart(
  anchor: RangeAnchor | null,
  indexOf: (value: unknown) => number,
  origin: number,
  value: unknown,
  current: unknown,
) {
  if (anchor) {
    const index = indexOf(anchor.value)
    if (index !== -1) return { anchor, index }
  }
  const baseValue = toArray(current)
  return { anchor: { value, baseValue, lastValue: baseValue }, index: origin }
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

  stage(next: unknown, anchor: A | null, announce?: () => void, immediate = false) {
    this.applied = this.anchor
    this.candidate = anchor
    const accepted = () => this.matches(next)
    this.pending = accepted
    // A renderer may expose a provisional value until the event settles.
    const settle = () => {
      if (this.pending !== accepted) return
      this.pending = undefined
      if (accepted()) {
        this.applied = anchor
        announce?.()
      }
    }
    if (immediate) settle()
    else setTimeout(settle, 0)
  }
}

export function selectionMatches(
  params: { getValue(): unknown; isItemEqualToValue: ItemEqualityComparer },
  next: unknown,
) {
  return !isSelectedValueDirty(next, params.getValue(), params.isItemEqualToValue)
}

export class RowSelection<Reason> {
  readonly effects = new SelectionEffects<RangeAnchor>((next) => {
    const params = this.getParams()
    return !isSelectedValueDirty(next, params.getValue(), params.comparer)
  })

  constructor(private readonly getParams: () => RowSelectionParams<Reason>) {}

  /** Whether a range has a starting row. */
  get hasAnchor() {
    return this.effects.anchor != null
  }

  clearAnchor() {
    this.effects.anchor = null
  }

  /** Makes `value` the anchor unless there is one, with the current selection as the base. */
  ensureAnchor(value: unknown) {
    if (!this.effects.anchor) {
      const baseValue = toArray(this.getParams().getValue())
      this.effects.anchor = { value, baseValue, lastValue: baseValue }
    }
  }

  isSelected(value: unknown) {
    const params = this.getParams()
    return isListboxItemSelected(params.getValue(), value, params.multiple, params.comparer)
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
    const next = selectionPress(params, value, params.comparer, options.clearSingle)
    if (!next) {
      return
    }
    const wasSelected = this.isSelected(value)
    if (!params.commit(next.value, reason, event)) {
      return
    }
    const baseValue = toArray(next.value)
    this.effects.stage(next.value, { value, baseValue, lastValue: baseValue }, () => {
      if (!options.silent) params.announce({ type: wasSelected ? 'deselected' : 'selected', value })
    })
  }

  /** Selects the base selection plus every selectable row from the anchor to `targetIndex`. */
  selectRange(
    view: RowSelectionView,
    targetIndex: number,
    reason: Reason,
    event: Event,
    origin = targetIndex,
  ) {
    const params = this.getParams()
    const current = toArray(params.getValue())
    const { anchor, index: anchorIndex } = rangeStart(
      this.effects.anchor,
      view.indexOf,
      origin,
      view.value(origin),
      current,
    )
    const baseValue = isSelectedValueDirty(anchor.lastValue, current, params.comparer)
      ? current
      : anchor.baseValue
    const next = getListboxRangeValue({
      baseValue,
      itemValues: Array.from({ length: view.count }, (_, index) => view.value(index)),
      disabled: Array.from({ length: view.count }, (_, index) => !view.selectable(index)),
      anchorIndex,
      targetIndex,
      comparer: params.comparer,
    })
    if (params.commit(next, reason, event)) {
      this.effects.stage(next, { value: anchor.value, baseValue, lastValue: next }, () =>
        params.announce({ type: 'selectedCount', count: next.length }),
      )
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
    this.effects.stage(next, null, () => {
      const count = toArray(params.getValue()).length
      params.announce(
        count === 0
          ? { type: 'clearedAll' }
          : { type: count < value.length ? 'selectedCount' : 'selectedAll', count },
      )
    })
  }
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
