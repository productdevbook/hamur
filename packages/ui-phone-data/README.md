# @hamur/phone-data

Telephone numbering data for the 245 regions and 9 non-geographic calling codes of Google's libphonenumber 9.0.45: each
region's calling code, international and national prefixes, the possible lengths of its national number and the formats its
numbers are written in. One module per calling code, generated at install from the pinned `PhoneNumberMetadata.xml`. No runtime
dependencies and no code that fetches: you import what your form needs and hand it to `PhoneInput.Root`'s `metadata`.

## Install

```sh
npm install @hamur/phone-data
```

## Use

```ts
import metadata from '@hamur/phone-data'
import codes from '@hamur/phone-data/codes'
import tr from '@hamur/phone-data/TR'

const groups: Record<string, () => Promise<{ default: typeof tr }>> = {
  '44': () => import('@hamur/phone-data/groups/44'),
  '49': () => import('@hamur/phone-data/groups/49'),
}
const loadMetadata = (callingCode: string) =>
  groups[callingCode]?.().then((module) => module.default)
```

| Module                                                   | What it holds                                                                                                              | Raw        | gzip   | brotli |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | ------ |
| `@hamur/phone-data`                                      | Every region and non-geographic code, with formats                                                                         | 115,426    | 13,967 | 12,175 |
| `@hamur/phone-data/codes`                                | Every region's calling code and prefixes, and the main region of each shared code: enough for the picker and `+` detection | 17,263     | 2,039  | 1,656  |
| `@hamur/phone-data/<REGION>` (`/TR`, `/DE`)              | The whole group of the region's calling code                                                                               | median 465 | 192    | 149    |
| `@hamur/phone-data/US`, `/CA` and the other `+1` regions | The `+1` group: 25 regions                                                                                                 | 5,470      | 808    | 708    |
| `@hamur/phone-data/GB`, `/GG`, `/IM`, `/JE`              | The `+44` group                                                                                                            | 2,517      | 702    | 651    |
| `@hamur/phone-data/groups/<code>` (`/groups/44`)         | The same group by calling code, for `loadMetadata`                                                                         |            |        |        |

Sizes are of the data as JSON, measured by `scripts/generate.ts` (gzip level 9, brotli quality 11). Loading every group
one by one costs 39,494 bytes of brotli against 12,175 for the whole set: load the whole set when a form takes numbers from
anywhere.

A region module re-exports its calling code's group: `/US` and `/CA` are the same module, because the `+1` regions are told
apart by their area codes, which only the whole group holds. Modules merge with object spread:

```ts
import codes from '@hamur/phone-data/codes'
import tr from '@hamur/phone-data/TR'

const metadata = { ...codes, ...tr }
```

## What is in it

A region's entry is a `PhoneRegion` (`@hamur/phone-data` exports the types):

- `callingCode`, `internationalPrefix` (a pattern: `00`, `011`), `nationalPrefix` (`0`), `main` for the main region of a
  shared calling code. These four are the whole entry in `/codes`.
- `lengths`: the possible lengths of the national significant number, from every number type that can be dialled from abroad.
- `nationalPrefixForParsing` and `nationalPrefixTransformRule`, where the national prefix is read by a pattern.
- `leadingDigits`, or `pattern` where no leading digits tell a region of a shared calling code apart (`CA` from `US`).
- `formats`: the formats used internationally, each with its pattern, its national and international text, the leading digits
  that select it and its national prefix rule.

Not in it: the patterns that tell a mobile number from a fixed line or an assigned range from an unassigned one, example numbers,
carrier codes and extensions. A field that checks the length of a number needs none of them, and a number checked against
digit patterns is refused when the data is older than the range it belongs to.

## Source and license

The data is derived from `resources/PhoneNumberMetadata.xml` of Google's libphonenumber at tag `v9.0.45`, pinned by SHA-256 in
`scripts/sources.ts`, under the Apache License 2.0. The package's code is MIT. `LICENSE` holds both licenses and `NOTICE` says
what the generator changes.
