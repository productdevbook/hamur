<script lang="ts">
  import CrispFacade from "../CrispFacade.svelte"
  import IntercomFacade from "../IntercomFacade.svelte"
  import { CHAT_PROPS } from "./support.ts"
</script>

<main>
  <IntercomFacade {...CHAT_PROPS.intercom} />
  <CrispFacade {...CHAT_PROPS.crisp} />
</main>
