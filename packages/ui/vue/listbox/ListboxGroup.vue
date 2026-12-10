<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxGroupClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.Group data-slot="listbox-group" :class="cn(listboxGroupClassName, props.class)">
    <slot />
  </ListboxPrimitive.Group>
</template>
