<script setup lang="ts">
import { computed, defineComponent, h, ref } from 'vue'
import { Breadcrumb } from '@hamur/ui-vue/breadcrumb'
import { play } from './_play'

const routes = [
  { label: 'Home', path: '/' },
  { label: 'Projects', path: '/projects' },
  { label: 'Base UI', path: '/projects/base-ui' },
  { label: 'Settings', path: '/projects/base-ui/settings' },
]

const path = ref(routes[routes.length - 1].path)
const trail = computed(() =>
  routes.slice(0, routes.findIndex((route) => route.path === path.value) + 1),
)

const AppLink = defineComponent({
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      path.value = props.to
    }
    return () => h('a', { href: props.to, onClick }, slots.default?.())
  },
})
</script>

<template>
  <div class="stack">
    <Breadcrumb.Root v-bind="play('Root')">
      <Breadcrumb.List class="breadcrumb-list" v-bind="play('List')">
        <template v-for="(route, index) in trail" :key="route.path">
          <Breadcrumb.Separator
            v-if="index > 0"
            class="breadcrumb-separator"
            v-bind="play('Separator')"
          />
          <Breadcrumb.Item class="breadcrumb-item" v-bind="play('Item')">
            <Breadcrumb.Link
              class="breadcrumb-link"
              :active="index === trail.length - 1"
              :render="h(AppLink, { to: route.path })"
              v-bind="play('Link')"
            >
              {{ route.label }}
            </Breadcrumb.Link>
          </Breadcrumb.Item>
        </template>
      </Breadcrumb.List>
    </Breadcrumb.Root>
    <p class="muted">Route {{ path }}</p>
    <div>
      <button type="button" class="button" @click="path = routes[routes.length - 1].path">
        Open Settings
      </button>
    </div>
  </div>
</template>
