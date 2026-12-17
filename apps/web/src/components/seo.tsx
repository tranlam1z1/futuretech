import Link from 'next/link';
import { Labelled, Text } from '../features/site/locale';
import { siteUrl } from '../lib/public-api';

/** Structured data. `<` is escaped so that text from the CMS cannot close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function Breadcrumb({ items }: { items: { name: string; path: string }[] }) {
  return (
    <Labelled vi="Đường dẫn" en="Breadcrumb" className="text-sm">
      <ol className="flex flex-wrap gap-x-2">
        {items.map((item, index) => (
          <li key={item.path}>
            {index < items.length - 1 ? (
              <>
                <Link href={item.path} className="text-primary underline">
                  {item.name}
                </Link>{' '}
                /
              </>
            ) : (
              <span aria-current="page">{item.name}</span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            item: `${siteUrl()}${item.path}`,
          })),
        }}
      />
    </Labelled>
  );
}

/** Plain share links: no third-party script runs on the page. */
export function ShareLinks({ url, title }: { url: string; title: string }) {
  const link = 'inline-flex min-h-11 items-center text-primary underline';
  return (
    <p className="flex flex-wrap items-center gap-x-4 text-sm">
      <span className="text-muted-foreground">
        <Text vi="Chia sẻ:" en="Share:" />
      </span>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        Facebook
      </a>
      <a
        href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`}
        className={link}
      >
        Email
      </a>
    </p>
  );
}
