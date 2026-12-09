<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MaskedInput as MaskedInputPrimitive } from '@hamur/ui-vue/masked-input'
import type { MaskedInputMaskProp } from '@hamur/ui-vue/masked-input'
import { maskedInputClassName } from '../../styles/masked-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; mask: MaskedInputMaskProp }>()
</script>

<template>
  <MaskedInputPrimitive.Root
    data-slot="masked-input"
    :mask="props.mask"
    :class="cn(maskedInputClassName, props.class)"
  >
    <slot />
  </MaskedInputPrimitive.Root>
</template>
