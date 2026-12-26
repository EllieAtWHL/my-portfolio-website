/**
 * Whether a navbar link points at the page being viewed, for aria-current.
 *
 * A section's home link (`/` on the main site, `/spurs-women` on the fan
 * site) only matches itself, so it isn't marked on every page beneath it.
 * Any other link also matches the pages beneath it, so Experience stays
 * marked on `/experience/<role>`.
 */
export function isCurrentPage(pathname: string | null, href: string, sectionHome: string): boolean {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (href === sectionHome) return path === href;
  return path === href || path.startsWith(`${href}/`);
}
