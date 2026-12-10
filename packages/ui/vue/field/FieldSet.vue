<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Fieldset as FieldsetPrimitive } from '@hamur/ui-vue/fieldset'
import { fieldSetClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FieldsetPrimitive.Root data-slot="field-set" :class="cn(fieldSetClassName, props.class)">
    <slot />
  </FieldsetPrimitive.Root>
</template>
