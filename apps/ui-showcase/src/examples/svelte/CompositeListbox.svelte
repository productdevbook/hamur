<script lang="ts">
  import { Composite } from '@hamur/ui-svelte/composite'

  const fruits = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Grape', 'Lemon', 'Mango']
  let selected = $state(fruits[0])
</script>

<div class="stack">
  <Composite.Root
    class="composite-list"
    role="listbox"
    aria-label="Fruit"
    orientation="vertical"
    loopFocus
    typeahead
    enableHomeAndEndKeys
    onHighlightedIndexChange={(index, eventDetails) => {
      if (eventDetails.reason === 'keyboard') selected = fruits[index]
    }}
  >
    {#each fruits as fruit (fruit)}
      <Composite.Item
        class="composite-option"
        role="option"
        aria-selected={selected === fruit}
        onclick={() => (selected = fruit)}
      >
        {fruit}
      </Composite.Item>
    {/each}
  </Composite.Root>
  <p class="muted">Selected: {selected}</p>
</div>
