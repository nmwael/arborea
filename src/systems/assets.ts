/**
 * A/B texture sets: `?ab=<name>` makes every `textures/...` asset load from `textures/ab/<name>/...`,
 * a complete set built by `python3 scripts/asset-recipes.py ab-apply <name>`. Dev-only comparison aid.
 */
export function abVariant(search: string): string | null {
  const name = new URLSearchParams(search).get("ab");
  return name && /^[\w-]+$/.test(name) ? name : null;
}

export function assetUrl(
  path: string,
  base: string = import.meta.env.BASE_URL,
  search: string = typeof window === "undefined" ? "" : window.location.search,
): string {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  let normalizedPath = path.replace(/^\/+/, "");
  const ab = abVariant(search);
  if (ab && normalizedPath.startsWith("textures/") && !normalizedPath.startsWith("textures/ab/")) {
    normalizedPath = `textures/ab/${ab}/${normalizedPath.slice("textures/".length)}`;
  }
  return `${normalizedBase}${normalizedPath}`;
}
