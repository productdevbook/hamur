<script lang="ts">
  import { getTreeSelectPopupAttrs } from '@hamur/ui-dom/tree-select'
  import PopoverPopup from '../popover/parts/PopoverPopup.svelte'
  import type { PopoverPopupProps } from '../popover/types'
  import { treeSelectApi, useTreeSelectInstance } from './treeSelectParts.svelte'
  import type { TreeSelectPopupProps } from './types'

  /**
   * The container of the tree and the optional Input. Focus moves to the Input, else to the
   * selected item, when it opens, and returns to the trigger when it closes. Renders a `<div>`.
   */
  let { initialFocus, onkeydown, ref = $bindable(null), ...rest }: TreeSelectPopupProps = $props()

  const instance = useTreeSelectInstance()
  const popupProps = $derived(getTreeSelectPopupAttrs(instance, { initialFocus }))
</script>

<PopoverPopup
  {...rest}
  initialFocus={popupProps.initialFocus as PopoverPopupProps['initialFocus']}
  onkeydown={(event: KeyboardEvent) => {
    ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
    treeSelectApi(instance).popupKeyDown(event)
  }}
  bind:ref
/>
