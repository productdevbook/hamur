<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { popconfirmHeaderClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="popconfirm-header" :class="cn(popconfirmHeaderClassName, props.class)">
    <slot />
  </div>
</template>
