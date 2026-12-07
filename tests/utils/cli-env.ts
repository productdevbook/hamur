/** The environment a test gives a `hamur` it starts: the format is text whatever launched the run, `extra` wins. */
export function cliEnv(extra: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return { ...process.env, HAMUR_FORMAT: "text", ...extra }
}
