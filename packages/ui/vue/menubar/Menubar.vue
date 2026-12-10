<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Menubar as MenubarPrimitive } from '@hamur/ui-vue/menubar'
import { menubarClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MenubarPrimitive data-slot="menubar" :class="cn(menubarClassName, props.class)">
    <slot />
  </MenubarPrimitive>
</template>
