<script lang="ts">
  import { BodyAttrs, HeadLink, HeadMeta, HeadScript, HeadStyle, HeadTitle, HtmlAttrs } from "../index.ts"

  let { show = false }: { show?: boolean } = $props()
</script>

<HeadTitle title="About" template="%s | Site" />
<HeadMeta name="description" content="x" />
<HeadLink rel="canonical" href="https://example.com/about" />
<HeadScript type="application/ld+json" innerHTML={"{}"} />
<HeadStyle innerHTML={"p{color:red}"} />
<HtmlAttrs lang="en" />
<BodyAttrs class="dark" />
{#if show}
  <HeadMeta name="robots" content="noindex" />
{/if}
<p>page</p>
