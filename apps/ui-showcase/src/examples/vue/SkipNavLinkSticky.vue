<script setup lang="ts">
import { SkipNavLink } from '@hamur/ui-vue/skip-nav-link'
import { play } from '../play'
</script>

<template>
  <div class="stack">
    <div class="sn-frame sn-scroll">
      <SkipNavLink class="sn-link" target-id="skip-sticky-main" v-bind="play('SkipNavLink')">
        Skip to main content
      </SkipNavLink>
      <header class="sn-header sn-sticky">
        <strong>Acme</strong>
        <nav aria-label="Example site" class="sn-nav">
          <a href="#" @click.prevent>Home</a>
          <a href="#" @click.prevent>Pricing</a>
          <a href="#" @click.prevent>Docs</a>
        </nav>
      </header>
      <div class="sn-filler">
        <p class="muted">Announcements, a banner and a long list sit before the content.</p>
        <p class="muted">The header stays on screen while this part scrolls.</p>
        <p class="muted">Without a scroll margin the target would slide under it.</p>
      </div>
      <section id="skip-sticky-main" class="sn-main sn-offset" aria-labelledby="skip-sticky-title">
        <h2 id="skip-sticky-title">Dashboard</h2>
        <p class="muted">scroll-margin-top: 48px keeps this heading below the sticky header.</p>
        <a href="#" @click.prevent>Open a report</a>
      </section>
    </div>
  </div>
</template>
