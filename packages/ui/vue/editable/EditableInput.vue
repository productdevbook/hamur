<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Editable as EditablePrimitive } from '@hamur/ui-vue/editable'
import { editableInputClassName } from '../../styles/editable.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EditablePrimitive.Input
    data-slot="editable-input"
    :class="cn(editableInputClassName, props.class)"
  />
</template>
