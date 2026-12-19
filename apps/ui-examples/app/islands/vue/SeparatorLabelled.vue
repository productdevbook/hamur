<script setup lang="ts">
import { Separator } from '@hamur/ui-vue/separator'
import { play } from './_play'
</script>

<template>
  <div class="stack">
    <button type="button" class="button">Sign in with a passkey</button>
    <div class="separator-or">
      <Separator class="separator" v-bind="play('Separator')" />
      <span class="muted">or</span>
      <Separator class="separator" v-bind="play('Separator')" />
    </div>
    <button type="button" class="button">Send a sign-in link</button>
  </div>
</template>
