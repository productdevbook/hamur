<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuSeparatorClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.Separator
    data-slot="dropdown-menu-separator"
    :class="cn(dropdownMenuSeparatorClassName, props.class)"
  />
</template>
