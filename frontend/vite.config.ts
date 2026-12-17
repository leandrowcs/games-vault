import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'games-vault-logo.svg',
        'games-vault-192.png',
        'games-vault-512.png',
        'games-vault-maskable-192.png',
        'games-vault-maskable-512.png',
      ],
      manifest: {
        name: 'Games Vault',
        short_name: 'Games Vault',
        description: 'Organize seus jogos, missões e progresso em um só lugar.',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b111b',
        theme_color: '#0b111b',
        lang: 'pt-BR',
        icons: [
          { src: '/games-vault-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/games-vault-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/games-vault-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/games-vault-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-auth',
              test: /node_modules[\\/]@firebase[\\/]auth[\\/]/,
              priority: 30,
            },
            {
              name: 'firebase-firestore',
              test: /node_modules[\\/]@firebase[\\/]firestore[\\/]/,
              maxSize: 400_000,
              priority: 25,
            },
            {
              name: 'firebase',
              test: /node_modules[\\/](@firebase|firebase)[\\/]/,
              priority: 20,
            },
            {
              name: 'vendor',
              test: /node_modules/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
