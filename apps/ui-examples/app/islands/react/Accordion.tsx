import { Accordion } from '@hamur/ui-react/accordion'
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
    <Accordion.Root className="accordion" defaultValue={['what']} {...play('Root')}>
      {questions.map((item) => (
        <Accordion.Item
          className="accordion-item"
          value={item.value}
          key={item.value}
          {...play('Item')}
        >
          <Accordion.Header className="accordion-header" {...play('Header')}>
            <Accordion.Trigger className="accordion-trigger" {...play('Trigger')}>
              {item.question}
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel className="accordion-panel" {...play('Panel')}>
            <p className="accordion-content">{item.answer}</p>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}
