<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Avatar as AvatarPrimitive } from '@hamur/ui-vue/avatar'
import { avatarImageClassName } from '../../styles/avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AvatarPrimitive.Image data-slot="avatar-image" :class="cn(avatarImageClassName, props.class)" />
</template>
