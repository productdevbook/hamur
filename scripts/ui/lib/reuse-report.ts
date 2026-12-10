/** What `verify.ts` shows of the reuse of `test-all` and `parity` (BN-709): their `reuse` lines. */

/** The lines of a step's output that name a reused process or column (never a miss). */
export function reuseLines(output: string) {
  return output
    .split('\n')
    .map((line) => /^reuse (.+): hit \(key ([0-9a-f]+)\)$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => `${match[1]} [${match[2]}]`)
    .concat(
      output
        .split('\n')
        .filter((line) => /^reuse parity \S+ \S+: [1-9]\d* of \d+ runs reused /.test(line))
        .map((line) =>
          line.replace(
            /^reuse parity (\S+ \S+): (\d+ of \d+ runs reused) \(key ([0-9a-f]+)\)$/,
            '$1: $2 [$3]',
          ),
        ),
    )
}

/** The table's cell: how many processes and column runs the lines stand for. */
export function reuseCell(lines: string[]) {
  if (!lines.length) return '-'
  const runs = lines.filter((line) => / runs reused /.test(line))
  const processes = lines.length - runs.length
  const total = runs.reduce((sum, line) => sum + Number(/: (\d+) of/.exec(line)![1]), 0)
  return [processes ? `${processes} processes` : '', runs.length ? `${total} column runs` : '']
    .filter(Boolean)
    .join(', ')
}
