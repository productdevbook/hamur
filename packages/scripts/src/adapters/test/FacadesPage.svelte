<script lang="ts">
  import GoogleAnalytics from "../GoogleAnalytics.svelte"
  import GoogleMaps from "../GoogleMaps.svelte"
  import GoogleTagManager from "../GoogleTagManager.svelte"
  import VimeoPlayer from "../VimeoPlayer.svelte"
  import YouTubePlayer from "../YouTubePlayer.svelte"
  import { FACADE_PROPS } from "./support.ts"
</script>

<main>
  <YouTubePlayer {...FACADE_PROPS.youtube} />
  <VimeoPlayer {...FACADE_PROPS.vimeo}>vimeo-placeholder</VimeoPlayer>
  <GoogleMaps {...FACADE_PROPS.maps}>
    {#snippet loading()}Loading map{/snippet}
  </GoogleMaps>
  <GoogleAnalytics id="G-TEST1" />
  <GoogleTagManager id="GTM-TEST1" />
</main>
