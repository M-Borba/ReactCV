/**
 * One page per demo, at /demos/<slug>. Kept free of React imports because
 * vite.config.ts reads it too, to write an index.html for each page.
 */
export const demoSlugs = ['sketch', 'face-mesh', 'chat', 'id-card'] as const;

export type DemoSlug = (typeof demoSlugs)[number];

export const demoPath = (slug: DemoSlug) => `/demos/${slug}`;
