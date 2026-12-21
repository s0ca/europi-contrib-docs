import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

import { docsLinks, waveformImages } from './scripts/docs-links.mjs';
import { sidebar } from './scripts/sidebar.mjs';

const base = '/europi-contrib-docs';

export default defineConfig({
  site: 'https://s0ca.github.io',
  base,
  markdown: { remarkPlugins: [waveformImages], rehypePlugins: [[docsLinks, { base }]] },
  integrations: [
    starlight({
      title: 'EuroPi Contrib Docs',
      description: 'Documentation for community EuroPi scripts.',
      defaultLocale: 'en',
      components: {
        Footer: './src/components/StickyFooter.astro',
      },
      customCss: ['./src/styles/custom.css'],
      head: [],
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/s0ca/europi-contrib-docs',
        },
      ],
      sidebar: [
        {
          label: 'Start here',
          items: [
            { label: 'Overview', link: '/' },
            { label: 'About', link: '/about/' },
          ],
        },
        ...sidebar('src/content/docs'),
      ],
    }),
  ],
});
