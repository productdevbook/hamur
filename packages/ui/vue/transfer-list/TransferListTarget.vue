<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListTargetClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TransferListPrimitive.Target
    data-slot="transfer-list-target"
    :class="cn(transferListTargetClassName, props.class)"
  >
    <slot />
  </TransferListPrimitive.Target>
</template>
