<script lang="ts">
  import Img from "../Img.svelte"
</script>

<Img src="/a.png" width={300} sizes="sm:100vw md:50vw" alt="">
  {#snippet children({ src, isLoaded })}
    <div data-src={src} data-loaded={String(isLoaded)}></div>
  {/snippet}
</Img>
<Img src="/a.png" width={300} sizes="sm:100vw md:50vw" alt="">
  {#snippet children({ imgAttrs })}
    <img {...imgAttrs} />
  {/snippet}
</Img>
