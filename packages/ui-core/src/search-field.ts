import { REASONS, createChangeEventDetails, createGenericEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import type { Props } from './props'

/**
 * The pure decisions of Search Field, a component upstream does not have
 * (`docs/design/log/search-field.md`): the Input's type, role and keyboard defaults, what Enter
 * and Escape do, when the Clear is shown, its name and `aria-controls`, the state of each part and
 * the change reasons. The listeners, the composition, the focus move and the form reset are dom's
 * `SearchFieldController`.
 */

export type SearchFieldChangeReason =
  | typeof REASONS.none
  | typeof REASONS.clearPress
  | typeof REASONS.escapeKey
  | typeof REASONS.formReset

export type SearchFieldChangeEventDetails = ChangeEventDetails<SearchFieldChangeReason>

export function createSearchFieldChangeDetails(
  reason: SearchFieldChangeReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): SearchFieldChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger)
}

export interface SearchFieldSearchEventDetails {
  reason: typeof REASONS.keyboard
  event: Event
}

export function createSearchFieldSearchDetails(event?: Event | undefined) {
  return createGenericEventDetails(REASONS.keyboard, event) as SearchFieldSearchEventDetails
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface SearchFieldLabels {
  /** The Clear's name when the application gives none. */
  clear: string
}

export const DEFAULT_SEARCH_FIELD_LABELS: SearchFieldLabels = {
  clear: 'Clear search',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getSearchFieldLabels(
  labels: Partial<SearchFieldLabels> | undefined,
): SearchFieldLabels {
  const result = { ...DEFAULT_SEARCH_FIELD_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof SearchFieldLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

export const SEARCH_FIELD_CLEAR_IN_LABEL_WARNING =
  'SearchField: a `SearchField.Clear` is rendered inside a `label`, so the label names the input ' +
  "with the button's text as well, and a press on the label text may activate the Clear. Render " +
  'the Clear beside the Input inside `SearchField.Root`, outside any `label` or `Field.Label`.'

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

export type SearchFieldKeyAction = 'clear' | 'search' | 'none'

export interface SearchFieldKeyActionOptions {
  key: string
  /** Whether the key belongs to an IME composition (dom's composing test). */
  composing: boolean
  /** The Root's committed value. */
  value: string
  readOnly: boolean
  disabled: boolean
  hasOnSearch: boolean
}

/**
 * What a `keydown` on the Input does: Escape on a filled field clears it, Enter searches when the
 * application gave `onSearch`. Nothing while composing, read-only or disabled.
 */
export function getSearchFieldKeyAction(
  options: SearchFieldKeyActionOptions,
): SearchFieldKeyAction {
  const { key, composing, value, readOnly, disabled, hasOnSearch } = options
  if (composing || readOnly || disabled) {
    return 'none'
  }
  if (key === 'Escape') {
    return value === '' ? 'none' : 'clear'
  }
  if (key === 'Enter') {
    return hasOnSearch ? 'search' : 'none'
  }
  return 'none'
}

// ---------------------------------------------------------------------------------------------
// Props and state
// ---------------------------------------------------------------------------------------------

export type SearchFieldInputType = 'text' | 'search'

export interface SearchFieldInputPropsOptions {
  type?: SearchFieldInputType | undefined
  inputMode?: string | undefined
  enterKeyHint?: string | undefined
  autoComplete?: string | undefined
  autoCapitalize?: string | undefined
  autoCorrect?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
}

/**
 * The Input: `role="searchbox"` unless the type is `search`, whose role it already is, and the
 * keyboard and text-assistance defaults the application's values replace.
 */
export function getSearchFieldInputProps(options: SearchFieldInputPropsOptions): Props {
  const type = options.type ?? 'text'
  return {
    type,
    role: type === 'search' ? undefined : 'searchbox',
    inputMode: options.inputMode ?? 'search',
    enterKeyHint: options.enterKeyHint ?? 'search',
    autoComplete: options.autoComplete ?? 'off',
    autoCapitalize: options.autoCapitalize ?? 'off',
    autoCorrect: options.autoCorrect ?? 'off',
    spellCheck: options.spellCheck ?? false,
  }
}

export interface SearchFieldClearVisibleOptions {
  /** The Root's committed value. */
  value: string
  /** The value an IME composition shows, or `null` outside one. */
  composingValue: string | null
  readOnly: boolean
}

/** The Clear is shown while the shown value is not empty and the field is not read-only. */
export function isSearchFieldClearVisible(options: SearchFieldClearVisibleOptions) {
  return !options.readOnly && (options.composingValue ?? options.value) !== ''
}

export interface SearchFieldClearPropsOptions {
  /** `labels.clear`, or `undefined` when the application names the Clear itself. */
  label: string | undefined
  /** The Input's id. */
  controlsId: string | undefined
  /** The Root's, the Field's and the Clear's own `disabled`. */
  disabled: boolean
  readOnly: boolean
  visible: boolean
  /** While server markup hydrates, the Clear is laid out but not shown. */
  hideUntilHydrated: boolean
  /** Called on a click that has something to clear; the adapter hands it to the controller. */
  onClear(event: any): void
}

/**
 * The Clear: out of the tab order, named, pointing at the Input, and a click that clears unless
 * the field is disabled, read-only or already empty.
 */
export function getSearchFieldClearProps(options: SearchFieldClearPropsOptions): Props {
  const { disabled, readOnly, visible } = options
  return {
    tabIndex: -1,
    'aria-controls': options.controlsId,
    'aria-label': options.label,
    style: options.hideUntilHydrated ? { visibility: 'hidden' } : undefined,
    onClick(event: any) {
      if (disabled || readOnly || !visible) {
        return
      }
      options.onClear(event)
    },
  }
}

export interface SearchFieldStateOptions {
  /** The Root's committed value. */
  value: string
  disabled: boolean
  readOnly: boolean
  loading: boolean
}

export interface SearchFieldRootState {
  filled: boolean
  disabled: boolean
  readOnly: boolean
  loading: boolean
}

export function getSearchFieldRootState(options: SearchFieldStateOptions): SearchFieldRootState {
  return {
    filled: options.value !== '',
    disabled: options.disabled,
    readOnly: options.readOnly,
    loading: options.loading,
  }
}

export interface SearchFieldClearState {
  visible: boolean
  disabled: boolean
  loading: boolean
}

export function getSearchFieldClearState(options: SearchFieldClearState): SearchFieldClearState {
  return { visible: options.visible, disabled: options.disabled, loading: options.loading }
}

export interface SearchFieldIconState {
  disabled: boolean
  loading: boolean
}

export function getSearchFieldIconState(options: SearchFieldIconState): SearchFieldIconState {
  return { disabled: options.disabled, loading: options.loading }
}
