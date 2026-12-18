// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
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

  integrations: [sitemap()],
});
