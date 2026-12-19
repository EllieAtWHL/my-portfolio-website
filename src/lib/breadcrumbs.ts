import { SITE_URL } from '@/lib/site';

/** One step in a breadcrumb trail. The last item is the current page. */
export interface BreadcrumbItem {
  label: string;
  /** Site-relative path, e.g. /speaking. */
  href: string;
}

/**
 * schema.org BreadcrumbList for a trail (WEB-306), so search engines can show
 * it in results. It is built from the same items `Breadcrumbs` renders, so the
 * markup and the structured data can't drift apart.
 */
export function breadcrumbStructuredData(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: item.href === '/' ? SITE_URL : `${SITE_URL}${item.href}`,
    })),
  };
}
