<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Fieldset as FieldsetPrimitive } from '@hamur/ui-vue/fieldset'
import { fieldLegendClassName } from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; variant?: 'legend' | 'label' }>(),
  { variant: 'legend' },
)
</script>

<template>
  <FieldsetPrimitive.Legend
    data-slot="field-legend"
    :data-variant="variant"
    :class="cn(fieldLegendClassName, props.class)"
  >
    <slot />
  </FieldsetPrimitive.Legend>
</template>
