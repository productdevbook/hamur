<script lang="ts">
  import { SectionNav } from '../../../src/section-nav'
</script>

<SectionNav.Root aria-label="Repository">
  <SectionNav.List>
    <SectionNav.Item>
      <SectionNav.Link href="#code" active>Code</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Item>
      <SectionNav.Link href="#issues">Issues 12</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Item>
      <SectionNav.Link href="#settings">Settings</SectionNav.Link>
    </SectionNav.Item>
    <SectionNav.Indicator renderBeforeHydration />
  </SectionNav.List>
</SectionNav.Root>
