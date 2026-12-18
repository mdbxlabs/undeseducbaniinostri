import { paraglideVitePlugin } from '@inlang/paraglide-js'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      outputStructure: 'message-modules',
      cookieName: 'udbn_locale',
      strategy: ['baseLocale'],
    }),
    tailwindcss(),
    tanstackStart(),
    nitro({
      // Fișierele din /assets au hash în nume: se păstrează un an. Paginile sunt aceleași
      // pentru toți vizitatorii, deci un CDN le poate ține câteva minute; API-urile nu se rețin.
      compressPublicAssets: true,
      routeRules: {
        '/**': {
          headers: {
            'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400',
            'x-content-type-options': 'nosniff',
            'referrer-policy': 'strict-origin-when-cross-origin',
            'x-frame-options': 'DENY',
            'permissions-policy': 'camera=(), microphone=(), geolocation=()',
            'strict-transport-security': 'max-age=31536000; includeSubDomains',
            // Scripturile inline sunt cele de streaming ale TanStack Start (fără nonce încă),
            // deci 'unsafe-inline' rămâne doar pentru script-src și style-src (atributele style din SSR).
            'content-security-policy': [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data:",
              "font-src 'self'",
              "connect-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        },
        '/assets/**': {
          headers: { 'cache-control': 'public, max-age=31536000, immutable' },
        },
        '/api/**': { headers: { 'cache-control': 'no-store' } },
      },
    }),
    viteReact(),
  ],
})
