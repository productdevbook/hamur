<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Header as HeaderPrimitive } from '@hamur/ui-vue/header'
import { headerRowClassName } from '../../styles/header.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <HeaderPrimitive.Row data-slot="header-row" :class="cn(headerRowClassName, props.class)">
    <slot />
  </HeaderPrimitive.Row>
</template>
