<script setup lang="ts">
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-vue/truncated-text'
import { truncatedTextPopupClassName } from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TruncatedTextPrimitive.Popup
    data-slot="truncated-text-popup"
    :class="cn(truncatedTextPopupClassName, props.class)"
  >
    <slot />
  </TruncatedTextPrimitive.Popup>
</template>
