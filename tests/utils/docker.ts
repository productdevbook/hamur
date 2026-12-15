const docker = Bun.which("docker")

/** `docker` when its daemon runs Linux images; the daemon of a Windows runner runs Windows ones only. */
export const dockerPath: string | null =
  docker !== null &&
  Bun.spawnSync([docker, "info", "--format", "{{.OSType}}"], { stderr: "ignore" }).stdout.toString().trim() === "linux"
    ? docker
    : null
