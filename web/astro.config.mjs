// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import { CONFIG } from './src/data/config.ts';

// https://astro.build/config
export default defineConfig({
  site: CONFIG.site.url,
  output: 'server',
  adapter: node({ mode: 'standalone' }),

  vite: {
    ssr: {
      external: ['@resvg/resvg-js'],
    },
  },

  // No @astrojs/sitemap: src/pages/sitemap.xml.ts is the only sitemap (approach doc D6).
});
