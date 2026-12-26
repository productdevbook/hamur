<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailItemClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <ListDetailPrimitive.Item
    :value="props.value"
    data-slot="list-detail-item"
    :class="cn(listDetailItemClassName, props.class)"
  >
    <slot />
  </ListDetailPrimitive.Item>
</template>
