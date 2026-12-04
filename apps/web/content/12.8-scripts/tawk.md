# `tawk`

The `tawk` registry script. It loads `https://embed.tawk.to/0123456789abcdef01234567/1abcdefgh` for the input of the example. Call `useScriptTawk(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.tawk` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.tawk` |
| Function | `useScriptTawk` of `@hamur/scripts/<library>` |
| Input keys | `propertyId` (required), `widgetId` (required) |
| Default trigger | `manual` |
| Script | `https://embed.tawk.to/0123456789abcdef01234567/1abcdefgh` |
| Hosts | `embed.tawk.to`, `va.tawk.to` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/tawk.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptTawk`: a wrong value stops the build with a message that starts with `scripts.registry.tawk`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
