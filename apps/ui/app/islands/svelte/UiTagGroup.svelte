<script lang="ts">
  import {
    TagGroup,
    TagGroupEmpty,
    TagGroupTag,
    TagGroupTagContent,
    TagGroupTagRemove,
    TagGroupTagText,
  } from '@hamur/ui/svelte/tag-group'

  let labels = $state(['bug', 'docs', 'performance'])
</script>

<!-- shadcn has no Tag Group; its chips are the Tags Input's and its remove buttons the Button's. -->
<TagGroup
  aria-label="Labels"
  onRemove={(values: string[]) => (labels = labels.filter((label) => !values.includes(label)))}
  class="w-md max-w-full"
>
  {#each labels as label (label)}
    <TagGroupTag value={label}>
      <TagGroupTagContent>
        <TagGroupTagText />
        <TagGroupTagRemove />
      </TagGroupTagContent>
    </TagGroupTag>
  {/each}
  <TagGroupEmpty>No labels.</TagGroupEmpty>
</TagGroup>
