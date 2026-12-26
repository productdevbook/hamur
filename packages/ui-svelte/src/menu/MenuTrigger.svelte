<script lang="ts">
  import { menuPrimitive } from '@hamur/ui-dom/menu-base'
  import Part from '../internals/Part.svelte'
  import { usePopupTrigger } from '../internals/primitive-popup.svelte'
  import { useMenuTrigger } from './menuParts.svelte'
  import type { MenuTriggerProps } from './types'

  /** A button that opens the menu. Renders a `<button>` element. */
  let {
    id,
    disabled,
    nativeButton,
    openOnHover,
    delay,
    closeDelay,
    payload,
    handle,
    ref = $bindable(null),
    ...rest
  }: MenuTriggerProps = $props()
  const uid = $props.id()
  const trigger = useMenuTrigger(
    () => handle,
    () => disabled,
  )
  const part = usePopupTrigger(
    menuPrimitive,
    () => handle,
    () => ({
      key: id ?? `base-ui-${uid}`,
      disabled: trigger.disabled,
      nativeButton,
      openOnHover,
      delay,
      closeDelay,
      payload,
      handle,
      ...trigger.slot(),
    }),
    () => trigger.rest(rest),
    {
      ref: (node) => {
        ref = node as typeof ref
        trigger.ref(node)
      },
    },
  )
</script>

<Part {part} tag="button" />
