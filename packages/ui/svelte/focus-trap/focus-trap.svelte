<script lang="ts" module>
  import { focusTrapClassName } from '../../styles/focus-trap.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { FocusTrap as FocusTrapPrimitive, type FocusTrapProps } from '@hamur/ui-svelte/focus-trap'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FocusTrapProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FocusTrapPrimitive
  bind:ref
  data-slot="focus-trap"
  class={cn(focusTrapClassName, className)}
  {...restProps}
/>
