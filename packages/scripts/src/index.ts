import type { ScriptRegistryEntry, ScriptsOptions } from "./types.ts"

export { default } from "./module.ts"
export type {
  HamurScripts,
  PostConsentTrigger,
  PrivacyFlags,
  ScriptActions,
  ScriptConfigTrigger,
  ScriptConsent,
  ScriptDefaultOptions,
  ScriptElementTrigger,
  ScriptInput,
  ScriptPage,
  ScriptProps,
  ScriptProxy,
  ScriptRegistryApis,
  ScriptRegistryConsent,
  ScriptRegistryEntry,
  ScriptRegistryInputs,
  ScriptRegistryOptions,
  ScriptsGlobalsOptions,
  ScriptsOptions,
  ScriptsRegistryOptions,
  ScriptStatus,
  ScriptTrigger,
  ScriptTriggerConsentOptions,
  ScriptTriggerElementOptions,
  ScriptTriggerIdleTimeoutOptions,
  ScriptTriggerInteractionOptions,
  UseScript,
  UseScriptOptions,
  UseScripts,
  WarmupStrategy,
} from "./types.ts"
export type {
  CrispFacadeProps,
  FacadeTriggerName,
  IntercomFacadeProps,
  LatLng,
  MapsFacadeProps,
  VimeoFacadeProps,
  YouTubeFacadeProps,
} from "./runtime/facades.ts"

declare module "hamur" {
  interface HamurModuleOptions {
    scripts?: ScriptsOptions
  }
  interface HamurHooks {
    /** Once in `modules:done`, with the built-in registry entries by name; add an entry or replace one by assigning its name. */
    "scripts:registry": (entries: Record<string, ScriptRegistryEntry>) => void | Promise<void>
  }
}
