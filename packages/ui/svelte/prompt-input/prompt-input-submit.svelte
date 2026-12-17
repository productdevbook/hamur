<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    PromptInput as PromptInputPrimitive,
    type PromptInputSubmitProps,
  } from '@hamur/ui-svelte/prompt-input'
  import { promptInputSendIconClassName, promptInputStopIconClassName, promptInputSubmitClassName } from '../../styles/prompt-input.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'icon',
    children,
    ...restProps
  }: PromptInputSubmitProps & {
    ref?: HTMLButtonElement | null
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<PromptInputPrimitive.Submit
  bind:ref
  data-slot="prompt-input-submit"
  class={cn(buttonVariants({ variant, size }), promptInputSubmitClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={promptInputSendIconClassName}><path d="m5 12 7-7 7 7" /><path d="M12 19V5" /></svg><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={promptInputStopIconClassName}><rect width="14" height="14" x="5" y="5" rx="2" /></svg>
  {/if}
</PromptInputPrimitive.Submit>
