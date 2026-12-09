<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListItemTextClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TransferListPrimitive.ItemText
    data-slot="transfer-list-item-text"
    :class="cn(transferListItemTextClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.ItemText>
</template>
