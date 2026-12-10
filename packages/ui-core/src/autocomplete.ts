import { REASONS } from './events'
import { stringifyAsLabel } from './value-label'

/**
 * The Autocomplete is a Combobox without a selection, whose value is the input text. These rules
 * turn its `mode` into what the list and the input do.
 */

export type AutocompleteMode = 'list' | 'both' | 'inline' | 'none'

/**
 * Inline completion writes the highlighted label into the input, which `readOnly` must prevent.
 * The items of the `inline` and `none` modes are not filtered.
 */
export function getAutocompleteBehavior(mode: AutocompleteMode, readOnly: boolean | undefined) {
  return {
    enableInline: (mode === 'inline' || mode === 'both') && !readOnly,
    staticItems: mode === 'inline' || mode === 'none',
  }
}

/**
 * The input value shown: the inline completion takes precedence when present, then the controlled
 * value, then the one the autocomplete keeps for an uncontrolled use.
 */
export function resolveAutocompleteInputValue(params: {
  enableInline: boolean
  inlineInputValue: string
  isControlled: boolean
  value: string | number | readonly string[] | undefined
  internalValue: string | number | readonly string[]
}) {
  if (params.enableInline && params.inlineInputValue !== '') {
    return params.inlineInputValue
  }
  if (params.isControlled) {
    return params.value ?? ''
  }
  return params.internalValue
}

/** The query the list is filtered by: the typed value, not the inline completion. */
export function resolveAutocompleteQuery(params: {
  isControlled: boolean
  value: unknown
  internalValue: unknown
}) {
  return String((params.isControlled ? params.value : params.internalValue) ?? '').trim()
}

/** The filter passed on: none for static items or an explicit `null` filter. */
export function resolveAutocompleteFilter<Filter>(
  staticItems: boolean,
  filter: Filter | null | undefined,
  defaultFilter: Filter,
): Filter | null {
  return staticItems || filter === null ? null : (filter ?? defaultFilter)
}

/**
 * The inline completion a highlight asks for: the label of the highlighted item, or none. A pointer
 * highlight leaves the input alone (`undefined`).
 */
export function resolveInlineCompletion(params: {
  enableInline: boolean
  highlightedValue: unknown
  reason: string
  itemToStringValue: ((item: any) => string) | undefined
}): string | undefined {
  if (params.reason === REASONS.pointer) {
    return undefined
  }
  return params.enableInline && params.highlightedValue != null
    ? stringifyAsLabel(params.highlightedValue, params.itemToStringValue)
    : ''
}

/**
 * Whether the inline completion has to be dropped: a controlled value or a mode without inline
 * completion cannot keep one.
 */
export function shouldDropInlineCompletion(params: {
  isControlled: boolean
  enableInline: boolean
  pendingInlineInputValue: string
}) {
  return (params.isControlled || !params.enableInline) && params.pendingInlineInputValue !== ''
}
