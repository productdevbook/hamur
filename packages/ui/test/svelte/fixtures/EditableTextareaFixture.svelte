<script lang="ts">
  import { Editable, EditableInput, EditablePreview } from '../../../svelte/editable'
</script>

{#snippet textarea(props: Record<string, unknown>)}
  <textarea {...props}></textarea>
{/snippet}

<Editable placeholder="Add a bio" required>
  <EditablePreview aria-label="Bio" />
  <EditableInput aria-label="Bio" render={textarea} />
</Editable>
