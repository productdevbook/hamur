<script lang="ts">
  import { Stepper } from '../../src/stepper'

  let { part = 'next' }: { part?: string } = $props()
</script>

{#if part === 'next'}
  <Stepper.Next>Next</Stepper.Next>
{:else if part === 'item'}
  <Stepper.Root>
    <Stepper.Indicator />
  </Stepper.Root>
{/if}
