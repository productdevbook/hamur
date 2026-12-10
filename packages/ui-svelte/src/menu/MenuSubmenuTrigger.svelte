<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
  import { warn } from '@hamur/ui-utils/warn'
  import { isDevelopment } from '../internals/dev'
  import { requireRoot } from '../internals/options.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { useMenuSubmenuTrigger } from './menuParts.svelte'
  import type { MenuSubmenuTriggerProps } from './types'

  /** A menu item that opens a submenu. Renders a `<div>` element. */
  let {
    label,
    disabled,
    nativeButton,
    openOnHover,
    delay,
    closeDelay,
    ref = $bindable(null),
    ...rest
  }: MenuSubmenuTriggerProps = $props()
  const uid = $props.id()
  const hooked = useMenuSubmenuTrigger(
    () => ({ label, disabled, nativeButton, openOnHover, delay, closeDelay }),
    () => rest,
    uid,
  )
  const menuDisabled = useSelect(requireRoot('menu'), (state) => state.disabled)
  $effect(() => {
    if (isDevelopment() && ref && isElementDisabled(ref) && !disabled && !menuDisabled.value) {
      warn(
        'A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
      )
    }
  })
  const part = usePart('menu', 'submenuTrigger', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
  })
</script>

<Part {part} tag="div" />
