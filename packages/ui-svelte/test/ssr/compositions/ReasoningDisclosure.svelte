<script lang="ts">
  import { ReasoningDisclosure } from '../../../src/reasoning-disclosure'
</script>

<ReasoningDisclosure.Root defaultOpen duration={65000}>
  <ReasoningDisclosure.Trigger>Thinking <ReasoningDisclosure.Time /></ReasoningDisclosure.Trigger>
  <ReasoningDisclosure.Panel>
    <ReasoningDisclosure.Viewport>The question asks for a list.</ReasoningDisclosure.Viewport>
  </ReasoningDisclosure.Panel>
  <ReasoningDisclosure.Status />
</ReasoningDisclosure.Root>
