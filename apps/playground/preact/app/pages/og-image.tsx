import { defineOgImage } from "@hamur/og-image/preact"

export default function OgImage() {
  defineOgImage({
    props: { title: "OG image", description: "Drawn from the Default template" },
    alt: "The OG image of this page",
  })
  return (
    <main>
      <h1>OG image</h1>
      <p>
        The og:image tag of this page points at an image drawn from a template. View the page source to find its URL.
      </p>
    </main>
  )
}
