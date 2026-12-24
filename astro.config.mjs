import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://libreria-garabato.netlify.app',
  integrations: [sitemap()],
});