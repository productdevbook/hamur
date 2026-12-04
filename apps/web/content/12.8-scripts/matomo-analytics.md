# `matomoAnalytics`

The `matomoAnalytics` registry script. It loads `https://analytics.example.com/matomo.js` for the input of the example. Call `useScriptMatomoAnalytics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.matomoAnalytics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.matomoAnalytics` |
| Function | `useScriptMatomoAnalytics` of `@hamur/scripts/<library>` |
| Input keys | `matomoUrl` (required), `siteId` (required), `trackerUrl` |
| Default trigger | `client` |
| Script | `https://analytics.example.com/matomo.js` |
| Hosts |  |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/matomo-analytics.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptMatomoAnalytics`: a wrong value stops the build with a message that starts with `scripts.registry.matomoAnalytics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
