<script setup lang="ts">
import { SkipNavLink } from '@hamur/ui-vue/skip-nav-link'
import { play } from './_play'
</script>

<template>
  <div class="stack">
    <div class="sn-frame">
      <SkipNavLink class="sn-link" target-id="skip-demo-main" v-bind="play('SkipNavLink')">
        Skip to main content
      </SkipNavLink>
      <header class="sn-header">
        <strong>Acme</strong>
        <nav aria-label="Example site" class="sn-nav">
          <a href="#" @click.prevent>Home</a>
          <a href="#" @click.prevent>Pricing</a>
          <a href="#" @click.prevent>Docs</a>
        </nav>
      </header>

      <section id="skip-demo-main" class="sn-main" aria-labelledby="skip-demo-title">
        <h2 id="skip-demo-title">Dashboard</h2>
        <p class="muted">The first Tab shows the link; Enter moves the focus here.</p>
        <a href="#" @click.prevent>Open a report</a>
      </section>
    </div>
  </div>
</template>
