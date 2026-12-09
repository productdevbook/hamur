<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MaskedInput as MaskedInputPrimitive } from '@hamur/ui-vue/masked-input'
import { maskedInputInputClassName } from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MaskedInputPrimitive.Input
    data-slot="masked-input-input"
    :class="cn(maskedInputInputClassName, props.class)"
  />
</template>
