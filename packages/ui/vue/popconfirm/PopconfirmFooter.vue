<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { popconfirmFooterClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="popconfirm-footer" :class="cn(popconfirmFooterClassName, props.class)">
    <slot />
  </div>
</template>
