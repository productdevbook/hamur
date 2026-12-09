<script lang="ts">
  import { TagGroup } from '@hamur/ui-svelte/tag-group'
  import { play } from '../play'

  const initial = ['bug', 'docs', 'performance', 'good first issue']
  let labels = $state(initial)
</script>

<div class="stack">
  <TagGroup.Root
    class="tag-group"
    aria-label="Labels"
    {...play('Root', {
      onRemove: (values: string[]) => (labels = labels.filter((label) => !values.includes(label))),
    })}
  >
    {#each labels as label (label)}
      <TagGroup.Tag value={label} class="tag-group-tag" {...play('Tag')}>
        <TagGroup.TagContent class="tag-group-chip" {...play('TagContent')}>
          <TagGroup.TagText class="tag-group-text" {...play('TagText')} />
          <TagGroup.TagRemove class="tag-group-remove" {...play('TagRemove')}>
            <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </TagGroup.TagRemove>
        </TagGroup.TagContent>
      </TagGroup.Tag>
    {/each}
    <TagGroup.Empty class="tag-group-empty" {...play('Empty')}>No labels.</TagGroup.Empty>
  </TagGroup.Root>
  <div>
    <button type="button" class="button" onclick={() => (labels = initial)}>Reset labels</button>
  </div>
</div>
