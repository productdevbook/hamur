<script lang="ts" module>
  import { inputClassName } from '../../styles/input.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Input as InputPrimitive, type InputProps } from '@hamur/ui-svelte/input'
  import { cn } from '../../styles/utils.ts'

  let { ref = $bindable(null), class: className, ...restProps }: InputProps & { class?: ClassValue } = $props()
</script>

<InputPrimitive bind:ref data-slot="input" class={cn(inputClassName, className)} {...restProps} />
