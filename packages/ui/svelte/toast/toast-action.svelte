<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Toast as ToastPrimitive, type ToastActionProps } from '@hamur/ui-svelte/toast'
  import { toastActionClassName } from '../../styles/toast.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // An `outline` `sm` Button unless given another `render`.
  let {
    ref = $bindable(null),
    class: className,
    render,
    ...restProps
  }: ToastActionProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['button'] | null } = $props()
</script>

{#snippet button(props: Record<string, any>)}
  <Button {...props} variant="outline" size="sm" />
{/snippet}

<ToastPrimitive.Action
  bind:ref
  data-slot="toast-action"
  render={render ?? button}
  class={cn(toastActionClassName, className)}
  {...restProps}
/>
