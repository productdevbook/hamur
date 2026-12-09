<script setup lang="ts">
import { h } from 'vue'
import { Editable, EditableInput, EditablePreview } from '@/components/ui/editable'

const bio = 'Mathematician and writer.\nWrote the first published program.'
const textarea = h('textarea')
</script>

<!-- Enter types a line break; Ctrl+Enter or Cmd+Enter saves, and the textarea grows with its text. -->
<template>
  <Editable :default-value="bio" placeholder="Add a bio" auto-resize class="w-md max-w-full">
    <EditablePreview aria-label="Bio" />
    <EditableInput aria-label="Bio" :render="textarea" />
  </Editable>
</template>
