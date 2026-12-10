<script lang="ts">
  import {
    TagsInput,
    TagsInputInput,
    TagsInputList,
    TagsInputTag,
    TagsInputTagContent,
    TagsInputTagRemove,
    TagsInputTagText,
  } from '@hamur/ui/svelte/tags-input'

  let topics = $state(['react', 'vue', 'svelte'])
</script>

<!-- shadcn has no Tags Input; its box is the Input's and its remove buttons are the Button's. -->
<TagsInput value={topics} onValueChange={(next: string[]) => (topics = next)} class="w-md max-w-full">
  <TagsInputList aria-label="Topics">
    {#each topics as topic (topic)}
      <TagsInputTag value={topic}>
        <TagsInputTagContent>
          <TagsInputTagText />
          <TagsInputTagRemove />
        </TagsInputTagContent>
      </TagsInputTag>
    {/each}
  </TagsInputList>
  <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
</TagsInput>
