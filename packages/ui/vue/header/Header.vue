<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Header as HeaderPrimitive } from '@hamur/ui-vue/header'
import { headerClassName } from '../../styles/header.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <HeaderPrimitive.Root data-slot="header" :class="cn(headerClassName, props.class)">
    <slot />
  </HeaderPrimitive.Root>
</template>
