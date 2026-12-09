<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Editable as EditablePrimitive } from '@hamur/ui-vue/editable'
import { editableClassName } from '../../styles/editable.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/editable.md, decision 50).
// `v-model:value`, `v-model:input-value`, `v-model:editing` and every Base UI prop and event fall
// through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EditablePrimitive.Root data-slot="editable" :class="cn(editableClassName, props.class)">
    <slot />
  </EditablePrimitive.Root>
</template>
