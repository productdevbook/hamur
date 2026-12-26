<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuInputClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.Input
    data-slot="dropdown-menu-input"
    :class="cn(dropdownMenuInputClassName, props.class)"
  />
</template>
