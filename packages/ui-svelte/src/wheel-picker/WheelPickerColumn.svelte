<script lang="ts" generics="Value">
  import { stringifyAsValue } from '@hamur/ui-core'
  import { wheelPickerColumnPrimitive as primitive } from '@hamur/ui-dom/wheel-picker'
  import { wheelPickerPrehydrationScript } from '@hamur/ui-dom/wheel-picker-prehydration'
  import { useCSPContext } from '../internals/csp.svelte'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useIsHydrating } from '../internals/internals.svelte'
  import Part from '../internals/Part.svelte'
  import { provideInstance, useInstance, usePart, usePrimitive } from '../internals/primitive.svelte'
  import type { WheelPickerColumnProps } from './types'

  let {
    items,
    value = $bindable(),
    value: valueProp,
    defaultValue,
    onValueChange,
    disabled,
    readOnly,
    name,
    form,
    isItemDisabled,
    isItemEqualToValue,
    itemToStringLabel,
    itemToStringValue,
    renderBeforeHydration,
    children,
    ref = $bindable(null),
    ...rest
  }: WheelPickerColumnProps<Value> & { ref?: HTMLDivElement | null | undefined } = $props()
  const uid = $props.id()
  const picker = useInstance('wheel-picker')
  if (!picker) {
    throw new Error(
      'Base UI: WheelPickerRootContext is missing. WheelPicker parts must be placed within <WheelPicker.Root>.',
    )
  }
  const instance = usePrimitive(
    primitive,
    () => ({
      items,
      value: valueProp,
      defaultValue,
      onValueChange: (next: any, details: any) => {
        onValueChange?.(next, details)
        if (!details.isCanceled) value = next
      },
      disabled,
      readOnly,
      name,
      form,
      isItemDisabled: isItemDisabled as any,
      isItemEqualToValue: isItemEqualToValue as any,
      itemToStringLabel: itemToStringLabel as any,
      itemToStringValue: itemToStringValue as any,
      renderBeforeHydration,
      root: picker,
    }),
    uid,
  )
  provideInstance(instance)
  const part = usePart('wheel-picker-column', 'root', () => ({}), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
  const hydrating = useIsHydrating(uid)
  const csp = useCSPContext()
  // The server renders the script after the Column, which it reads as its previous sibling. The
  // closing tag is split: a literal one would end this script block.
  const markup = $derived(
    hydrating.value && renderBeforeHydration
      ? `<script${csp.nonce ? ` nonce="${csp.nonce}"` : ''}>${wheelPickerPrehydrationScript}</${'script'}>`
      : undefined,
  )
</script>

{#snippet content()}
  {#each items as item (stringifyAsValue(item, itemToStringValue))}
    {@render children(item)}
  {/each}
{/snippet}

<Part {part} tag="div" />{#if markup}{@html markup}{/if}<HiddenInput
  name="wheel-picker-column"
  slot="hiddenInput"
/>
