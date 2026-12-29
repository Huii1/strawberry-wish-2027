import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['bunny-icon.svg'],
      manifest: {
        name: '王木木的草莓星愿 · 2027高考冲刺小屋',
        short_name: '草莓星愿2027',
        description: '献给王木木的2027高考粉色闯关小屋与专属陪伴官实时同步空间',
        theme_color: '#FFF5F8',
        background_color: '#FFF5F8',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'bunny-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  build: {
    target: 'esnext',
    minify: 'terser',
  },
  server: {
    port: 5173,
    host: true,
  },
});
