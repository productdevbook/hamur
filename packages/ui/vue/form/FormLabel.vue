<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { formLabelClassName } from '../../styles/form.ts'
import { cn } from '../../styles/utils.ts'
import { Label } from '../label'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The Label item renders the Base UI field label, as in the field item.
const label = h(Label)
</script>

<template>
  <FieldPrimitive.Label
    :render="label"
    data-slot="form-label"
    :class="cn(formLabelClassName, props.class)"
  >
    <slot />
  </FieldPrimitive.Label>
</template>
