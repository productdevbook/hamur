<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Field as FieldPrimitive } from '@hamur/ui-vue/field'
import { fieldErrorClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

// Base UI's field error: shown while the field is invalid (or as its `match` prop says), with the
// validation message unless given a slot. shadcn's `errors` prop, a form library's error list,
// belongs to Form (BN-324).
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FieldPrimitive.Error
    role="alert"
    data-slot="field-error"
    :class="cn(fieldErrorClassName, props.class)"
  >
    <template v-if="$slots.default" #default>
      <slot />
    </template>
  </FieldPrimitive.Error>
</template>
