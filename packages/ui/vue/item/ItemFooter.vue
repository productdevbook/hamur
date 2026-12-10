<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemFooterClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="item-footer" :class="cn(itemFooterClassName, props.class)">
    <slot />
  </div>
</template>
