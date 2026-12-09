<script setup lang="ts">
import { Form as FormPrimitive } from '@hamur/ui-vue/form'

// shadcn's form wraps a form library; here the parts are Base UI's Form and Field, so there is
// none. Validation (`validate`, the constraint attributes) and the server's errors (`errors`, by
// field name) both reach `FormMessage` through the field. `class`, `errors`, `validationMode` and
// `@form-submit` fall through to Base UI's `<form>`.
</script>

<template>
  <FormPrimitive data-slot="form">
    <slot />
  </FormPrimitive>
</template>
