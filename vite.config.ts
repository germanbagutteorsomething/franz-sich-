import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          id: './',
          name: 'Atelier Français 7 – Gymnasium NRW',
          short_name: 'Français 7',
          description:
            'Interaktives Französisch-Lernportal für Klasse 7 Gymnasium NRW nach Cornelsen À plus! 1 — auch offline nutzbar.',
          lang: 'de',
          theme_color: '#1d4ed8',
          background_color: '#f8fafc',
          display: 'standalone',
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
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,woff,woff2}'],
          globIgnores: ['**/aistudio/**'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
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
        name: 'sync-dist-and-docs-for-github-pages',
        apply: 'build',
        enforce: 'post',
        closeBundle: {
          sequential: true,
          order: 'post',
          handler(error?: Error): void {
            if (error) {
              return;
            }
            const distDir = path.resolve(__dirname, 'dist');
            const srcAssets = path.resolve(__dirname, 'src/assets');
            const distSrcAssets = path.resolve(distDir, 'src/assets');
            if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
              fs.cpSync(srcAssets, distSrcAssets, {recursive: true, force: true});
            }

            // Mirror compiled static site (including sw.js, workbox, manifest)
            // into /docs so GitHub Pages "Deploy from a branch -> /docs" works immediately.
            const docsDir = path.resolve(__dirname, 'docs');
            const docsCnamePath = path.join(docsDir, 'CNAME');
            const rootCnamePath = path.resolve(__dirname, 'CNAME');
            const savedDocsCname = fs.existsSync(docsCnamePath)
              ? fs.readFileSync(docsCnamePath, 'utf-8')
              : fs.existsSync(rootCnamePath)
                ? fs.readFileSync(rootCnamePath, 'utf-8')
                : null;
            if (fs.existsSync(distDir)) {
              fs.rmSync(docsDir, {recursive: true, force: true});
              fs.mkdirSync(docsDir, {recursive: true});
              fs.cpSync(distDir, docsDir, {
                recursive: true,
                force: true,
                filter: (src) => !src.includes(`${path.sep}aistudio`),
              });
              fs.writeFileSync(path.join(docsDir, '.nojekyll'), '');
              if (savedDocsCname !== null) {
                fs.writeFileSync(docsCnamePath, savedDocsCname);
              }
            }
          },
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
