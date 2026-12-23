<script lang="ts">
  import { Citation } from '../../../src/citation'

  const sources = [
    { id: 'alpha', title: 'Alpha report' },
    { id: 'beta', title: 'Beta survey' },
  ]
</script>

<Citation.Root {sources} references={['alpha', ['alpha', 'beta'], 'beta']}>
  <Citation.Trigger sources="alpha" />
  <Citation.Trigger sources={['alpha', 'beta']} />
  <Citation.NoteRef source="beta" />
  <Citation.Portal>
    <Citation.Positioner sideOffset={8}>
      <Citation.Popup>
        <Citation.Title />
        <Citation.Page source="alpha">Alpha report</Citation.Page>
        <Citation.ListLink />
      </Citation.Popup>
    </Citation.Positioner>
  </Citation.Portal>
  <Citation.List>
    <Citation.ListItem source="alpha">Alpha report <Citation.BackLink /></Citation.ListItem>
    <Citation.ListItem source="beta">Beta survey <Citation.BackLink /></Citation.ListItem>
  </Citation.List>
</Citation.Root>
