# `fathomAnalytics`

The `fathomAnalytics` registry script. It loads `https://cdn.usefathom.com/script.js` for the input of the example. Call `useScriptFathomAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.fathomAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.fathomAnalytics` |
| Function | `useScriptFathomAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `site` (required), `spa`, `honorDNT` |
| Default trigger | `client` |
| Script | `https://cdn.usefathom.com/script.js` |
| Hosts | `cdn.usefathom.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/fathom-analytics.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptFathomAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.fathomAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
