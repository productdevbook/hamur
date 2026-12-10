<script lang="ts">
  import { TagGroup } from '../../../src/tag-group'
</script>

<TagGroup.Root aria-label="Filters" selectable multiple defaultValue={['bug']} onRemove={() => {}}>
  {#each ['open', 'bug', 'docs'] as filter (filter)}
    <TagGroup.Tag value={filter}>
      <TagGroup.TagContent>
        <TagGroup.TagText>{filter}</TagGroup.TagText>
        <TagGroup.TagRemove>×</TagGroup.TagRemove>
      </TagGroup.TagContent>
    </TagGroup.Tag>
  {/each}
  <TagGroup.Empty>No filters</TagGroup.Empty>
</TagGroup.Root>
<TagGroup.Root aria-label="Empty">
  <TagGroup.Empty>No filters</TagGroup.Empty>
</TagGroup.Root>
<p>after</p>
