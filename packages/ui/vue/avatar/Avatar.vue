<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Avatar as AvatarPrimitive } from '@hamur/ui-vue/avatar'
import { avatarClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'default' | 'sm' | 'lg' }>(),
  { size: 'default' },
)
</script>

<template>
  <AvatarPrimitive.Root
    data-slot="avatar"
    :data-size="size"
    :class="cn(avatarClassName, props.class)"
  >
    <slot />
  </AvatarPrimitive.Root>
</template>
