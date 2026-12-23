<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertDialog } from '@hamur/ui-vue/alert-dialog'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { SaveBar, type SaveBarRootActions } from '@hamur/ui-vue/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))
const view = ref('account')
const next = ref<string | null>(null)
const saveBar: { current: SaveBarRootActions | null } = { current: null }
const forms = computed(() => (view.value === 'account' ? ['save-bar-leave'] : []))

function go(target: string) {
  if (saveBar.current?.isDirty()) {
    next.value = target
  } else {
    view.value = target
  }
}

function leave() {
  if (next.value) view.value = next.value
  next.value = null
}

function discardAndLeave() {
  saveBar.current?.discard()
  leave()
}

async function saveAndLeave() {
  if (await saveBar.current?.save()) leave()
  else next.value = null
}
</script>

<template>
  <div class="save-bar-demo">
    <div class="save-bar-frame" role="region" aria-label="Settings with two views" tabindex="0">
      <nav class="save-bar-views" aria-label="Settings">
        <a
          v-for="target in ['account', 'plan']"
          :key="target"
          class="save-bar-view"
          :href="`#save-bar-${target}`"
          :aria-current="view === target ? 'page' : undefined"
          @click.prevent="go(target)"
          >{{ target === 'account' ? 'Account' : 'Plan' }}</a
        >
      </nav>
      <div class="save-bar-forms">
        <Form v-if="view === 'account'" id="save-bar-leave" class="stack" :submit-action="save">
          <Field.Root name="name" class="field">
            <Field.Label>Display name</Field.Label>
            <Field.Control class="input" required default-value="Ada" />
            <Field.Error class="error" />
          </Field.Root>
        </Form>
        <p v-else class="muted">You are on the free plan.</p>
      </div>
      <SaveBar.Root v-bind="play('Root', { forms, actionsRef: saveBar })">
        <SaveBar.Status v-bind="play('Status')" />
        <SaveBar.Bar class="save-bar" v-bind="play('Bar')">
          <p class="save-bar-message">Unsaved changes</p>
          <SaveBar.Discard class="button" v-bind="play('Discard')">Discard</SaveBar.Discard>
          <SaveBar.Save class="button save-bar-primary" v-bind="play('Save')">Save</SaveBar.Save>
        </SaveBar.Bar>
      </SaveBar.Root>
    </div>
    <AlertDialog.Root :open="next !== null" @open-change="(open: boolean) => !open && (next = null)">
      <AlertDialog.Portal>
        <AlertDialog.Backdrop class="save-bar-backdrop" />
        <AlertDialog.Popup class="save-bar-dialog">
          <AlertDialog.Title class="save-bar-dialog-title">Leave without saving?</AlertDialog.Title>
          <AlertDialog.Description class="muted">
            Your changes to this page are not saved.
          </AlertDialog.Description>
          <div class="save-bar-choices">
            <AlertDialog.Close class="button">Stay</AlertDialog.Close>
            <button type="button" class="button danger" @click="discardAndLeave">
              Discard and leave
            </button>
            <button type="button" class="button" @click="saveAndLeave">Save and leave</button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>
</template>
