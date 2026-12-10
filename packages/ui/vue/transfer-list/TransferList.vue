<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; items: readonly unknown[] }>()
</script>

<template>
  <TransferListPrimitive.Root
    :items="items"
    data-slot="transfer-list"
    :class="cn(transferListClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Root>
</template>
