import type { PropType } from 'vue'
import { defaultItemEquality } from '@hamur/ui-core'
import type { TreeCascadeValue, TreeLabels } from '@hamur/ui-core'

const anyProp = <T = any>() =>
  ({ type: null, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

const fnProp = <T>() =>
  ({ type: Function, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }

/** The props of TreeSelect.Root that are the tree's: value, expansion, items and loading. */
export const treeStateProps = {
  /**
   * The value of the tree. Use when controlled. An array when `multiple` is `true`; with
   * `cascade`, in the `cascadeValue` form.
   */
  value: anyProp(),
  /** The uncontrolled value of the tree when it's initially rendered. */
  defaultValue: anyProp(),
  /** Whether multiple items can be selected. @default false */
  multiple: { type: Boolean, default: false },
  /**
   * With `multiple`: checking an item checks its enabled descendants, a parent shows checked,
   * unchecked or mixed, and items carry `aria-checked` instead of `aria-selected`. @default false
   */
  cascade: { type: Boolean, default: false },
  /**
   * What the value holds under `cascade`: every checked item (`'all'`), only the topmost checked
   * items (`'parents'`), or only checked leaves (`'leaves'`). @default 'all'
   */
  cascadeValue: {
    type: String as PropType<TreeCascadeValue>,
    default: 'all',
  },
  /**
   * Whether items can be selected. With `false`, Enter and Space only act. An item's own
   * `selectable` overrides it. @default true
   */
  selectable: { type: Boolean, default: true },
  /** Whether the last selected item of a `multiple` tree cannot be deselected. @default false */
  disallowEmptySelection: {
    type: Boolean,
    default: false,
  },
  /** The values of the open items. Use when controlled. */
  expanded: { type: Array as PropType<readonly any[]>, default: undefined },
  /** The values of the items open when the tree is initially rendered. */
  defaultExpanded: { type: Array as PropType<readonly any[]>, default: undefined },
  /**
   * Whether a press on a parent's row toggles it as well as selecting it. A press with Ctrl/Cmd
   * or Shift in a `multiple` tree never toggles. @default true
   */
  expandOnPress: { type: Boolean, default: true },
  /**
   * Called when an item whose children are not loaded is expanded. The item opens when the
   * promise resolves; return the children so the tree can announce their count. Aborted on
   * collapse or unmount.
   */
  loadChildren:
    fnProp<(item: any, options: { signal: AbortSignal }) => Promise<readonly any[] | void>>(),
  /**
   * The whole tree as data, mounted or not. Required with `virtualized`; otherwise it lets the
   * tree know items inside collapsed, unmounted branches.
   */
  items: { type: Array as PropType<readonly any[]>, default: undefined },
  /**
   * The children of an item of `items`: an array (a parent, possibly empty), `null` (a parent not
   * loaded yet) or `undefined` (a leaf).
   */
  getItemChildren: fnProp<(item: any) => readonly any[] | null | undefined>(),
  /**
   * Whether the app renders only some rows (a virtualizer): the visible rows of `items` as a flat
   * list of `Tree.Item`s with their `index`, directly inside the root. @default false
   */
  virtualized: { type: Boolean, default: false },
  /** Converts an item to its text, for typeahead and items that are not mounted. */
  itemToStringLabel: fnProp<(item: any) => string>(),
  /** Converts an item value to a string for form submission. */
  itemToStringValue: fnProp<(item: any) => string>(),
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue: {
    type: Function as PropType<(itemValue: any, value: any) => boolean>,
    default: defaultItemEquality,
  },
  /** Whether an item of `items` is disabled, for items that are not mounted. */
  isItemDisabled: fnProp<(item: any) => boolean>(),
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus: { type: Boolean, default: false },
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced. `expanded`,
   * `collapsed`, `selected` and `deselected` are empty, so not announced.
   */
  labels: { type: Object as PropType<Partial<TreeLabels>>, default: undefined },
  /** Identifies the field when a form is submitted. */
  name: String,
  /** Identifies the form that owns the hidden inputs. */
  form: String,
  /** A ref to access the hidden input element. */
  inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
  /** Called when the value changes. */
  onValueChange: fnProp<(value: any, details: any) => void>(),
  /** Called when items open or close. */
  onExpandedChange: fnProp<(expanded: any[], details: any) => void>(),
  /** Called when `loadChildren` rejects. The item stays collapsed and the next expand retries. */
  onLoadChildrenError: fnProp<(item: any, error: unknown) => void>(),
  /** Called when the focused item changes. `null` when focus leaves the tree. */
  onHighlightChange: fnProp<(value: any) => void>(),
  /**
   * Virtualized only: called when navigation is about to move focus to a row that may not be
   * mounted. Scroll it into view; focus follows.
   */
  onItemHighlighted: fnProp<(item: any, details: any) => void>(),
}
