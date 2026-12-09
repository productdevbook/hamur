<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxItemTextClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.ItemText
    data-slot="listbox-item-text"
    :class="cn(listboxItemTextClassName, props.class)"
  >
    <slot />
  </ListboxPrimitive.ItemText>
</template>
