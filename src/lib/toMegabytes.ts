const BYTES_PER_MB = 1_000_000

export const toMegabytes = (bytes: number): number =>
  Number((bytes / BYTES_PER_MB).toFixed(2))
