<script lang="ts">
  import { Accordion } from '@hamur/ui-svelte/accordion'

  const items = [
    {
      question: 'What is Base UI?',
      answer:
        'Base UI is a library of high-quality unstyled React components for design systems and web apps.',
    },
    {
      question: 'How do I get started?',
      answer:
        'Head to the “Quick start” guide in the docs. If you’ve used unstyled libraries before, you’ll feel at home.',
    },
    {
      question: 'Can I use it for my project?',
      answer:
        'Of course! Base UI is free and open source.',
    },
  ]
</script>

<Accordion.Root class="accordion" multiple>
  {#each items as item (item.question)}
    <Accordion.Item class="accordion-item">
      <Accordion.Header class="accordion-header">
        <Accordion.Trigger class="accordion-trigger">{item.question}</Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel class="accordion-panel">
        <div class="accordion-content">{item.answer}</div>
      </Accordion.Panel>
    </Accordion.Item>
  {/each}
</Accordion.Root>
