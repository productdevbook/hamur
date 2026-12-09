<script lang="ts">
  import {
    getColorPickerLabelledBy,
    getColorPickerModelOf,
    getColorPickerTriggerProps,
  } from '@hamur/ui-dom/color-picker'
  import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
  import { isColorPickerPartNamed } from '@hamur/ui-dom'
  import { useBaseUiId, useIdScope } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverTrigger from '../popover/parts/PopoverTrigger.svelte'
  import type { PopoverTriggerProps } from '../popover/types'
  import { useColorPickerInstance } from './colorPickerParts.svelte'
  import type { ColorPickerTriggerProps } from './types'

  /**
   * A button that opens the popup. It is named "Choose color" with the color's name ("Choose color,
   * dark blue") unless it has text or `aria-label`; a `ColorPicker.Swatch` inside shows the color.
   * Renders a `<button>`.
   */
  const uid = $props.id()
  useIdScope(uid)

  let {
    disabled: disabledProp,
    id: idProp,
    ref = $bindable(null),
    children,
    ...rest
  }: ColorPickerTriggerProps = $props()

  const instance = useColorPickerInstance()
  const model = useSelect(instance, getColorPickerModelOf as never)
  const labelledBy = useSelect(instance, getColorPickerLabelledBy as never)
  const id = useBaseUiId(() => idProp)

  $effect.pre(() => {
    ;(instance.api as unknown as ColorPickerApi).setElement('trigger', ref)
  })

  // A snippet's content cannot be read before it renders: the rendered text counts once mounted,
  // and the server and the hydration keep the generated name.
  let renderedText = $state<string | null>(null)
  $effect(() => {
    void children
    void model.value
    renderedText = ref?.textContent ?? ''
  })

  const named = $derived(
    isColorPickerPartNamed({
      label: rest['aria-label'],
      labelledBy: rest['aria-labelledby'],
      text: renderedText,
    }),
  )
  const picker = $derived.by(() => {
    void [model.value, labelledBy.value]
    return getColorPickerTriggerProps(instance, { named, id: id.value, disabled: disabledProp })
  })
</script>

<PopoverTrigger
  aria-label={picker['aria-label']}
  aria-labelledby={picker['aria-labelledby']}
  data-empty={picker['data-empty']}
  {...(rest as PopoverTriggerProps)}
  id={id.value}
  disabled={picker.disabled}
  bind:ref
  {children}
/>
