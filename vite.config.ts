import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const now = new Date();
  const appBuildId = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}.${String(now.getUTCDate()).padStart(2, '0')}-${now.getTime().toString(36)}`;
  const appBuiltAt = now.toISOString();
  let resolvedOutDir = path.resolve(__dirname, 'dist');

  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(appBuildId),
      __APP_BUILT_AT__: JSON.stringify(appBuiltAt),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: 'X-Ray Clinic Simulator | عيادة الأشعة',
          short_name: 'X-Ray Clinic',
          description:
            'لعبة محاكاة واقعية ثلاثية الأبعاد لعمل تقني الأشعة داخل عيادة التصوير الطبي: استقبال المرضى، ضبط جهاز الأشعة والأفلام، وتطوير العيادة.',
          theme_color: '#070C14',
          background_color: '#070C14',
          display: 'standalone',
          orientation: 'landscape',
          start_url: './',
          scope: './',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/version.json', 'assets/aistudio/**'],
          navigateFallbackDenylist: [/version\.json/, /\/assets\//],
          runtimeCaching: [
            {
              urlPattern: /version\.json(\?.*)?$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/assets\/.*\.(?:jpg|jpeg|png|webp)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'radiology-assets-images',
                expiration: {
                  maxEntries: 160,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'app-version-manifest',
        configResolved(config) {
          resolvedOutDir = path.resolve(__dirname, config.build.outDir || 'dist');
        },
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath === '/version.json' || urlPath === '/docs/version.json') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.end(
                JSON.stringify({
                  version: appBuildId,
                  builtAt: appBuiltAt,
                })
              );
              return;
            }

            if (urlPath === '/api/reward-frame') {
              try {
                const targetUrl = 'https://cuts-url.com/TWgBY';
                const upstream = await fetch(targetUrl, {
                  headers: {
                    'User-Agent':
                      (req.headers['user-agent'] as string) ||
                      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
                    Accept:
                      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                    'Accept-Language':
                      (req.headers['accept-language'] as string) ||
                      'ar,en-US;q=0.9,en;q=0.8',
                  },
                });
                let html = await upstream.text();
                // Inject base tag so assets (css/js/img) load from cuts-url.com
                if (!html.includes('<base')) {
                  html = html.replace(
                    /<head[^>]*>/i,
                    (match) => `${match}\n<base href="https://cuts-url.com/">`
                  );
                }
                // Neutralize top frame-busting scripts
                html = html.replace(
                  /if\s*\(\s*window\.self\s*!==\s*window\.top\s*\)\s*\{[\s\S]*?\}/gi,
                  '/* bypassed frame-buster */'
                );
                html = html.replace(
                  /window\.top\.location\.href\s*=\s*window\.location\.href;?/gi,
                  '/* bypassed */'
                );

                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader(
                  'Cache-Control',
                  'no-store, no-cache, must-revalidate, proxy-revalidate'
                );
                // Intentionally do NOT set X-Frame-Options or CSP frame-ancestors
                res.end(html);
                return;
              } catch (proxyErr) {
                res.statusCode = 502;
                res.end('Failed to proxy reward page');
                return;
              }
            }

            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          if (!fs.existsSync(resolvedOutDir)) {
            fs.mkdirSync(resolvedOutDir, {recursive: true});
          }
          fs.writeFileSync(
            path.join(resolvedOutDir, 'version.json'),
            JSON.stringify(
              {
                version: appBuildId,
                builtAt: appBuiltAt,
              },
              null,
              2
            ),
            'utf8'
          );
          // Ensure GitHub Pages serves underscore/hashed assets cleanly in both dist/ and docs/
          fs.writeFileSync(path.join(resolvedOutDir, '.nojekyll'), '', 'utf8');
        },
      },
      // Copies src/assets into output dir so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const outAssets = path.resolve(resolvedOutDir, 'src/assets');
          if (fs.existsSync(resolvedOutDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, outAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
