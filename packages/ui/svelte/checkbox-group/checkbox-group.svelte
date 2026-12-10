<script lang="ts" module>
  import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CheckboxGroup as CheckboxGroupPrimitive,
    type CheckboxGroupProps,
  } from '@hamur/ui-svelte/checkbox-group'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CheckboxGroupProps & { class?: ClassValue } = $props()
</script>

<CheckboxGroupPrimitive
  bind:ref
  data-slot="checkbox-group"
  class={cn(checkboxGroupClassName, className)}
  {...restProps}
/>
