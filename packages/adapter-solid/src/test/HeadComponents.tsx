import { BodyAttrs, HeadLink, HeadMeta, HeadScript, HeadStyle, HeadTitle, HtmlAttrs } from "../index.ts"

export default function HeadComponents(props: { show?: boolean }) {
  return (
    <>
      <HeadTitle title="About" template="%s | Site" />
      <HeadMeta name="description" content="x" />
      <HeadLink rel="canonical" href="https://example.com/about" />
      <HeadScript type="application/ld+json" innerHTML="{}" />
      <HeadStyle innerHTML="p{color:red}" />
      <HtmlAttrs lang="en" />
      <BodyAttrs class="dark" />
      {props.show ? <HeadMeta name="robots" content="noindex" /> : null}
      <p>page</p>
    </>
  )
}
