import * as React from 'react'
import { SearchField } from '@hamur/ui-react/search-field'
import { SearchHighlight } from '@hamur/ui-react/search-highlight'

const sections = [
  {
    title: 'Opening',
    text: [
      'Unlock the side door and light the oven first; it needs forty minutes to reach baking heat.',
      'Take the dough out of the cold room and let it rest on the bench, covered.',
    ],
  },
  {
    title: 'Counter',
    text: [
      'Count the float before the door opens and write the sum in the day book.',
      'Set out the bread baskets, the paper bags and the card reader.',
    ],
  },
  {
    title: 'Deliveries',
    text: [
      'Flour arrives on Tuesdays. Check each sack for tears before you sign.',
      'Put the newest sack at the back of the store, so the oldest is used first.',
    ],
  },
  {
    title: 'Closing',
    text: [
      'Turn off the oven, brush out the deck and leave its door ajar.',
      'Feed the starter, date the jar and return it to the cold room.',
    ],
  },
]

export default function SearchHighlightExample() {
  const [matchCase, setMatchCase] = React.useState(false)
  return (
    <SearchHighlight.Root className="find-box" caseSensitive={matchCase}>
      <div className="find-bar">
        <SearchHighlight.Search className="find-field">
          <SearchField.Input
            className="input find-input"
            aria-label="Find in the handbook"
            placeholder="Find, for example oven"
          />
          <SearchField.Clear className="find-clear">×</SearchField.Clear>
        </SearchHighlight.Search>
        <SearchHighlight.Count className="find-count" />
        <SearchHighlight.Previous className="button find-step">↑</SearchHighlight.Previous>
        <SearchHighlight.Next className="button find-step">↓</SearchHighlight.Next>
      </div>
      <button
        type="button"
        className="button find-option"
        aria-pressed={matchCase}
        onClick={() => setMatchCase(!matchCase)}
      >
        Match case
      </button>
      <SearchHighlight.Content
        className="find-document"
        role="region"
        aria-label="Handbook"
        tabIndex={0}
      >
        {sections.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            {section.text.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </SearchHighlight.Content>
    </SearchHighlight.Root>
  )
}
