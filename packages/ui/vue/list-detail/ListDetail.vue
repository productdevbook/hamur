<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ListDetail as ListDetailPrimitive } from '@hamur/ui-vue/list-detail'
import { listDetailClassName } from '../../styles/list-detail.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListDetailPrimitive.Root data-slot="list-detail" :class="cn(listDetailClassName, props.class)">
    <slot />
  </ListDetailPrimitive.Root>
</template>
