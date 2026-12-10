# @hamur/emoji-data

Emoji names, keywords, groups and skin-tone variants for Emoji 18.0 in 141 locales, one module per locale, generated from
Unicode's `emoji-test.txt` and the CLDR annotations. No runtime dependencies and no code that fetches: you import a locale, or load it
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

Locales (141): `af`, `ak`, `am`, `ar`, `as`, `ast`, `az`, `ba`, `be`, `bew`, `bg`, `blo`, `bn`, `br`, `bs`, `ca`, `ccp`, `chr`, `cs`, `cv`, `cy`, `da`, `de`, `dsb`, `el`, `en`, `es`, `et`, `eu`, `fa`, `fi`, `fil`, `fo`, `fr`, `frr`, `ga`, `gd`, `gl`, `gu`, `ha`, `he`, `hi`, `hr`, `hsb`, `hu`, `hy`, `ia`, `id`, `ig`, `is`, `it`, `ja`, `jv`, `ka`, `kaa`, `kab`, `kk`, `kl`, `km`, `kn`, `ko`, `kok`, `ku`, `ky`, `lb`, `lij`, `lo`, `lt`, `lv`, `mi`, `mk`, `ml`, `mn`, `mr`, `ms`, `mt`, `my`, `ne`, `nl`, `nn`, `no`, `nso`, `oc`, `om`, `or`, `pa`, `pcm`, `pl`, `ps`, `pt`, `qu`, `quc`, `rhg`, `rm`, `ro`, `ru`, `rw`, `sat`, `sc`, `sd`, `shn`, `si`, `sk`, `sl`, `so`, `sq`, `sr`, `sv`, `sw`, `ta`, `te`, `tg`, `th`, `ti`, `tk`, `tn`, `to`, `tr`, `ug`, `uk`, `ur`, `uz`, `vi`, `wo`, `xh`, `yo`, `yue`, `zh`, `zu`, `en-GB`, `es-419`, `fr-CA`, `pt-PT`, `zh-Hant`, `zh-Hant-HK`, `sr-Latn`, `yue-Hans`, `hi-Latn`, `pa-Arab`, `kk-Arab`, `ff-Adlm`.

These are every CLDR 49 language with emoji annotations, plus the regional and script variants that have a file of their own with
real differences: `en-GB`, `es-419`, `fr-CA`, `pt-PT`, `zh-Hant`, `zh-Hant-HK`, `sr-Latn`, `yue-Hans`, `hi-Latn`, `pa-Arab`,
`kk-Arab` and `ff-Adlm`. A variant falls back to its parent (`pt-PT` to `pt`) before English. Left out because almost nothing
is translated (over 90% of the names would be English): `doi`, `ff`, `mai`, `sa`, `tt`, `ceb`, `ckb`, `mni`, `vec`, `cop`,
`bgn`, `su`, `syr` and `pap`.

Each locale module is small: the emoji, their groups, versions and skin variants live once in a shared module, and a locale
adds its names, keywords and group labels. `import data from '@hamur/emoji-data/<locale>'` still returns a full `EmojiData`.
Group labels are translated for `en`, `en-GB`, `de`, `es`, `es-419`, `fr`, `fr-CA`, `ja`, `pt`, `pt-PT`, `tr`, `zh`, `zh-Hant` and
`zh-Hant-HK`; the other locales have English labels, which the picker's `labels` can override. Locales where more than a fifth of
the names are still English (`ia`, `ff-Adlm`, `kaa`, `hi-Latn`, `oc`, `ccp`, `rhg`, `sat`, `blo`, `ast`, `bew`, `ku`, `pa-Arab`
and others) keep the English name and keywords for those emoji; `bun run generate` prints the share per locale.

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
  has not translated keeps the English name and keywords.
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

`scripts/sources.ts` pins `emoji-test.txt` of Emoji 18.0 from unicode.org by URL and SHA-256, and `scripts/cldr-pins.json` pins the
`annotations` and `annotationsDerived` files of CLDR release 49 for each locale; `bun scripts/pin.ts` rewrites the table. `bun run generate` downloads them to
`.cache/` and writes `src/data/`; `bun run build` does that first. The generated modules are not committed.

## Licenses

The code is MIT. The generated data is derived from Unicode data files and is under the Unicode License v3; its notice is in
[`LICENSE`](./LICENSE) and ships with the package.
