<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive, unstable_useHasFieldRoot } from '@hamur/ui-vue/field'
import { fieldDescriptionClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
// Base UI's description needs a Field; shadcn's is a `<p>` that may sit in a FieldSet with none,
// so outside a Field it is that `<p>`.
const inField = unstable_useHasFieldRoot()
</script>

<template>
  <component
    :is="inField ? FieldPrimitive.Description : 'p'"
    data-slot="field-description"
    :class="cn(fieldDescriptionClassName, props.class)"
  >
    <slot />
  </component>
</template>
