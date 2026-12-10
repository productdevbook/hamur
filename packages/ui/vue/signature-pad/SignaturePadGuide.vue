<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-vue/signature-pad'
import { signaturePadGuideClassName } from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SignaturePadPrimitive.Guide
    data-slot="signature-pad-guide"
    :class="cn(signaturePadGuideClassName, props.class)"
  >
    <slot />
  </SignaturePadPrimitive.Guide>
</template>
