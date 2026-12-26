<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menu as MenuPrimitive } from '@hamur/ui-vue/menu'
import { dropdownMenuEmptyClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenuPrimitive.Empty
    data-slot="dropdown-menu-empty"
    :class="cn(dropdownMenuEmptyClassName, props.class)"
  >
    <slot />
  </MenuPrimitive.Empty>
</template>
