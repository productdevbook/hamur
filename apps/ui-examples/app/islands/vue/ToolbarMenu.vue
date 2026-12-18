<script setup lang="ts">
import { h, ref } from 'vue'
import { Menu } from '@hamur/ui-vue/menu'
import { Toolbar } from '@hamur/ui-vue/toolbar'
import { play } from './_play'

const INSERT = ['Table', 'Image', 'Divider']
const last = ref('nothing yet')
const trigger = (props: Record<string, unknown>) => h(Menu.Trigger, props)
</script>

<template>
  <div class="stack">
    <Toolbar.Root class="toolbar" aria-label="Formatting" v-bind="play('Root')">
      <Toolbar.Button class="toolbar-button" @click="last = 'Bold'" v-bind="play('Button')"
        >Bold</Toolbar.Button
      >
      <Toolbar.Button class="toolbar-button" @click="last = 'Italic'" v-bind="play('Button')"
        >Italic</Toolbar.Button
      >
      <Toolbar.Separator class="toolbar-separator" v-bind="play('Separator')" />
      <Menu.Root>
        <Toolbar.Button class="toolbar-button" :render="trigger" v-bind="play('Button')">
          Insert
        </Toolbar.Button>
        <Menu.Portal>
          <Menu.Positioner :side-offset="6" align="start">
            <Menu.Popup class="menu">
              <Menu.Item
                v-for="name in INSERT"
                :key="name"
                class="menu-item"
                @click="last = 'Insert ' + name"
              >
                {{ name }}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Toolbar.Root>
    <p class="muted">Last pressed: {{ last }}</p>
  </div>
</template>
