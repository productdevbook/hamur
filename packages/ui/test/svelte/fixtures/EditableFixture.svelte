<script lang="ts">
  import {
    Editable,
    EditableCancelTrigger,
    EditableEditTrigger,
    EditableInput,
    EditablePreview,
    EditableSubmitTrigger,
  } from '../../../svelte/editable'

  let { class: className }: { class?: string } = $props()
</script>

<Editable class={className} defaultValue="Ada">
  <EditablePreview aria-label="Display name" />
  <EditableInput aria-label="Display name" />
  <EditableEditTrigger />
  <EditableSubmitTrigger />
  <EditableCancelTrigger />
</Editable>
