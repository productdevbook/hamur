/** Ends stdout and stderr, waiting for a pipe to take what was written, then exits: Bun drops the backlog on exit. */
export async function drainAndExit(code: number): Promise<never> {
  await Promise.all(
    [process.stdout, process.stderr].map(
      (stream) =>
        new Promise<void>((done) => {
          stream.on("error", () => done())
          stream.end(() => done())
        }),
    ),
  )
  process.exit(code)
}
