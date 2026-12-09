<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { formDescriptionClassName } from '../../styles/form.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FieldPrimitive.Description
    data-slot="form-description"
    :class="cn(formDescriptionClassName, props.class)"
  >
    <slot />
  </FieldPrimitive.Description>
</template>
