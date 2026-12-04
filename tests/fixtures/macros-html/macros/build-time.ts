export function buildTime(): string {
  // The marker survives minification, so a bundle that still holds the macro body holds it too.
  return new Date().toISOString().replace("MACRO_BODY_ONLY", "")
}
