/**
 * The folder `subdir` (`/`-separated, as the store keeps it) inside `base`, written with the
 * separator `base` already uses. An empty `subdir` is `base` itself.
 */
export function joinSubdir(base: string, subdir: string): string {
  if (subdir === "") return base;
  const separator = base.includes("\\") ? "\\" : "/";
  return base.replace(/[\\/]+$/, "") + separator + subdir.split("/").join(separator);
}
