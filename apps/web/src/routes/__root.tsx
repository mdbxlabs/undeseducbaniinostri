/// <reference types="vite/client" />
import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SectionContinue } from '../components/section-continue'
import { SiteFooter } from '../components/site-footer'
import { SiteHeader } from '../components/site-header'
import { SITE_URL } from '../lib/site'
import { descriptionFor } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import appCss from '../styles/app.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => {
    const pathname = matches.at(-1)?.pathname ?? '/'
    const description = descriptionFor(pathname)
    const canonical = `${SITE_URL}${pathname === '/' ? '' : pathname.replace(/\/$/, '')}`
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title: m.site_name() },
        { name: 'description', content: description },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: canonical },
        { property: 'og:locale', content: 'ro_RO' },
        { property: 'og:site_name', content: m.site_name() },
        { property: 'og:title', content: m.site_name() },
        { property: 'og:description', content: description },
        { property: 'og:image', content: `${SITE_URL}/og.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'theme-color', content: '#5b3e9e' },
        {
          'script:ld+json': {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: m.site_name(),
            url: SITE_URL,
            inLanguage: 'ro',
          },
        },
      ],
      links: [
        { rel: 'canonical', href: canonical },
        { rel: 'stylesheet', href: appCss },
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    }
  },
  shellComponent: RootDocument,
  component: () => <Outlet />,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang={getLocale()}>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh">
        <a
          href="#continut"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-4 focus:py-2"
        >
          {m.skip_link()}
        </a>
        <SiteHeader />
        <main id="continut">{children}</main>
        <SectionContinue />
        <SiteFooter />
        <Scripts />
      </body>
    </html>
  )
}
