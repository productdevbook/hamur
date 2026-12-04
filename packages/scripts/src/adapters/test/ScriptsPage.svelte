<script lang="ts">
  import Script from "../Script.svelte"
  import ScriptsCaller from "./ScriptsCaller.svelte"
</script>

<main
  ><ScriptsCaller label="first" /><ScriptsCaller label="second" /><Script src="/server.js" trigger="server" /><Script
    src="/server.js"
    trigger="server"
  /></main
>
