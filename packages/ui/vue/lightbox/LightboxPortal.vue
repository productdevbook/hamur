<script setup lang="ts">
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
</script>

<template>
  <LightboxPrimitive.Portal data-slot="lightbox-portal">
    <slot />
  </LightboxPrimitive.Portal>
</template>
