<script lang="ts">
  import { AlphabetIndex } from '@hamur/ui-svelte/alphabet-index'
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
</script>

<AlphabetIndex.Root
  class="alphabet-index-frame"
  lang="el"
  labels={{ list: 'Αλφαβητικό ευρετήριο' }}
  {...play('Root')}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="alphabet-index-scroller" role="region" aria-label="Επαφές" tabindex="0">
    {#each Object.entries(groups) as [letter, names] (letter)}
      <AlphabetIndex.Section value={letter} {...play('Section')}>
        <h3 class="alphabet-index-heading">{letter}</h3>
        <ul class="alphabet-index-names">
          {#each names as name (name)}
            <li>{name}</li>
          {/each}
        </ul>
      </AlphabetIndex.Section>
    {/each}
  </div>
  <AlphabetIndex.List class="alphabet-index-list" {...play('List')}>
    {#each letters as letter (letter)}
      <AlphabetIndex.Item class="alphabet-index-item" value={letter} disabled={!groups[letter]} {...play('Item')}>
        {letter}
      </AlphabetIndex.Item>
    {/each}
  </AlphabetIndex.List>
  <AlphabetIndex.Bubble class="alphabet-index-bubble" {...play('Bubble')} />
</AlphabetIndex.Root>
