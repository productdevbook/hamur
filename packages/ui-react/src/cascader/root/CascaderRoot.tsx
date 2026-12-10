'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { CascaderLabels, TreeCascadeValue } from '@hamur/ui-core'
import { getTreeHiddenInputs } from '@hamur/ui-dom/tree'
import {
  CascaderFieldLink,
  cascaderPrimitive,
  cascaderValueOf,
  warnCascaderPartOutsideRoot,
} from '@hamur/ui-dom/cascader'
import type {
  CascaderApi,
  CascaderHighlightDetails,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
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

const Context = instanceContext(cascaderPrimitive)

/** The instance of the Cascader the parts are placed in. */
export const useCascaderInstance = () => useRootInstance(Context, 'Cascader')
export const cascaderApi = (instance: AnyInstance) => instance.api as unknown as CascaderApi

/** Whether the part is inside a Cascader.Root. */
export const useInCascaderRoot = () => React.useContext(Context) != null

/** A part that warns and renders nothing outside a Cascader.Root. */
export function withCascaderRoot<P extends object>(part: string, Part: React.FC<P>) {
  return function CascaderPart(props: P) {
    if (!React.useContext(Context)) {
      warnCascaderPartOutsideRoot(part)
      return null
    }
    return <Part {...props} />
  }
}

/** Whether the parts render inside `Cascader.Popup` (the columns are inline otherwise). */
export const CascaderPopupContext = React.createContext(false)

const linkOf = memo((instance: AnyInstance) => new CascaderFieldLink(instance))
const selectValue = (state: CascaderView, options: CascaderOptions) =>
  cascaderValueOf(state, options)
const selectRevision = (state: CascaderView) => state.revision
const selectInputValue = (state: CascaderView) => state.inputValue
const selectHasInput = (state: CascaderView) => state.hasInput
const selectOpen = (_: CascaderView, options: CascaderOptions) => options.open

/** The Root's Field side, the hidden inputs after its children, and the sync after each commit. */
const cascaderCapability: RootCapability = (instance, options, props) => {
  const { id: idProp, inputRef } = props as {
    id?: string | undefined
    inputRef?: React.Ref<HTMLInputElement> | undefined
  }
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const revision = useSelect(instance, selectRevision)
  const inputValue = useSelect(instance, selectInputValue)
  const hasInput = useSelect(instance, selectHasInput)
  const open = useSelect(instance, selectOpen)
  const id = useBaseUiId(idProp)!
  const api = cascaderApi(instance)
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
  } = options as Partial<CascaderOptions>
  const { itemToStringValue, form: formId, name: nameOption } = options as Partial<CascaderOptions>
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
          onFocus() {
            const { trigger } = (instance.state as unknown as CascaderView).box
            if (trigger) trigger.focus()
            else api.controller.focusHighlighted()
          },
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
      api.sync()
    },
    // The controller syncs after every commit of the Root, as it did after every render of the
    // columns: the highlight, the loads and the focus follow what this commit rendered.
    deps: [{}, id, value, revision, inputValue, hasInput, open, field, form, labelable],
  }
}

const { Root } = createParts(cascaderPrimitive, {} as never, cascaderCapability) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

function Provide(props: {
  instanceRef: React.MutableRefObject<AnyInstance | null>
  children?: React.ReactNode
}) {
  props.instanceRef.current = React.useContext(Context)
  return props.children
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
 * Groups all parts of the cascader: a trigger that opens columns of a hierarchy in a popup, or the
 * columns alone, inline. Doesn't render its own HTML element, only the form inputs.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderRoot<Value, Multiple extends boolean | undefined = false>(
  props: CascaderRoot.Props<Value, Multiple>,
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
    if (instance) cascaderApi(instance).openChange(next, details, onOpenChange as never)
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

type CascaderInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type CascaderOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export type CascaderRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.clearPress
  | typeof REASONS.formReset

export type CascaderRootChangeEventDetails = BaseUIChangeEventDetails<
  CascaderRootChangeEventReason,
  {
    /** The pressed item. */
    item: unknown
    /** With `cascade`, what the change checked and unchecked. */
    changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
  }
>

export type CascaderRootOpenChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut
  | typeof REASONS.itemPress
  | typeof REASONS.listNavigation
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type CascaderRootOpenChangeEventDetails =
  BaseUIChangeEventDetails<CascaderRootOpenChangeEventReason>

export type CascaderRootInputValueChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear

export type CascaderRootInputValueChangeEventDetails =
  BaseUIChangeEventDetails<CascaderRootInputValueChangeEventReason>

export type CascaderRootHighlightEventDetails = CascaderHighlightDetails

export interface CascaderRootProps<Value, Multiple extends boolean | undefined = false> {
  children?: React.ReactNode
  /**
   * The id of the field control, for the hidden input.
   */
  id?: string | undefined
  /**
   * The items of the first column.
   */
  items: readonly Value[]
  /**
   * The children of an item: an array (a parent), `null` (a parent not loaded) or `undefined`
   * (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * The selected item, or items with `multiple`. Use when controlled.
   */
  value?: CascaderInputValue<Value, Multiple> | null | undefined
  /**
   * The selected item, or items with `multiple`, when initially rendered.
   * @default null
   */
  defaultValue?: CascaderInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value changes.
   */
  onValueChange?:
    | ((
        value: CascaderOutputValue<Value, Multiple>,
        eventDetails: CascaderRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether several items can be selected. The popup stays open after a choice.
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
   * Whether the last selected item of a `multiple` cascader cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether parents can be chosen as well as leaves.
   * @default false
   */
  allowParentSelection?: boolean | undefined
  /**
   * Whether an item can be chosen. When given, it decides alone.
   */
  isItemSelectable?: ((item: Value) => boolean) | undefined
  /**
   * Whether an item is disabled; its descendants are too.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Converts an item to its text: ItemText, typeahead, the path text and values not in the data.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * Converts an item to a string for form submission.
   */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item matches the value.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Called when the highlight lands on a parent whose children are `null`.
   */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /**
   * Called when `loadChildren` rejects.
   */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /**
   * The highlighted item, which decides the open path. Use when controlled.
   */
  highlightedValue?: Value | undefined
  /**
   * Event handler called when the highlight moves.
   */
  onHighlightChange?: ((value: Value) => void) | undefined
  /**
   * Virtualized only: called when the highlight moves, with the item's index and level, so the
   * app can scroll a row that is not mounted into its column.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: CascaderRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether resting the pointer on an item moves the highlight there.
   * @default false
   */
  expandOnHover?: boolean | undefined
  /**
   * How long the pointer rests on an item before it is highlighted, in milliseconds.
   * @default 100
   */
  expandDelay?: number | undefined
  /**
   * Whether Down on the last item of a column moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * The text between the items of a path.
   * @default ' / '
   */
  separator?: string | undefined
  /**
   * The text of `Cascader.Input`. Use when controlled.
   */
  inputValue?: string | undefined
  /**
   * The text of `Cascader.Input` when initially rendered.
   * @default ''
   */
  defaultInputValue?: string | undefined
  /**
   * Event handler called when the text of `Cascader.Input` changes.
   */
  onInputValueChange?:
    | ((value: string, eventDetails: CascaderRootInputValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether an item matches the query: it receives the item, the query and a function that gives
   * an item's path text. By default, a locale-aware, case and diacritic insensitive "contains".
   * `null` leaves filtering to the app.
   */
  filter?:
    | null
    | ((item: Value, query: string, itemToString: (item: Value) => string) => boolean)
    | undefined
  /**
   * The results to show while there is a query, in place of filtering.
   */
  filteredItems?: readonly Value[] | undefined
  /**
   * Whether the app renders only the visible items of each column.
   * @default false
   */
  virtualized?: boolean | undefined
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
    | ((open: boolean, eventDetails: CascaderRootOpenChangeEventDetails) => void)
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
   * The texts of the status region.
   */
  labels?: Partial<CascaderLabels> | undefined
}

export namespace CascaderRoot {
  export type Props<Value, Multiple extends boolean | undefined = false> = CascaderRootProps<
    Value,
    Multiple
  >
  export type ChangeEventReason = CascaderRootChangeEventReason
  export type ChangeEventDetails = CascaderRootChangeEventDetails
  export type OpenChangeEventReason = CascaderRootOpenChangeEventReason
  export type OpenChangeEventDetails = CascaderRootOpenChangeEventDetails
  export type InputValueChangeEventReason = CascaderRootInputValueChangeEventReason
  export type InputValueChangeEventDetails = CascaderRootInputValueChangeEventDetails
  export type HighlightEventDetails = CascaderRootHighlightEventDetails
}
