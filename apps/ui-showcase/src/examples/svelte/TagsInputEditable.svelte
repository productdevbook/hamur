<script lang="ts">
  import { TagsInput } from '@hamur/ui-svelte/tags-input'
  import { play } from '../play'

  let emails = $state(['ada@example.com', 'grace@example.com'])
</script>

<div class="stack">
  <TagsInput.Root
    class="tags-input"
    value={emails}
    editable
    {...play('Root', { onValueChange: (next: string[]) => (emails = next) })}
  >
    <TagsInput.List class="tags-input-list" aria-label="Recipients" {...play('List')}>
      {#each emails as email (email)}
        <TagsInput.Tag value={email} class="tags-input-tag" {...play('Tag')}>
          <TagsInput.TagContent class="tags-input-chip" {...play('TagContent')}>
            <TagsInput.TagText class="tags-input-text" {...play('TagText')} />
            <TagsInput.TagEditInput class="tags-input-edit" {...play('TagEditInput')} />
            <TagsInput.TagRemove class="tags-input-remove" {...play('TagRemove')}>
              <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </TagsInput.TagRemove>
          </TagsInput.TagContent>
        </TagsInput.Tag>
      {/each}
    </TagsInput.List>
    <TagsInput.Input
      class="tags-input-input"
      aria-label="Add a recipient"
      placeholder="Add a recipient"
      {...play('Input')}
    />
  </TagsInput.Root>
  <p class="muted">
    Press Enter on a recipient, or double-click it, to edit it; Enter saves and Escape cancels.
  </p>
  <p class="muted">To: {emails.join(', ') || 'nobody'}</p>
</div>
