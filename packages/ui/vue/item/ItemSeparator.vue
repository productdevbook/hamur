<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemSeparatorClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Separator
    data-slot="item-separator"
    orientation="horizontal"
    :class="cn(itemSeparatorClassName, props.class)"
  />
</template>
