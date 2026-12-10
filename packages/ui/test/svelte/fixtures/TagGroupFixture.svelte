<script lang="ts">
  import {
    TagGroup,
    TagGroupEmpty,
    TagGroupTag,
    TagGroupTagContent,
    TagGroupTagRemove,
    TagGroupTagText,
  } from '../../../svelte/tag-group'

  let {
    class: className,
    tags = [],
    removable = false,
    onRemove,
  }: {
    class?: string
    tags?: { value: string; label: string; disabled?: boolean }[]
    removable?: boolean
    onRemove?: (values: string[]) => void
  } = $props()
</script>

{#if removable}
  <TagGroup class={className} aria-label="Labels" {onRemove}>
    {#each tags as tag (tag.value)}
      <TagGroupTag value={tag.value}>
        <TagGroupTagContent>
          <TagGroupTagText>{tag.label}</TagGroupTagText>
          <TagGroupTagRemove />
        </TagGroupTagContent>
      </TagGroupTag>
    {/each}
    <TagGroupEmpty>No labels</TagGroupEmpty>
  </TagGroup>
{:else}
  <TagGroup class={className} aria-label="Filters" selectable multiple>
    {#each tags as tag (tag.value)}
      <TagGroupTag value={tag.value} disabled={tag.disabled}>
        <TagGroupTagContent>
          <TagGroupTagText>{tag.label}</TagGroupTagText>
        </TagGroupTagContent>
      </TagGroupTag>
    {/each}
  </TagGroup>
{/if}
