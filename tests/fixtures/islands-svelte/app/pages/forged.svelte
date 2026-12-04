<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../islands/Counter.svelte"
  import { FORGED, GUESSED } from "../forged.ts"
</script>

<article>
  <p id="forged-text">{FORGED}</p>
  <p id="forged-attribute" title={FORGED}>forged attribute</p>
  <p id="guessed">{GUESSED}</p>
  <Island component={Counter} props={{ start: 3, label: "Forged" }} />
</article>
