/**
 * URL slugs from names, e.g. "St Andrew's Stadium" -> "st-andrews-stadium".
 *
 * Shared by the admin stadium form and the Groundhopper import script
 * (scripts/lib/groundhopper-stadium-import.js, which loads it through jiti), so
 * both make the same slug for the same name (WEB-371). The output always
 * matches the admin services' slug rule, ^[a-z0-9]+(-[a-z0-9]+)*$, or is empty.
 * Keep this file free of imports so a plain Node script can load it.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
