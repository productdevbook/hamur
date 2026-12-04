# `calendly`

The `calendly` registry script. It loads `https://assets.calendly.com/assets/external/widget.js` for the input of the example. Call `useScriptCalendly(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.calendly` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.calendly` |
| Function | `useScriptCalendly` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://assets.calendly.com/assets/external/widget.js` |
| Hosts | `assets.calendly.com`, `calendly.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/calendly.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptCalendly`: a wrong value stops the build with a message that starts with `scripts.registry.calendly`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
