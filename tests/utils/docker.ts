const docker = Bun.which("docker")

export const dockerPath: string | null =
  docker !== null && Bun.spawnSync([docker, "info"], { stdout: "ignore", stderr: "ignore" }).exitCode === 0
    ? docker
    : null
