<script lang="ts">
  import { Editable, EditableInput, EditablePreview } from '@hamur/ui/svelte/editable'

  const bio = 'Mathematician and writer.\nWrote the first published program.'
</script>

{#snippet textarea(props: Record<string, unknown>)}
  <textarea {...props}></textarea>
{/snippet}

<!-- Enter types a line break; Ctrl+Enter or Cmd+Enter saves, and the textarea grows with its text. -->
<Editable defaultValue={bio} placeholder="Add a bio" autoResize class="w-md max-w-full">
  <EditablePreview aria-label="Bio" />
  <EditableInput aria-label="Bio" render={textarea} />
</Editable>
