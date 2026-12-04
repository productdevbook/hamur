# @hamur/i18n

The first-party internationalization module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It copies your pages per locale, translates messages with an ICU MessageFormat subset compiled at build time, and gives every UI library the same `useI18n()` and `useLocale()`. A page's locale comes from its URL only. It has no dependency.

## Install

```sh
bun add @hamur/i18n
```

Add it to `modules` in `hamur.config.ts` and set the `i18n` key:

```ts
import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "react",
  modules: [i18n],
  i18n: { locales: ["en", "fr"], defaultLocale: "en" },
})
```

## Example

Messages live in `locales/<code>.json`. In a page, import from the entry of your library (`@hamur/i18n/react`, `/vue`, `/preact`, `/svelte`, `/solid` or `/html`):

```tsx
import { useI18n } from "@hamur/i18n/react"

export default function Home() {
  const { t } = useI18n()
  return <h1>{t("home.hello", { name: "Ada" })}</h1>
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [internationalization page](https://docs.productdevbook.com/i18n). MIT license.
