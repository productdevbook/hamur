<script setup lang="ts">
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
</script>

<template>
  <TokenFieldPrimitive.Portal data-slot="token-field-portal">
    <slot />
  </TokenFieldPrimitive.Portal>
</template>
