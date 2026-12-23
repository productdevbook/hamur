<script lang="ts">
  import { AlphabetIndex } from '@hamur/ui-svelte/alphabet-index'
  import { play } from './_play'

  const groups: Record<string, string[]> = {
    A: ['Accra', 'Amman', 'Athens'],
    B: ['Baku', 'Bergen', 'Bogota'],
    C: ['Cairo', 'Cusco', 'Cork'],
    D: ['Dakar', 'Delhi', 'Dublin'],
    E: ['Essen', 'Evora'],
    F: ['Fez', 'Florence'],
    H: ['Hanoi', 'Helsinki'],
    I: ['Izmir', 'Innsbruck'],
    K: ['Kigali', 'Kyoto'],
    L: ['Lagos', 'Lima', 'Lisbon'],
    M: ['Malmo', 'Manila', 'Montreal'],
  }
  const letters = [...'ABCDEFGHIJKLM']
</script>

<AlphabetIndex.Root
  class="alphabet-index-frame alphabet-index-stuck"
  {...play('Root')}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="alphabet-index-scroller" role="region" aria-label="Cities" tabindex="0">
    <div class="alphabet-index-bar">Cities</div>
    {#each Object.entries(groups) as [letter, names] (letter)}
      <AlphabetIndex.Section value={letter} {...play('Section')}>
        <h3 class="alphabet-index-heading">{letter}</h3>
        <ul class="alphabet-index-names">
          {#each names as name (name)}
            <li>{name}</li>
          {/each}
        </ul>
      </AlphabetIndex.Section>
    {/each}
  </div>
  <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
    {#each letters as letter (letter)}
      <AlphabetIndex.Item class="alphabet-index-item" value={letter} disabled={!groups[letter]} {...play('Item')}>
        {letter}
      </AlphabetIndex.Item>
    {/each}
  </AlphabetIndex.List>
  <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
</AlphabetIndex.Root>
