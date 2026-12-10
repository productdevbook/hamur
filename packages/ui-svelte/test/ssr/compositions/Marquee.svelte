<script lang="ts">
  import { Marquee } from '../../../src/marquee'
</script>

<h2 id="partners">Partners</h2>
<Marquee.Root aria-labelledby="partners">
  <Marquee.PlayControl />
  <Marquee.Viewport style="width: 400px; gap: 24px">
    <Marquee.Content>
      <a href="#a">A</a>
      <a href="#b">B</a>
    </Marquee.Content>
  </Marquee.Viewport>
</Marquee.Root>
