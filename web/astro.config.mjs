// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import { CONFIG } from './src/data/config.ts';

// https://astro.build/config
export default defineConfig({
  site: CONFIG.site.url,
  output: 'server',
  // One URL per page: /blog/x/ gets a 301 to /blog/x, with the query (approach doc D2).
  trailingSlash: 'never',
  adapter: node({ mode: 'standalone' }),

  vite: {
    ssr: {
      external: ['@resvg/resvg-js'],
    },
  },

  // No @astrojs/sitemap: src/pages/sitemap.xml.ts is the only sitemap (approach doc D6).
});
