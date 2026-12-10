<script lang="ts">
  import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue } from '../../../svelte/progress'

  // `label`: a label child; `value`: a value child; `parts`: the exported track and indicator.
  let {
    value,
    class: className,
    mode,
  }: { value: number; class?: string; mode: 'label' | 'value' | 'parts' } = $props()
</script>

<Progress {value} class={className}>
  {#if mode === 'label'}
    <ProgressLabel>Storage</ProgressLabel>
  {:else if mode === 'value'}
    <ProgressValue />
  {:else}
    <ProgressTrack class="mt-7">
      <ProgressIndicator class="mt-7" />
    </ProgressTrack>
  {/if}
</Progress>
