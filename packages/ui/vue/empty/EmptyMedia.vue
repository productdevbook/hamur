<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { emptyMediaVariants } from '../../styles/empty.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof emptyMediaVariants>['variant']
  }>(),
  { variant: 'default' },
)
</script>

<!-- shadcn's slot for EmptyMedia is `empty-icon`. -->
<template>
  <div
    data-slot="empty-icon"
    :data-variant="variant"
    :class="cn(emptyMediaVariants({ variant }), props.class)"
  >
    <slot />
  </div>
</template>
