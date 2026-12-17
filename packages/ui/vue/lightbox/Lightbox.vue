<script setup lang="ts">
import type { LightboxItem } from '@hamur/ui-vue/lightbox'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'

defineProps<{ items: readonly LightboxItem[] }>()
</script>

<template>
  <LightboxPrimitive.Root :items="items" data-slot="lightbox">
    <slot />
  </LightboxPrimitive.Root>
</template>
