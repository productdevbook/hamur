<script lang="ts">
  import { Tour } from '../../../src/tour'

  const steps = [
    { id: 'one', target: '#tour-one', data: { title: 'Welcome' } },
    { id: 'two', target: '#tour-two', data: { title: 'Search' } },
  ]
</script>

<button type="button" id="tour-one">One</button>
<button type="button" id="tour-two">Two</button>
<Tour.Root {steps}>
  {#snippet children({ step })}
    <Tour.Trigger step="two">Start tour</Tour.Trigger>
    <Tour.Portal>
      <Tour.Backdrop />
      <Tour.Spotlight />
      <Tour.Positioner>
        <Tour.Popup>
          <Tour.Arrow />
          <Tour.Title>{step?.data?.title}</Tour.Title>
          <Tour.Description>Step body</Tour.Description>
          <Tour.Progress />
          <Tour.Previous />
          <Tour.Next />
          <Tour.Skip />
          <Tour.Close />
        </Tour.Popup>
      </Tour.Positioner>
    </Tour.Portal>
  {/snippet}
</Tour.Root>
<Tour.Root {steps} defaultOpen>
  <Tour.Portal>
    <Tour.Positioner>
      <Tour.Popup>
        <Tour.Progress />
        <Tour.Next />
      </Tour.Popup>
    </Tour.Positioner>
  </Tour.Portal>
</Tour.Root>
<p>after</p>
