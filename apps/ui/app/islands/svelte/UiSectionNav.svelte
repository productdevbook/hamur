<script lang="ts">
  import {
    SectionNav,
    SectionNavList,
    SectionNavItem,
    SectionNavLink,
    SectionNavIndicator,
  } from '@hamur/ui/svelte/section-nav/index.js'
  let current = $state(0)
</script>

<SectionNav class="max-w-sm" aria-label="On this page">
  <SectionNavList>
    <SectionNavItem>
      <SectionNavLink href="#installation" active={current === 0} onclick={() => current = 0}>Install</SectionNavLink>
    </SectionNavItem>
    <SectionNavItem>
      <SectionNavLink href="#usage" active={current === 1} onclick={() => current = 1}>Usage</SectionNavLink>
    </SectionNavItem>
    <SectionNavItem>
      <SectionNavLink href="#files" active={current === 2} onclick={() => current = 2}>Files</SectionNavLink>
    </SectionNavItem>
    <SectionNavIndicator>
    </SectionNavIndicator>
  </SectionNavList>
</SectionNav>
