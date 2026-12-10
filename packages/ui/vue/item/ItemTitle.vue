<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemTitleClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="item-title" :class="cn(itemTitleClassName, props.class)">
    <slot />
  </div>
</template>
