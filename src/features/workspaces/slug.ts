const FORBIDDEN = /[<>:"/\\|?*\s\p{Cc}]+/gu;

/**
 * What the Rust side will derive as the workspace slug (`sanitize_component` + lowercase), shown
 * before the workspace exists. A clash adds `-2`, `-3`... on the backend, so this is the preferred slug.
 */
export function slugPreview(name: string): string {
  const slug = name
    .replace(FORBIDDEN, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .toLowerCase();
  return slug || "_";
}

/** Last folder of a path, accepting both separators. */
export function folderName(path: string): string {
  const parts = path.split(/[\\/]/).filter((part) => part !== "");
  return parts[parts.length - 1] ?? path;
}
