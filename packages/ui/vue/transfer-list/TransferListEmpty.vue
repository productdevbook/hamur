<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListEmptyClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TransferListPrimitive.Empty
    data-slot="transfer-list-empty"
    :class="cn(transferListEmptyClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Empty>
</template>
