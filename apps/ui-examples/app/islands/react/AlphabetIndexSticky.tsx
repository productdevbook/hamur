import { AlphabetIndex } from '@hamur/ui-react/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  A: ['Accra', 'Amman', 'Athens'],
  B: ['Baku', 'Bergen', 'Bogota'],
  C: ['Cairo', 'Cusco', 'Cork'],
  D: ['Dakar', 'Delhi', 'Dublin'],
  E: ['Essen', 'Evora'],
  F: ['Fez', 'Florence'],
  H: ['Hanoi', 'Helsinki'],
  I: ['Izmir', 'Innsbruck'],
  K: ['Kigali', 'Kyoto'],
  L: ['Lagos', 'Lima', 'Lisbon'],
  M: ['Malmo', 'Manila', 'Montreal'],
}
const letters = [...'ABCDEFGHIJKLM']

export default function AlphabetIndexStickyExample() {
  return (
    <AlphabetIndex.Root
      className="alphabet-index-frame alphabet-index-stuck"
      {...play('Root')}
    >
      <div className="alphabet-index-scroller" role="region" aria-label="Cities" tabIndex={0}>
        <div className="alphabet-index-bar">Cities</div>
        {Object.entries(groups).map(([letter, names]) => (
          <AlphabetIndex.Section key={letter} value={letter} {...play('Section')}>
            <h3 className="alphabet-index-heading">{letter}</h3>
            <ul className="alphabet-index-names">
              {names.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </AlphabetIndex.Section>
        ))}
      </div>
      <AlphabetIndex.List className="alphabet-index-list" {...play('List')}>
        {letters.map((letter) => (
          <AlphabetIndex.Item
            key={letter}
            className="alphabet-index-item"
            value={letter}
            disabled={!groups[letter]}
            {...play('Item')}
          >
            {letter}
          </AlphabetIndex.Item>
        ))}
      </AlphabetIndex.List>
      <AlphabetIndex.Bubble className="alphabet-index-bubble" {...play('Bubble')} />
    </AlphabetIndex.Root>
  )
}
