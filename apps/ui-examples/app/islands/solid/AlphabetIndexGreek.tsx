import { For } from 'solid-js'
import { AlphabetIndex } from '@hamur/ui-solid/alphabet-index'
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
      class="alphabet-index-frame"
      lang="el"
      labels={{ list: 'Αλφαβητικό ευρετήριο' }}
      {...play('Root')}
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Επαφές" tabindex={0}>
        <For each={Object.entries(groups)}>
          {([letter, names]) => (
            <AlphabetIndex.Section value={letter} {...play('Section')}>
              <h3 class="alphabet-index-heading">{letter}</h3>
              <ul class="alphabet-index-names">
                <For each={names}>{(name) => <li>{name}</li>}</For>
              </ul>
            </AlphabetIndex.Section>
          )}
        </For>
      </div>
      <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
        <For each={letters}>
          {(letter) => (
            <AlphabetIndex.Item
              class="alphabet-index-item"
              value={letter}
              disabled={!groups[letter]}
              {...play('Item')}
            >
              {letter}
            </AlphabetIndex.Item>
          )}
        </For>
      </AlphabetIndex.List>
      <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
    </AlphabetIndex.Root>
  )
}
