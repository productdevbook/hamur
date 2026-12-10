<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { getHotkeyKeys, registerHotkey } from '@hamur/ui-vue/hotkeys'

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+S')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

const button = ref<HTMLButtonElement | null>(null)
const count = ref(0)
let release = () => {}

function save() {
  count.value += 1
}

onMounted(() => {
  release = registerHotkey('Mod+S', save, { control: button.value ?? undefined })
})
onUnmounted(() => release())
</script>

<template>
  <div class="stack">
    <div class="row">
      <button ref="button" class="button" type="button" @click="save">
        Save <kbd aria-hidden="true">{{ shortcut }}</kbd>
      </button>
    </div>
    <p class="muted">Saved {{ count }} times</p>
  </div>
</template>
