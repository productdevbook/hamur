<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailTitleClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListDetailPrimitive.Title
    data-slot="list-detail-title"
    :class="cn(listDetailTitleClassName, props.class)"
  >
    <slot />
  </ListDetailPrimitive.Title>
</template>
