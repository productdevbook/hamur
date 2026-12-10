<script lang="ts" module>
  import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TextareaAutosize as TextareaAutosizePrimitive,
    type TextareaAutosizeProps,
  } from '@hamur/ui-svelte/textarea-autosize'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TextareaAutosizeProps & {
    class?: ClassValue
    ref?: HTMLElementTagNameMap['textarea'] | null
  } = $props()
</script>

<TextareaAutosizePrimitive
  bind:ref
  data-slot="textarea-autosize"
  class={cn(textareaAutosizeClassName, className)}
  {...restProps}
/>
