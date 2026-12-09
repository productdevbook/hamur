<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListItemClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <TransferListPrimitive.Item
    :value="value"
    data-slot="transfer-list-item"
    :class="cn(transferListItemClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Item>
</template>
