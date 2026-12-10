<script lang="ts">
  import { TagsInput } from '../../../src/tags-input'
</script>

<form>
  <TagsInput.Root defaultValue={['react', 'vue', 'svelte']} name="topics" editable>
    <TagsInput.List aria-label="Topics">
      {#each ['react', 'vue', 'svelte'] as topic (topic)}
        <TagsInput.Tag value={topic} disabled={topic === 'react'}>
          <TagsInput.TagContent>
            <TagsInput.TagText />
            <TagsInput.TagEditInput />
            <TagsInput.TagRemove>×</TagsInput.TagRemove>
          </TagsInput.TagContent>
        </TagsInput.Tag>
      {/each}
    </TagsInput.List>
    <TagsInput.Input />
    <TagsInput.Clear aria-label="Clear all" />
  </TagsInput.Root>
</form>
<TagsInput.Root>
  <TagsInput.List aria-label="Empty" />
  <TagsInput.Input />
</TagsInput.Root>
<p>after</p>
