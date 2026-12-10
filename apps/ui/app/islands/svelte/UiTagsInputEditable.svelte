<script lang="ts">
  import {
    TagsInput,
    TagsInputClear,
    TagsInputInput,
    TagsInputList,
    TagsInputTag,
    TagsInputTagContent,
    TagsInputTagEditInput,
    TagsInputTagRemove,
    TagsInputTagText,
  } from '@hamur/ui/svelte/tags-input'

  let topics = $state(['react', 'vue'])
</script>

<!-- Enter or a double-click on a tag edits it; typing a topic already there is refused. -->
<TagsInput
  value={topics}
  onValueChange={(next: string[]) => (topics = next)}
  editable
  class="w-md max-w-full"
>
  <TagsInputList aria-label="Topics">
    {#each topics as topic (topic)}
      <TagsInputTag value={topic}>
        <TagsInputTagContent>
          <TagsInputTagText />
          <TagsInputTagEditInput />
          <TagsInputTagRemove />
        </TagsInputTagContent>
      </TagsInputTag>
    {/each}
  </TagsInputList>
  <TagsInputInput aria-label="Add a topic" placeholder="Add a topic" />
  <TagsInputClear aria-label="Remove all topics" />
</TagsInput>
