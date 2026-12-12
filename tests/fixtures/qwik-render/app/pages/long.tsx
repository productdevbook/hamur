import { component$ } from "@qwik.dev/core"

const sections = Array.from({ length: 300 }, (_, index) => index + 1)

export default component$(() => (
  <main>
    <h1>Long page</h1>
    {sections.map((index) => (
      <section key={index}>
        <h2>
          <a href={`#section-${index}`}>Section {index}</a>
        </h2>
        <p>
          The text of section {index} is long enough that the page is far past the size where Qwik flushes its loader.
        </p>
      </section>
    ))}
  </main>
))
