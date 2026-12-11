<script lang="ts">
  import { TagGroup } from '@hamur/ui-svelte/tag-group'
  import { play } from './_play'

  const statuses = [
    { value: 'open', label: 'Open' },
    { value: 'in-review', label: 'In review' },
    { value: 'merged', label: 'Merged' },
    { value: 'closed', label: 'Closed' },
    { value: 'archived', label: 'Archived', disabled: true },
  ]
  let selected = $state<string[]>(['open'])
</script>

<div class="stack">
  <TagGroup.Root
    class="tag-group"
    aria-label="Status"
    selectable
    multiple
    value={selected}
    {...play('Root', { onValueChange: (next: string[]) => (selected = next) })}
  >
    {#each statuses as status (status.value)}
      <TagGroup.Tag
        value={status.value}
        disabled={status.disabled}
        class="tag-group-tag"
        {...play('Tag')}
      >
        <TagGroup.TagContent class="tag-group-chip" {...play('TagContent')}>
          <TagGroup.TagText class="tag-group-text" {...play('TagText')}>
            {status.label}
          </TagGroup.TagText>
        </TagGroup.TagContent>
      </TagGroup.Tag>
    {/each}
  </TagGroup.Root>
  <p class="muted">Showing: {selected.join(', ') || 'everything'}</p>
</div>
