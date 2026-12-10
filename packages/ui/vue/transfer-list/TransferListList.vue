<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import { transferListListClassName } from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot; item?: Slot }

const element = () =>
  h(
    TransferListPrimitive.List,
    { 'data-slot': 'transfer-list-list', class: cn(transferListListClassName, props.class) },
    { default: slots.default, item: slots.item },
  )
</script>

<template>
  <component :is="element()" />
</template>
