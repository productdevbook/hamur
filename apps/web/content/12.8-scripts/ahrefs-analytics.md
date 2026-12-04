# `ahrefsAnalytics`

The `ahrefsAnalytics` registry script. It loads `https://analytics.ahrefs.com/analytics.js` for the input of the example. Call `useScriptAhrefsAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.ahrefsAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.ahrefsAnalytics` |
| Function | `useScriptAhrefsAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `key` (required) |
| Default trigger | `client` |
| Script | `https://analytics.ahrefs.com/analytics.js` |
| Hosts | `analytics.ahrefs.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/ahrefs-analytics.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptAhrefsAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.ahrefsAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
