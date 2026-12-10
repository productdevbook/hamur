<script setup lang="ts">
import { ref } from 'vue'
import { LiveAnnouncer, announce } from '@hamur/ui-vue/live-announcer'
import { play } from './_play'

const dialog = ref<HTMLDialogElement | null>(null)
const said = ref('Nothing yet')

function save() {
  announce('Draft saved')
  said.value = 'Draft saved'
}
</script>

<template>
  <div class="stack">
    <button class="button" type="button" @click="dialog?.showModal()">Open dialog</button>
    <dialog ref="dialog" class="la-dialog" aria-labelledby="la-dialog-title">
      <LiveAnnouncer v-bind="play('LiveAnnouncer')" />
      <h2 id="la-dialog-title" class="dialog-title">Draft</h2>
      <p class="muted">
        Announced: <span class="la-said">{{ said }}</span>
      </p>
      <form method="dialog" class="actions">
        <button class="button" type="button" @click="save">Save draft</button>
        <button class="button">Close</button>
      </form>
    </dialog>
  </div>
</template>
