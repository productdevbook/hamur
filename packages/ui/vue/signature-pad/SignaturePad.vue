<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-vue/signature-pad'
import { signaturePadClassName } from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/signature-pad.md, decision 52).
// `v-model:value`, `@value-change` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SignaturePadPrimitive.Root
    data-slot="signature-pad"
    :class="cn(signaturePadClassName, props.class)"
  >
    <slot />
  </SignaturePadPrimitive.Root>
</template>
