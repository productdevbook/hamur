<script lang="ts">
  import { getTreeSelectTriggerAttrs, treeSelectTriggerView } from '@hamur/ui-dom/tree-select'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverTrigger from '../popover/parts/PopoverTrigger.svelte'
  import type { PopoverTriggerProps } from '../popover/types'
  import { treeSelectApi, useTreeSelectInstance } from './treeSelectParts.svelte'
  import type { TreeSelectTriggerProps } from './types'

  /**
   * A button that opens the popup and shows the value. It is a `combobox` whose popup is a
   * `tree`. Renders a `<button>`.
   */
  let {
    disabled: disabledProp,
    ref = $bindable(null),
    onkeydown,
    ...rest
  }: TreeSelectTriggerProps = $props()

  const instance = useTreeSelectInstance()
  const api = treeSelectApi(instance)
  const view = useSelect(instance, treeSelectTriggerView)

  const triggerProps = $derived.by(() => {
    void view.value
    return getTreeSelectTriggerAttrs(instance, { disabled: disabledProp })
  })
</script>

<PopoverTrigger
  {...(triggerProps as PopoverTriggerProps)}
  {...(rest as PopoverTriggerProps)}
  disabled={triggerProps.disabled as boolean}
  onkeydown={(event: KeyboardEvent) => {
    ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
    api.triggerKeyDown(event, disabledProp)
  }}
  bind:ref={
    () => ref,
    (element) => {
      ref = element
      api.setTrigger(element)
    }
  }
/>
