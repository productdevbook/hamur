# `leaflet`

The `leaflet` registry script. It loads `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` for the input of the example. Call `useScriptLeaflet(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.leaflet` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.leaflet` |
| Function | `useScriptLeaflet` of `@hamur/scripts/<library>` |
| Input keys | `version` |
| Default trigger | `manual` |
| Script | `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` |
| Hosts | `unpkg.com` |
| Bundle | yes: `scripts.bundle: ["leaflet"]` |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/leaflet.ts

It loads when `load()` is called or when the trigger you pass fires. List `leaflet` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptLeaflet`: a wrong value stops the build with a message that starts with `scripts.registry.leaflet`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
