import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import legacy from '@vitejs/plugin-legacy';

// Svelte scopes nested selectors as `a.svelte-x b:where(.svelte-x)`. Safari before 14 does not know :where()
// and drops those rules entirely (giant tab bar icons on iOS 12), so write the scope class out plainly.
const plainScopeClasses = () => ({
  name: 'plain-svelte-scope-classes',
  enforce: 'post',
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type === 'asset' && file.fileName.endsWith('.css') && typeof file.source === 'string') {
        file.source = file.source.replace(/:where\((\.svelte-[\w-]+)\)/g, '$1');
      }
    }
  },
});

export default defineConfig({
  // Relative base so the build works on any path, e.g. GitHub Pages at /letters/.
  base: './',
  plugins: [
    svelte(),
    plainScopeClasses(),
    // Old iPads (iOS 12, Safari 12) still need to run the app: lower the syntax that far and add the
    // few missing built-ins (such as String.replaceAll) as polyfills. No separate legacy bundle.
    legacy({ modernTargets: ['safari >= 12', 'ios_saf >= 12', 'chrome >= 80', 'firefox >= 78', 'edge >= 88'], modernPolyfills: true, renderLegacyChunks: false }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'logo.png'],
      manifest: {
        name: 'Letters – jouw handschrift als lettertype',
        short_name: 'Letters',
        description: 'Maak een lettertype van je eigen handschrift.',
        lang: 'nl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#fbf5ea',
        theme_color: '#e4553f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'] },
    }),
  ],
});
