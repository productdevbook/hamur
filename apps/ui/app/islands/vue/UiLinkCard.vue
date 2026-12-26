<script setup lang="ts">
import { LinkCard, LinkCardLink } from '@hamur/ui/vue/link-card'
</script>

<template>
  <LinkCard class="max-w-sm">
    <LinkCardLink href="/ui/components">Styled components</LinkCardLink>
    <p>Browse the collection and copy the parts you need into your project.</p>
    <a
      class="mt-1 inline-flex min-h-8 w-fit items-center rounded-md bg-muted px-3 font-medium hover:underline outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      href="/ui/themes"
      >View themes</a
    >
  </LinkCard>
</template>
