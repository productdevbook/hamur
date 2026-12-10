<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-vue/clipboard'
import { clipboardClassName } from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/clipboard.md, decision 57).
// `value` is declared because the Base UI part requires it; `@status-change` and every other Base
// UI prop fall through.
const props = defineProps<{
  class?: HTMLAttributes['class']
  value: string | (() => string | PromiseLike<string>)
}>()
</script>

<template>
  <ClipboardPrimitive.Root
    :value="value"
    data-slot="clipboard"
    :class="cn(clipboardClassName, props.class)"
  >
    <slot />
  </ClipboardPrimitive.Root>
</template>
