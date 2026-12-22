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
`kk-Arab` and `ff-Adlm`. Not shipped, because over 90% of the names are missing in CLDR 49: `doi`, `ff`, `mai`, `sa`, `tt`, `ceb`, `ckb`, `mni`, `vec`, `cop`,
`bgn`, `su`, `syr` and `pap`.

Each locale module is small: the emoji, their groups, versions and skin variants live once in a shared module, and a locale
adds its names, keywords and group labels. `import data from '@hamur/emoji-data/<locale>'` still returns a full `EmojiData`.

## Coverage

Names and keywords come from the CLDR annotations and annotationsDerived files, resolved through CLDR's own inheritance: the
locale, then its parent from `parentLocales` in `supplementalData.xml` or by dropping the last subtag (`en-GB` to `en_001` to
`en`, `nn` to `no`, `hi-Latn` to `en_IN` to `en`), and so on. Nothing is translated or invented here. An emoji with no name
anywhere in that chain keeps the English name and keywords, so a locale is never missing an entry, but it can show English text.

- 84 of the 141 locales name every emoji from CLDR. 23 more are missing at most 1% (18 emoji at most).
- Partial, with the share of emoji still in English below 20%: `mi` 19%, `om` 16%, `qu` and `br` 15%, `ak`, `da`, `frr` and `ig` 14%,
  `lij` 6%.
- Mostly English, with the share of emoji still in English: `ast` 85%, `bew` 85%, `ku` 84%, `ia` 82%, `ff-Adlm` 81%, `kaa` 78%, `oc` 74%,
  `ccp` 74%, `rhg` 71%, `sat` 70%, `blo` 69%, `kl` 38%, `kab` 35%, `quc`, `nso`, `tn`, `pa-Arab`, `lb`, `rw`, `tg`, `ug`, `xh` and
  `mt` 33%, `wo` 31%, `sc` 28%.
- Not shipped, because over 90% of the names are missing in CLDR 49: `doi`, `ff`, `mai`, `sa`, `tt`, `ceb`, `ckb`, `mni`, `vec`,
  `cop`, `bgn`, `su`, `syr` and `pap`.

Group labels come from the character labels in CLDR's `main/<locale>.xml`, resolved through the same chain and ending at the
root locale, whose labels are English: `smiley` for Smileys & Emotion, `person` for People & Body, then `animals_nature`,
`food_drink`, `travel_places`, `activities`, `objects`, `symbols` and `flags`. They are CLDR's words, singular for `activity`, `object` and `symbol`, with the first letter capitalised by the
locale's own rules (scripts without case are left as they are); a picker that wants other words overrides them with its `labels`.
107 locales have a label of their own for all nine groups. Of the rest, 12 have eight (the ninth, `smiley`, is the root value
CLDR itself inherits), 7 have five to seven, and 15 have none in CLDR and use the root English labels.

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

`scripts/sources.ts` pins `emoji-test.txt` of Emoji 18.0 from Unicode's `unicodetools` repository by URL and SHA-256, and `scripts/cldr-pins.json` pins the
`annotations` and `annotationsDerived` files of CLDR release 49 for each locale; `bun scripts/pin.ts` rewrites the table. `bun run generate` downloads them to
`.cache/` and writes `src/data/`; `bun run build` does that first. The generated modules are not committed.

## Licenses

The code is MIT. The generated data is derived from Unicode data files and is under the Unicode License v3; its notice is in
[`LICENSE`](./LICENSE) and ships with the package.
