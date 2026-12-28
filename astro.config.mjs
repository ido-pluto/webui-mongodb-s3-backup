import forms from '@astro-utils/forms/dist/integration.js';
import node from '@astrojs/node';
import { defineConfig, passthroughImageService } from 'astro/config';

export default defineConfig({
    output: 'server',
    adapter: node({ mode: 'standalone', bodySizeLimit: 1024 * 1024 }),
    integrations: [forms],
    // Behind an HTTPS proxy Astro's check refuses the site's own forms. Every form here has a token of its session.
    security: { checkOrigin: false },
    image: { service: passthroughImageService() },
    devToolbar: { enabled: false },
    // The minifier refuses a media query of 98.css.
    vite: { build: { cssMinify: false } },
});
