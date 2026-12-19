import Link from 'next/link';
import { ChevronIcon } from '@/components/ChevronIcon';
import { breadcrumbStructuredData, type BreadcrumbItem } from '@/lib/breadcrumbs';

interface BreadcrumbsProps {
  /** The trail from the home page down. The last item is the current page and isn't linked. */
  items: BreadcrumbItem[];
}

/**
 * Shared breadcrumb trail (WEB-306), first used on talk pages
 * (/speaking/[slug]). It also outputs the trail as schema.org BreadcrumbList
 * structured data. Styles are in main-theme.css, since any page can use it.
 */
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  // `<` is escaped so a label can never close the script tag (as on the home page).
  const structuredData = JSON.stringify(breadcrumbStructuredData(items)).replace(/</g, '\\u003c');

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <ol>
          {items.map((item, index) => {
            const isCurrent = index === items.length - 1;
            return (
              <li key={item.href}>
                {index > 0 && (
                  <span aria-hidden="true" className="breadcrumbs-separator">
                    <ChevronIcon direction="right" className="breadcrumbs-chevron" />
                  </span>
                )}
                {isCurrent ? (
                  <span aria-current="page">{item.label}</span>
                ) : (
                  <Link href={item.href} className="highlight-link">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
