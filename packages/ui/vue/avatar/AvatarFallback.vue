<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Avatar as AvatarPrimitive } from '@hamur/ui-vue/avatar'
import { avatarFallbackClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvatarPrimitive.Fallback
    data-slot="avatar-fallback"
    :class="cn(avatarFallbackClassName, props.class)"
  >
    <slot />
  </AvatarPrimitive.Fallback>
</template>
