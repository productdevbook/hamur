# `googleMaps`

The `googleMaps` registry script. It loads `https://maps.googleapis.com/maps/api/js?key=AIzaSyExample0123456789abcdefghijklmnop&loading=async` for the input of the example. Call `useScriptGoogleMaps(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.googleMaps` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.googleMaps` |
| Function | `useScriptGoogleMaps` of `@hamur/scripts/<library>` |
| Input keys | `apiKey` (required), `libraries`, `language`, `region` |
| Default trigger | `manual` |
| Script | `https://maps.googleapis.com/maps/api/js?key=AIzaSyExample0123456789abcdefghijklmnop&loading=async` |
| Hosts | `maps.googleapis.com`, `maps.gstatic.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/google-maps.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptGoogleMaps`: a wrong value stops the build with a message that starts with `scripts.registry.googleMaps`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
