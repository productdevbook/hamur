<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListLabelClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TransferListPrimitive.Label
    data-slot="transfer-list-label"
    :class="cn(transferListLabelClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Label>
</template>
