<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-vue/signature-pad'
import { signaturePadControlClassName } from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SignaturePadPrimitive.Control
    data-slot="signature-pad-control"
    :class="cn(signaturePadControlClassName, props.class)"
  >
    <slot />
  </SignaturePadPrimitive.Control>
</template>
