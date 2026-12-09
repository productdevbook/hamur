<script lang="ts">
  import { getCascaderPopupAttrs } from '@hamur/ui-dom/cascader'
  import PopoverPopup from '../popover/parts/PopoverPopup.svelte'
  import type { PopoverPopupProps } from '../popover/types'
  import { cascaderApi, provideCascaderPopup, useCascaderInstance } from './cascaderParts.svelte'
  import type { CascaderPopupProps } from './types'

  /**
   * The container of the columns and the optional Input. Focus moves to the Input, else to the
   * highlighted item, when it opens, and returns to the trigger when it closes. Renders a `<div>`.
   */
  let { initialFocus, onkeydown, ref = $bindable(null), ...rest }: CascaderPopupProps = $props()

  const instance = useCascaderInstance('Popup')
  provideCascaderPopup()
  const popupProps = $derived(instance ? getCascaderPopupAttrs(instance, { initialFocus }) : {})
</script>

{#if instance}
  <PopoverPopup
    {...rest}
    initialFocus={popupProps.initialFocus as PopoverPopupProps['initialFocus']}
    onkeydown={(event: KeyboardEvent) => {
      ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
      cascaderApi(instance).popupKeyDown(event)
    }}
    bind:ref
  />
{/if}
