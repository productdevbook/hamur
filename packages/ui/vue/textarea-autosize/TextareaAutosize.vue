<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TextareaAutosize as TextareaAutosizePrimitive } from '@hamur/ui-vue/textarea-autosize'
import { textareaAutosizeClassName } from '../../styles/textarea-autosize.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TextareaAutosizePrimitive
    data-slot="textarea-autosize"
    :class="cn(textareaAutosizeClassName, props.class)"
  />
</template>
