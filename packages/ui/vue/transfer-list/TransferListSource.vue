<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListSourceClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TransferListPrimitive.Source
    data-slot="transfer-list-source"
    :class="cn(transferListSourceClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Source>
</template>
