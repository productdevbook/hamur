<script lang="ts">
  import { Composite } from '@hamur/ui-svelte/composite'

  const plans = ['Free', 'Pro', 'Team', 'Enterprise']
  let index = $state(0)
  let reason = $state('none yet')
  let plan = $state(plans[0])
</script>

<div class="stack">
  <Composite.Root
    class="composite-radios"
    role="radiogroup"
    aria-label="Plan"
    highlightedIndex={index}
    onHighlightedIndexChange={(next, eventDetails) => {
      index = next
      reason = eventDetails.reason
      if (eventDetails.reason === 'keyboard') plan = plans[next]
    }}
  >
    {#each plans as name (name)}
      <Composite.Item
        class="composite-radio"
        role="radio"
        aria-checked={plan === name}
        onclick={() => (plan = name)}
      >
        {name}
      </Composite.Item>
    {/each}
  </Composite.Root>
  <p class="muted">Active index: {index} · reason: {reason}</p>
  <p class="muted">Plan: {plan}</p>
</div>
