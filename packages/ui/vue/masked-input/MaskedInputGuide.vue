<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { MaskedInput as MaskedInputPrimitive } from '@hamur/ui-vue/masked-input'
import { maskedInputGuideClassName } from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot }

const element = () =>
  h(
    MaskedInputPrimitive.Guide,
    { 'data-slot': 'masked-input-guide', class: cn(maskedInputGuideClassName, props.class) },
    slots.default ? { default: slots.default } : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
