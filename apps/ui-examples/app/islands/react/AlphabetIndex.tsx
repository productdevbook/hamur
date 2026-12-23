import { AlphabetIndex } from '@hamur/ui-react/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  A: ['Ada Archer', 'Alan Ames', 'Amara Aziz'],
  B: ['Barbara Bell', 'Bo Berg'],
  C: ['Carol Chen', 'Cem Can', 'Cora Cole'],
  D: ['Dana Diaz', 'Dilan Demir'],
  E: ['Edsger Ek', 'Elif Er'],
  F: ['Femi Falade', 'Freya Frost'],
  G: ['Grace Gray', 'Guido Gale'],
  H: ['Hana Haas', 'Hugo Holm'],
  J: ['Joan Jay', 'Jun Jimenez'],
  K: ['Katherine Kaya', 'Ken Kato', 'Kim Krol'],
  L: ['Lin Lopez', 'Lucia Lund'],
  M: ['Margaret Moss', 'Mina Mori'],
  N: ['Nadia Noor', 'Niklaus Nash'],
  O: ['Omar Ozturk'],
  P: ['Priya Patel', 'Pedro Paz'],
  R: ['Radia Rahman', 'Rosa Ruiz'],
  S: ['Sam Sato', 'Sophie Sand', 'Sven Strom'],
  T: ['Tara Tan', 'Tim Torres'],
  V: ['Vera Voss'],
  Y: ['Yuki Yilmaz'],
  Z: ['Zoe Zane'],
}
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

export default function AlphabetIndexExample() {
  return (
    <AlphabetIndex.Root
      className="alphabet-index-frame"
      {...play('Root')}
    >
      <div className="alphabet-index-scroller" role="region" aria-label="Contacts" tabIndex={0}>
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
