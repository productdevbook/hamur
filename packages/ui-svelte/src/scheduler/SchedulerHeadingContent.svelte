<script lang="ts">
  import type { Snippet } from 'svelte'
  import { schedulerHeadingText, schedulerModelOf } from '@hamur/ui-dom/scheduler-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { useSchedulerInstance } from './schedulerParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()

  const model = useSelect(useSchedulerInstance('Heading'), schedulerModelOf)
</script>

{#if children}{@render children()}{:else}{schedulerHeadingText(model.value)}{/if}
