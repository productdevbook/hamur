import { AlphabetIndex } from '@hamur/ui-react/alphabet-index'
import { play } from './_play'

const groups: Record<string, string[]> = {
  Α: ['Αθηνά', 'Αλέξανδρος'],
  Β: ['Βασίλης', 'Βέρα'],
  Γ: ['Γιώργος', 'Γεωργία'],
  Δ: ['Δήμητρα', 'Διονύσης'],
  Ε: ['Ελένη', 'Ευγενία'],
  Ζ: ['Ζωή'],
  Η: ['Ηλίας', 'Ηρώ'],
  Θ: ['Θανάσης', 'Θεοδώρα'],
  Ι: ['Ιωάννα'],
  Κ: ['Κώστας', 'Κατερίνα'],
  Λ: ['Λευτέρης'],
  Μ: ['Μαρία', 'Μιχάλης'],
  Ν: ['Νίκος'],
  Π: ['Παύλος', 'Πηνελόπη'],
  Σ: ['Σοφία', 'Στέλιος'],
  Τ: ['Τάσος'],
  Φ: ['Φωτεινή'],
  Χ: ['Χριστίνα', 'Χρήστος'],
}
const letters = [...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ']

export default function AlphabetIndexGreekExample() {
  return (
    <AlphabetIndex.Root
      className="alphabet-index-frame"
      lang="el"
      labels={{ list: 'Αλφαβητικό ευρετήριο' }}
      {...play('Root')}
    >
      <div className="alphabet-index-scroller" role="region" aria-label="Επαφές" tabIndex={0}>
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
