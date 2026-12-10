<script lang="ts">
  import { cascaderTriggerView, getCascaderTriggerAttrs } from '@hamur/ui-dom/cascader'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverTrigger from '../popover/parts/PopoverTrigger.svelte'
  import type { PopoverTriggerProps } from '../popover/types'
  import { cascaderApi, useCascaderInstance } from './cascaderParts.svelte'
  import type { CascaderTriggerProps } from './types'

  /**
   * A button that opens the popup and shows the value. It is a `combobox` whose popup is a
   * `tree`. Renders a `<button>`.
   */
  let {
    disabled: disabledProp,
    ref = $bindable(null),
    onkeydown,
    onfocus,
    onblur,
    ...rest
  }: CascaderTriggerProps = $props()

  const instance = useCascaderInstance('Trigger')
  const api = instance ? cascaderApi(instance) : undefined
  const view = instance ? useSelect(instance, cascaderTriggerView) : undefined

  const triggerProps = $derived.by(() => {
    void view?.value
    return instance ? getCascaderTriggerAttrs(instance, { disabled: disabledProp }) : {}
  })
</script>

{#if instance && api}
  <PopoverTrigger
    {...(triggerProps as PopoverTriggerProps)}
    {...(rest as PopoverTriggerProps)}
    disabled={triggerProps.disabled as boolean}
    onkeydown={(event: KeyboardEvent) => {
      ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
      api.triggerKeyDown(event, disabledProp)
    }}
    onfocus={(event: FocusEvent) => {
      ;(onfocus as ((event: FocusEvent) => void) | undefined)?.(event)
      api.triggerFocus()
    }}
    onblur={(event: FocusEvent) => {
      ;(onblur as ((event: FocusEvent) => void) | undefined)?.(event)
      api.triggerBlur(event)
    }}
    bind:ref={
      () => ref,
      (element) => {
        ref = element
        api.setTrigger(element)
      }
    }
  />
{/if}
