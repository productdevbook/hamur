<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemGroupClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div role="list" data-slot="item-group" :class="cn(itemGroupClassName, props.class)">
    <slot />
  </div>
</template>
