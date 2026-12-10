# @hamur/emoji-data

Emoji names, keywords, groups and skin-tone variants for Emoji 18.0, one module per locale, generated from Unicode's
`emoji-test.txt` and the CLDR annotations. No runtime dependencies and no code that fetches: you import a locale, or load it
lazily, and hand it to the picker.

## Install

```sh
npm install @hamur/emoji-data
```

## Use

```ts
import en from '@hamur/emoji-data/en'

const lazy = () => import('@hamur/emoji-data/tr').then((module) => module.default)
```

Locales: `en`, `de`, `es`, `fr`, `ja`, `pt`, `tr`, `zh`. Each default export is an `EmojiData`:

```ts
interface EmojiData {
  locale: string
  version: number
  groups: { id: string; label: string }[]
  emojis: {
    emoji?: string
    name: string
    tags?: string[]
    shortcodes?: string[]
    group: string
    version: number
    skins?: Partial<Record<'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark', string>>
    id?: string
    src?: string
  }[]
}
```

The types are exported from `@hamur/emoji-data`.

- `emoji` is the fully-qualified sequence; `name` and `tags` come from the CLDR annotations of the locale. An emoji the locale
  has not translated yet (the newest ones) keeps the English name and keywords.
- `version` is the Unicode Emoji version that introduced the emoji; `data.version` is the version of the data (18).
- `skins` holds the variants that use one tone for every person. Sequences that mix two tones (a handshake with two
  tones) are left out, as are the component emoji (the skin-tone and hair swatches).
- There are no shortcodes: no standard exists for them. An app that wants them fills `shortcodes` itself.

### Version probes

`@hamur/emoji-data/probes` has the first emoji of each Emoji version and one flag, read from `emoji-test.txt`, for a picker
to draw on a canvas and decide which versions the user's fonts support:

```ts
import probes from '@hamur/emoji-data/probes'

probes.versions
probes.flag
```

## Sources

`scripts/sources.ts` pins every source file by URL and SHA-256: `emoji-test.txt` of Emoji 18.0 from unicode.org, and the
`annotations` and `annotationsDerived` files of CLDR release 49 for each locale. `bun run generate` downloads them to
`.cache/` and writes `src/data/`; `bun run build` does that first. The generated modules are not committed.

## Licenses

The code is MIT. The generated data is derived from Unicode data files and is under the Unicode License v3; its notice is in
[`LICENSE`](./LICENSE) and ships with the package.
