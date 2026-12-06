/**
 * Prefixes public asset paths for deployments under a base path
 * (GitHub Pages serves this repo from /orbit-analytics/).
 */
export function asset(path: string) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
}
