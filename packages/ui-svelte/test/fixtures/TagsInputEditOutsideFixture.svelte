<script lang="ts">
  import { TagsInput } from '../../src/tags-input'
</script>

<TagsInput.Root data-testid="root">
  <TagsInput.List aria-label="Topics" data-testid="list">
    <TagsInput.TagEditInput data-testid="edit" />
    <TagsInput.TagText data-testid="text">loose</TagsInput.TagText>
  </TagsInput.List>
  <TagsInput.Input data-testid="input" />
</TagsInput.Root>
