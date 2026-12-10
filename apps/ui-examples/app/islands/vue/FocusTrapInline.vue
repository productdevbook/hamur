<script setup lang="ts">
import { ref } from 'vue'
import { FocusTrap } from '@hamur/ui-vue/focus-trap'

const editing = ref(false)
const address = ref('12 Harbour Street, Leith')
const draft = ref(address.value)

function edit() {
  draft.value = address.value
  editing.value = true
}
function save() {
  address.value = draft.value
  editing.value = false
}
</script>

<template>
  <div class="stack">
    <div class="row focus-trap-summary">
      <span>{{ address }}</span>
      <button class="button" type="button" @click="edit">Edit address</button>
    </div>
    <FocusTrap v-model:active="editing" class="focus-trap-region" :modal="false" :hidden="!editing">
      <form class="stack" @submit.prevent="save">
        <label class="field">
          <span class="select-label">Address</span>
          <input v-model="draft" class="input" />
        </label>
        <div class="actions">
          <button class="button" type="button" @click="editing = false">Cancel</button>
          <button class="button" type="submit">Save</button>
        </div>
      </form>
    </FocusTrap>
    <p class="muted">
      While editing, Tab wraps inside the form; the rest of the page still takes a click.
    </p>
  </div>
</template>
