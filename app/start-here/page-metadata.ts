import type { Metadata } from "next";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";

/** Shared metadata for the Start Here, pathway, and educator pages. */
export function guidePageMetadata({ path, title, description, noindex = false }: { path: string; title: string; description: string; noindex?: boolean }): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: "en_US",
      type: "article",
      images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [HUB_OG_IMAGE] },
  };
}

export type Crumb = { name: string; path: string };

/** WebPage + BreadcrumbList structured data, the same shape the credential guides use. */
export function guideStructuredData({ path, title, description, crumbs, extra = [] }: { path: string; title: string; description: string; crumbs: readonly Crumb[]; extra?: readonly object[] }) {
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        inLanguage: "en-US",
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [{ name: "Home", path: "/" }, ...crumbs].map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: crumb.name,
          item: crumb.path === "/" ? SITE_URL : `${SITE_URL}${crumb.path}`,
        })),
      },
      ...extra,
    ],
  };
}
