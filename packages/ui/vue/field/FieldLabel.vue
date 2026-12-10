<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { fieldLabelClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'
import { Label } from '../label'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The Label item renders the Base UI field label, so its classes stay in `label`.
const label = h(Label)
</script>

<template>
  <FieldPrimitive.Label
    :render="label"
    data-slot="field-label"
    :class="cn(fieldLabelClassName, props.class)"
  >
    <slot />
  </FieldPrimitive.Label>
</template>
