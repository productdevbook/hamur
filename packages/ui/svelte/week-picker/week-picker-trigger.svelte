<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerTriggerProps,
  } from '@hamur/ui-svelte/week-picker'
  import { weekPickerTriggerClassName } from '../../styles/week-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'
  import WeekPickerValue from './week-picker-value.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WeekPickerTriggerProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Trigger
  bind:ref
  data-slot="week-picker-trigger"
  class={cn(buttonVariants({ variant: 'outline' }), weekPickerTriggerClassName, className)}
  {...restProps}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2v4" />
    <path d="M16 2v4" />
    <rect width="18" height="18" x="3" y="4" rx="2" />
    <path d="M3 10h18" />
    <path d="M8 14h.01" />
    <path d="M12 14h.01" />
    <path d="M16 14h.01" />
    <path d="M8 18h.01" />
    <path d="M12 18h.01" />
    <path d="M16 18h.01" />
  </svg>
  {#if children}
    {@render children()}
  {:else}
    <WeekPickerValue />
  {/if}
</WeekPickerPrimitive.Trigger>
