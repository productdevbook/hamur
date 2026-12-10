<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { formMessageClassName } from '../../styles/form.ts'
import { cn } from '../../styles/utils.ts'

// Base UI's field error: the validation message or the server's error for the field's name, shown
// while the field is invalid. A slot replaces the message only when given, as in FieldError.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FieldPrimitive.Error data-slot="form-message" :class="cn(formMessageClassName, props.class)">
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </FieldPrimitive.Error>
</template>
