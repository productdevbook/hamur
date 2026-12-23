import { For } from 'solid-js'
import { AlphabetIndex } from '@hamur/ui-solid/alphabet-index'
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
      class="alphabet-index-frame"
      {...play('Root')}
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Contacts" tabindex={0}>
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
