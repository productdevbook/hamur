<script setup lang="ts">
import {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
} from '@/components/ui/editable'
</script>

<!-- shadcn has no Editable; the Preview keeps the Input's box and the triggers are the Button's. -->
<template>
  <Editable default-value="Ada Lovelace" class="w-72 max-w-full">
    <EditablePreview aria-label="Display name" />
    <EditableInput aria-label="Display name" />
    <EditableEditTrigger />
    <EditableSubmitTrigger />
    <EditableCancelTrigger />
  </Editable>
</template>
