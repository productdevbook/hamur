<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-vue/signature-pad'
import { signaturePadStrokesClassName } from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SignaturePadPrimitive.Strokes
    data-slot="signature-pad-strokes"
    :class="cn(signaturePadStrokesClassName, props.class)"
  />
</template>
