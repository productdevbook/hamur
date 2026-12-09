<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { transferListActionsClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="transfer-list-actions" :class="cn(transferListActionsClassName, props.class)">
    <slot />
  </div>
</template>
