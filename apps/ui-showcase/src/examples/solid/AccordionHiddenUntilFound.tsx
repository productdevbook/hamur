import { For } from 'solid-js'
import { Accordion } from '@hamur/ui-solid/accordion'

const items = [
  {
    question: 'How long does shipping take?',
    answer:
      'Standard shipping takes 3–5 business days. Express delivery arrives in 1–2 business days.',
  },
  {
    question: 'What is your return policy?',
    answer:
      'You can return any item within 30 days of delivery. Opened items may be subject to a 10% restocking fee.',
  },
  {
    question: 'Do you ship internationally?',
    answer:
      'Yes, we ship to over 40 countries. International orders typically arrive within 7–14 business days.',
  },
  {
    question: 'How can I track my order?',
    answer:
      'Once your order ships, you’ll receive a tracking link by email. Tracking updates can take up to 24 hours to appear.',
  },
]

export default function AccordionHiddenUntilFoundExample() {
  return (
    <Accordion.Root class="accordion" hiddenUntilFound>
      <For each={items}>
        {(item) => (
          <Accordion.Item class="accordion-item">
            <Accordion.Header class="accordion-header">
              <Accordion.Trigger class="accordion-trigger">{item.question}</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel class="accordion-panel">
              <div class="accordion-content">{item.answer}</div>
            </Accordion.Panel>
          </Accordion.Item>
        )}
      </For>
    </Accordion.Root>
  )
}
