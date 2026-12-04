# `speedcurve`

The `speedcurve` registry script. It loads `https://cdn.speedcurve.com/js/lux.js?id=123456789` for the input of the example. Call `useScriptSpeedcurve(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.speedcurve` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.speedcurve` |
| Function | `useScriptSpeedcurve` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://cdn.speedcurve.com/js/lux.js?id=123456789` |
| Hosts | `cdn.speedcurve.com`, `lux.speedcurve.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/speedcurve.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptSpeedcurve`: a wrong value stops the build with a message that starts with `scripts.registry.speedcurve`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
