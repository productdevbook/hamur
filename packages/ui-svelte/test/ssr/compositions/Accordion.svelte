<script lang="ts">
  import { Accordion } from '../../../src/accordion'
</script>

<Accordion.Root defaultValue={['one']}>
  <Accordion.Item value="one">
    <Accordion.Header>
      <Accordion.Trigger>One</Accordion.Trigger>
    </Accordion.Header>
    <Accordion.Panel>Panel one</Accordion.Panel>
  </Accordion.Item>
  <Accordion.Item value="two">
    <Accordion.Header>
      <Accordion.Trigger>Two</Accordion.Trigger>
    </Accordion.Header>
    <Accordion.Panel keepMounted>Panel two</Accordion.Panel>
  </Accordion.Item>
</Accordion.Root>
