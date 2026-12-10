<script lang="ts">
  import { untrack } from 'svelte'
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
  } from '../../../svelte/tags-input'

  let { class: className, initial = ['react', 'vue'] }: { class?: string; initial?: string[] } =
    $props()

  let value = $state(untrack(() => [...initial]))
</script>

<TagsInput class={className} {value} onValueChange={(next) => (value = next)} editable>
  <TagsInputList aria-label="Topics">
    {#each value as tag (tag)}
      <TagsInputTag value={tag} disabled={tag === 'vue'}>
        <TagsInputTagContent>
          <TagsInputTagText />
          <TagsInputTagEditInput />
          <TagsInputTagRemove />
        </TagsInputTagContent>
      </TagsInputTag>
    {/each}
  </TagsInputList>
  <TagsInputInput placeholder="Add a topic" />
  <TagsInputClear aria-label="Remove all topics" />
</TagsInput>
