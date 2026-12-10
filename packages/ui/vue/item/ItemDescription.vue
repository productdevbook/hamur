<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemDescriptionClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <p data-slot="item-description" :class="cn(itemDescriptionClassName, props.class)">
    <slot />
  </p>
</template>
