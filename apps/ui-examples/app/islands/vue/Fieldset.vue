<script setup lang="ts">
import { Fieldset } from '@hamur/ui-vue/fieldset'
import { play } from './_play'
</script>

<template>
  <Fieldset.Root class="stack" v-bind="play('Root')">
    <Fieldset.Legend v-bind="play('Legend')">Shipping address</Fieldset.Legend>
    <label class="field">
      Street
      <input class="input" name="address-line1" autocomplete="address-line1" />
    </label>
    <label class="field">
      City
      <input class="input" name="address-level2" autocomplete="address-level2" />
    </label>
  </Fieldset.Root>
</template>
