# `bingUet`

The `bingUet` registry script. It loads `https://bat.bing.com/bat.js` for the input of the example. Call `useScriptBingUet(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.bingUet` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.bingUet` |
| Function | `useScriptBingUet` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://bat.bing.com/bat.js` |
| Hosts | `bat.bing.com`, `bat.r.msn.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/bing-uet.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptBingUet`: a wrong value stops the build with a message that starts with `scripts.registry.bingUet`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
