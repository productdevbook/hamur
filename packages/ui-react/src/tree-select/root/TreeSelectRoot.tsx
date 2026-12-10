'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { TreeCascadeValue, TreeLabels } from '@hamur/ui-core'
import { TreeSelectFieldLink, treeSelectPrimitive } from '@hamur/ui-dom/tree-select'
import type { TreeSelectApi } from '@hamur/ui-dom/tree-select'
import { getTreeHiddenInputs, treePrimitive, treeValueOf } from '@hamur/ui-dom/tree'
import type { TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { pickerPopoverOf } from '@hamur/ui-dom/picker-primitive'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { PopoverRoot } from '../../popover/root/PopoverRoot'
import type { PopoverRootActions } from '../../popover/root/PopoverRoot'
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import { NOOP } from '../../internals/noop'
import type {
  TreeRootChangeEventDetails,
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../../tree/root/TreeRoot'

const Context = instanceContext(treeSelectPrimitive)
const TreeContext = instanceContext(treePrimitive)

/** The instance of the TreeSelect the parts are placed in. */
export const useTreeSelectInstance = () => useRootInstance(Context, 'TreeSelect')
export const treeSelectApi = (instance: AnyInstance) => instance.api as unknown as TreeSelectApi

const linkOf = memo((instance: AnyInstance) => new TreeSelectFieldLink(instance))
const selectValue = (state: TreeView, options: TreeOptions) => treeValueOf(state, options)
const selectRevision = (state: TreeView) => state.revision

/** The Root's Field side and the hidden inputs after its children. */
const treeSelectCapability: RootCapability = (instance, options, props) => {
  const { id: idProp, inputRef } = props as {
    id?: string | undefined
    inputRef?: React.Ref<HTMLInputElement> | undefined
  }
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const revision = useSelect(instance, selectRevision)
  const id = useBaseUiId(idProp)!
  const api = treeSelectApi(instance)
  const link = linkOf(instance)
  const input = {
    id,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: undefined,
  } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  const {
    multiple = false,
    cascade = false,
    required = false,
    readOnly = false,
  } = options as {
    multiple?: boolean
    cascade?: boolean
    required?: boolean
    readOnly?: boolean
  }
  const { itemToStringValue, form: formId, name: nameOption } = options as Partial<TreeOptions>
  const disabled = Boolean(field.disabled || options.disabled)
  const name = field.name ?? nameOption
  const { validation } = field
  const inputElementRef = React.useRef<HTMLInputElement | null>(null)
  const ref = useMergedRefs(inputRef, validation.inputRef, inputElementRef)
  const hidden = getTreeHiddenInputs({
    value: cascade && multiple ? api.controller.getFormValue() : value,
    multiple,
    name,
    id,
    required,
    itemToStringValue,
  })
  const after = (
    <React.Fragment>
      <input
        {...validation.getValidationProps(disabled, {
          onFocus: () => instanceBox(instance).trigger?.focus(),
          onChange: NOOP,
        })}
        id={hidden.input.id}
        form={formId}
        name={hidden.input.name}
        type={getHiddenInputType(
          field.setValidityData !== NOOP,
          name,
          undefined,
          required,
          inputRef,
        )}
        value={hidden.input.value}
        disabled={disabled}
        required={hidden.input.required}
        readOnly={readOnly}
        ref={ref}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
      {hidden.entries.map((entry) => (
        <input
          key={entry.key}
          type="hidden"
          form={formId}
          name={entry.name}
          value={entry.value}
          disabled={disabled}
        />
      ))}
    </React.Fragment>
  )
  return {
    props,
    after,
    commit: () => {
      link.sync(input)
      api.controller.syncForm(inputElementRef.current)
    },
    deps: [id, value, revision, field, form, labelable],
  }
}

const instanceBox = (instance: AnyInstance) =>
  (instance.state as unknown as { box: { trigger: HTMLElement | null } }).box

const { Root } = createParts(treeSelectPrimitive, {} as never, treeSelectCapability) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

function Provide(props: {
  instanceRef: React.MutableRefObject<AnyInstance | null>
  children?: React.ReactNode
}) {
  const instance = React.useContext(Context)
  props.instanceRef.current = instance
  return <TreeContext.Provider value={instance}>{props.children}</TreeContext.Provider>
}

function Inner(
  props: Record<string, unknown> & {
    instanceRef: React.MutableRefObject<AnyInstance | null>
    children?: React.ReactNode
  },
) {
  const { instanceRef, children, ...rest } = props
  const store = usePopoverRootContext()
  const open = store.useState('open')
  return (
    <Root {...rest} open={open} popover={pickerPopoverOf(store)} direction={useDirection()}>
      <Provide instanceRef={instanceRef}>{children}</Provide>
    </Root>
  )
}

/**
 * Groups all parts of the tree select: a trigger that opens a tree in a popup.
 * Doesn't render its own HTML element, only the form inputs.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectRoot<Value, Multiple extends boolean | undefined = false>(
  props: TreeSelectRoot.Props<Value, Multiple>,
): React.JSX.Element {
  const {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = true,
    ...rest
  } = props
  const instanceRef = React.useRef<AnyInstance | null>(null)
  const handleOpenChange = useStableCallback((next: boolean, details: any) => {
    const instance = instanceRef.current
    if (instance) treeSelectApi(instance).openChange(next, details, onOpenChange as never)
    else onOpenChange?.(next, details)
  })
  return (
    <PopoverRoot
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      actionsRef={actionsRef}
      modal={modal}
    >
      <Inner {...(rest as Record<string, unknown>)} instanceRef={instanceRef} />
    </PopoverRoot>
  )
}

type TreeSelectInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type TreeSelectOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export type TreeSelectRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.clearPress
  | typeof REASONS.none

export type TreeSelectRootChangeEventDetails = Omit<TreeRootChangeEventDetails, 'reason'> & {
  reason: TreeSelectRootChangeEventReason
}

export type TreeSelectRootOpenChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut
  | typeof REASONS.itemPress
  | typeof REASONS.listNavigation
  | typeof REASONS.closePress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type TreeSelectRootOpenChangeEventDetails =
  BaseUIChangeEventDetails<TreeSelectRootOpenChangeEventReason>

export type TreeSelectRootInputValueChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear

export type TreeSelectRootInputValueChangeEventDetails =
  BaseUIChangeEventDetails<TreeSelectRootInputValueChangeEventReason>

export interface TreeSelectRootProps<Value, Multiple extends boolean | undefined = false> {
  children?: React.ReactNode
  /**
   * The id of the field control, for the hidden input.
   */
  id?: string | undefined
  /**
   * The value of the tree select. Use when controlled.
   * An array when `multiple` is `true`; with `cascade`, in the `cascadeValue` form.
   */
  value?: TreeSelectInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled value when initially rendered.
   */
  defaultValue?: TreeSelectInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value changes.
   */
  onValueChange?:
    | ((
        value: TreeSelectOutputValue<Value, Multiple>,
        eventDetails: TreeSelectRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether multiple items can be selected. The popup stays open after a selection.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * With `multiple`: checking an item checks its enabled descendants.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * What the value holds under `cascade`: `'all'`, `'parents'` or `'leaves'`.
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /**
   * Whether items can be selected. An item's own `selectable` overrides it.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` tree select cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * The values of the open items. Use when controlled.
   */
  expanded?: readonly Value[] | undefined
  /**
   * The values of the items open when initially rendered.
   */
  defaultExpanded?: readonly Value[] | undefined
  /**
   * Event handler called when items open or close.
   */
  onExpandedChange?:
    | ((expanded: Value[], eventDetails: TreeRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent's row toggles it as well as selecting it.
   * @default true
   */
  expandOnPress?: boolean | undefined
  /**
   * Called when an item whose children are not loaded is expanded. Filtering never loads.
   */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /**
   * Called when `loadChildren` rejects.
   */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /**
   * The whole tree as data, so the value text and the filter know unmounted items.
   */
  items?: readonly Value[] | undefined
  /**
   * The children of an item of `items`: an array, `null` (not loaded) or `undefined` (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * Whether the app renders only some rows (a virtualizer).
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when navigation moves to a row that is not mounted.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /**
   * Converts an item to its text, for the value text, typeahead and the filter.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * Converts an item value to a string for form submission.
   */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Whether an item of `items` is disabled, for items that are not mounted.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Event handler called when the highlighted item changes.
   */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the popup is open. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup opens or closes.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: TreeSelectRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup opens or closes.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   */
  actionsRef?: React.RefObject<PopoverRootActions | null> | undefined
  /**
   * Whether the rest of the page is inert while the popup is open.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * The text of `TreeSelect.Input`. Use when controlled.
   */
  inputValue?: string | undefined
  /**
   * The text of `TreeSelect.Input` when initially rendered.
   */
  defaultInputValue?: string | undefined
  /**
   * Event handler called when the text of `TreeSelect.Input` changes.
   */
  onInputValueChange?:
    | ((value: string, eventDetails: TreeSelectRootInputValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether an item matches the Input's text. By default, a locale-aware, case and diacritic
   * insensitive "contains" over the item's text. `null` leaves filtering to the app.
   */
  filter?:
    | null
    | ((item: Value, query: string, itemToString?: (item: Value) => string) => boolean)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The popup still opens.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * The texts of the tree's status region.
   */
  labels?: Partial<TreeLabels> | undefined
}

export namespace TreeSelectRoot {
  export type Props<Value, Multiple extends boolean | undefined = false> = TreeSelectRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = TreeSelectRootChangeEventReason
  export type ChangeEventDetails = TreeSelectRootChangeEventDetails
  export type OpenChangeEventReason = TreeSelectRootOpenChangeEventReason
  export type OpenChangeEventDetails = TreeSelectRootOpenChangeEventDetails
  export type InputValueChangeEventReason = TreeSelectRootInputValueChangeEventReason
  export type InputValueChangeEventDetails = TreeSelectRootInputValueChangeEventDetails
}
