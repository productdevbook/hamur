<script lang="ts">
  import {
    Editable,
    EditableCancelTrigger,
    EditableEditTrigger,
    EditableInput,
    EditablePreview,
    EditableSubmitTrigger,
  } from '@hamur/ui/svelte/editable'
</script>

<!-- shadcn has no Editable; the Preview keeps the Input's box and the triggers are the Button's. -->
<Editable defaultValue="Ada Lovelace" placeholder="Add a display name" class="w-72 max-w-full">
  <EditablePreview />
  <EditableInput aria-label="Display name" />
  <EditableEditTrigger />
  <EditableSubmitTrigger />
  <EditableCancelTrigger />
</Editable>
