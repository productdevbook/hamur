<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Listbox as ListboxPrimitive } from '@hamur/ui-vue/listbox'
import { listboxEmptyClassName } from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ListboxPrimitive.Empty data-slot="listbox-empty" :class="cn(listboxEmptyClassName, props.class)">
    <slot />
  </ListboxPrimitive.Empty>
</template>
