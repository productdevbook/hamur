import { For } from 'solid-js'
import { Accordion } from '@hamur/ui-solid/accordion'
import { play } from './_play'

const questions = [
  {
    value: 'what',
    question: 'What is Base UI?',
    answer: 'A library of unstyled components for design systems and web apps.',
  },
  {
    value: 'start',
    question: 'How do I get started?',
    answer: 'Install the package for your framework and import the parts you need.',
  },
  {
    value: 'use',
    question: 'Can I use it for my project?',
    answer: 'Of course. It is free and open source.',
  },
]

export default function AccordionExample() {
  return (
    <Accordion.Root class="accordion" defaultValue={['what']} {...play('Root')}>
      <For each={questions}>
        {(item) => (
          <Accordion.Item class="accordion-item" value={item.value} {...play('Item')}>
            <Accordion.Header class="accordion-header" {...play('Header')}>
              <Accordion.Trigger class="accordion-trigger" {...play('Trigger')}>
                {item.question}
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel class="accordion-panel" {...play('Panel')}>
              <p class="accordion-content">{item.answer}</p>
            </Accordion.Panel>
          </Accordion.Item>
        )}
      </For>
    </Accordion.Root>
  )
}
