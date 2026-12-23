<script lang="ts">
  import { Stories } from '../../../src/stories'
</script>

<Stories.Root count={2} defaultPlaying={false} aria-label="Lisbon">
  <Stories.Progress>
    <Stories.ProgressSegment index={0} />
    <Stories.ProgressSegment index={1} />
  </Stories.Progress>
  <Stories.AutoplayControl />
  <Stories.MuteButton />
  <Stories.Viewport>
    <Stories.Item index={0}>Harbour</Stories.Item>
    <Stories.Item index={1}>Tram</Stories.Item>
  </Stories.Viewport>
  <Stories.Previous />
  <Stories.Next />
</Stories.Root>
