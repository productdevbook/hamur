<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailEmptyClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListDetailPrimitive.Empty
    data-slot="list-detail-empty"
    :class="cn(listDetailEmptyClassName, props.class)"
  >
    <slot />
  </ListDetailPrimitive.Empty>
</template>
