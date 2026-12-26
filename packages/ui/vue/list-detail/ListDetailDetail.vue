<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailDetailClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListDetailPrimitive.Detail
    data-slot="list-detail-detail"
    :class="cn(listDetailDetailClassName, props.class)"
  >
    <slot />
  </ListDetailPrimitive.Detail>
</template>
