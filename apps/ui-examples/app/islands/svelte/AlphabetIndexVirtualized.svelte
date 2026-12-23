<script lang="ts">
  import { AlphabetIndex } from '@hamur/ui-svelte/alphabet-index'
  import { Virtualizer } from '@hamur/ui-svelte/virtualizer'
  import { play } from './_play'

  const firstNames = ['Alex', 'Kim', 'Noor', 'Robin', 'Sam']
  const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({
    letter,
    items: Array.from({ length: 40 }, (_, index) => `${letter}. ${firstNames[index % 5]} ${index + 1}`),
  }))

  type Group = (typeof groups)[number]
</script>

<AlphabetIndex.Root class="alphabet-index-frame" {...play('Root')}>
  <Virtualizer
    class="alphabet-index-scroller"
    style="height: 498px"
    role="region"
    aria-label="1,040 contacts"
    tabindex={0}
    items={groups}
    itemHeight={36}
    estimatedGroupHeaderHeight={32}
    getGroupKey={(group) => (group as unknown as Group).letter}
  >
    {#snippet groupHeader(group, _index: number, props)}
      <h3 {...props} class="alphabet-index-heading">{(group as unknown as Group).letter}</h3>
    {/snippet}
    {#snippet children(name: string, _index: number, props: Record<string | symbol, any>)}
      <div {...props} class="alphabet-index-row">{name}</div>
    {/snippet}
  </Virtualizer>
  <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
    {#each groups as group (group.letter)}
      <AlphabetIndex.Item class="alphabet-index-item" value={group.letter} {...play('Item')}>
        {group.letter}
      </AlphabetIndex.Item>
    {/each}
  </AlphabetIndex.List>
  <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
</AlphabetIndex.Root>
