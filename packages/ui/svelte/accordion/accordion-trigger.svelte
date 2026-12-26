<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Accordion as AccordionPrimitive,
    type AccordionHeaderProps,
    type AccordionTriggerProps,
  } from '@hamur/ui-svelte/accordion'
  import {
    accordionHeaderClassName,
    accordionTriggerClassName,
    accordionTriggerIconClassName,
    accordionTriggerOpenIconClassName,
  } from '../../styles/accordion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    headerRender,
    children,
    ...restProps
  }: AccordionTriggerProps & { class?: ClassValue; headerRender?: AccordionHeaderProps['render'] } = $props()
</script>

<AccordionPrimitive.Header render={headerRender} class={accordionHeaderClassName}>
  <AccordionPrimitive.Trigger
    bind:ref
    data-slot="accordion-trigger"
    class={cn(accordionTriggerClassName, className)}
    {...restProps}
  >
    {@render children?.()}<svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-slot="accordion-trigger-icon"
      class={accordionTriggerIconClassName}
    >
      <path d="m6 9 6 6 6-6" />
    </svg><svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-slot="accordion-trigger-icon"
      class={accordionTriggerOpenIconClassName}
    >
      <path d="m18 15-6-6-6 6" />
    </svg>
  </AccordionPrimitive.Trigger>
</AccordionPrimitive.Header>
