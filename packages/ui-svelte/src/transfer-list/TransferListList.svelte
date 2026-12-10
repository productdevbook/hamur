<script lang="ts" generics="Item">
  import { styleToString } from '@hamur/ui-core'
  import { getListboxHiddenInputs } from '@hamur/ui-dom'
  import {
    isTransferListListDisabled,
    isTransferListListReadOnly,
    transferListListPrimitive as primitive,
  } from '@hamur/ui-dom/transfer-list-primitive'
  import { visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import Part from '../internals/Part.svelte'
  import { provideInstance, usePart, usePrimitive, useSelect } from '../internals/primitive.svelte'
  import TransferListListContent from './TransferListListContent.svelte'
  import { useTransferListList, useTransferListListOptions } from './transferListParts.svelte'
  import type { TransferListListProps } from './types'

  /**
   * The listbox of one side: a multi-select Listbox of the side's items that the Filter keeps.
   * Renders a `<div>` element.
   */
  let {
    selection,
    defaultSelection,
    onSelectionChange,
    orientation,
    loopFocus,
    virtualized,
    highlightedValue,
    onHighlightChange,
    onItemHighlighted,
    ref = $bindable(null),
    children,
    ...rest
  }: TransferListListProps<Item> = $props()
  const uid = $props.id()
  const internal = useTransferListListOptions(() => ({ onSelectionChange }))
  const options = (): any => ({
    selection,
    defaultSelection,
    onSelectionChange,
    orientation,
    loopFocus,
    virtualized,
    highlightedValue,
    onHighlightChange,
    onItemHighlighted,
    ...internal(),
  })
  const instance = usePrimitive(primitive, options, uid)
  provideInstance(instance)
  const hooked = useTransferListList(instance, () => rest)
  const part = usePart('transfer-list-list', 'root', () => ({}), () => ({ ...hooked(), children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
  const disabled = useSelect(instance, isTransferListListDisabled)
  const readOnly = useSelect(instance, isTransferListListReadOnly)
  const hidden = $derived(
    getListboxHiddenInputs({
      value: [],
      multiple: true,
      name: undefined,
      id: (rest.id as string | undefined) ?? `base-ui-${uid}`,
      required: false,
      itemToStringValue: undefined,
    }),
  )
</script>

{#snippet content()}<TransferListListContent {children} />{/snippet}<Part {part} tag="div" /><input
  id={hidden.input.id}
  type="hidden"
  value={hidden.input.value}
  disabled={disabled.value}
  readonly={readOnly.value}
  style={styleToString(visuallyHiddenInputPinned as Record<string, unknown>)}
  tabindex={-1}
  aria-hidden="true"
/>
