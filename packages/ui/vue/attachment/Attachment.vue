<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { attachmentVariants } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

type Variants = VariantProps<typeof attachmentVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    state?: 'idle' | 'uploading' | 'processing' | 'error' | 'done'
    size?: Variants['size']
    orientation?: Variants['orientation']
  }>(),
  { state: 'done', size: 'default', orientation: 'horizontal' },
)
</script>

<template>
  <div
    data-slot="attachment"
    :data-state="state"
    :data-size="size"
    :data-orientation="orientation"
    :class="cn(attachmentVariants({ size, orientation }), props.class)"
  >
    <slot />
  </div>
</template>
