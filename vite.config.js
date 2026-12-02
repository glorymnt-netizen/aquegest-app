import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run build:arquivo" gera um único AquaGest.html que abre direto no computador, sem servidor.
const arquivoUnico = process.env.ARQUIVO_UNICO === '1';

export default defineConfig({
	publicDir: arquivoUnico ? false : 'public',
	base: './',
	plugins: [
		react(),
		arquivoUnico && viteSingleFile(),
		!arquivoUnico && VitePWA({
			registerType: 'autoUpdate',
			injectRegister: 'script-defer',
			includeAssets: ['icon.svg', 'apple-touch-icon.png'],
			manifest: {
				name: 'AquaGest — Orçamentos e Ordens de Serviço',
				short_name: 'AquaGest',
				description: 'Orçamentos e ordens de serviço para poços artesianos, funcionando sem internet.',
				lang: 'pt-BR',
				start_url: './',
				scope: './',
				display: 'standalone',
				orientation: 'any',
				background_color: '#f4f8fa',
				theme_color: '#0E7490',
				icons: [
					{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
					{ src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
					{ src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
				],
			},
			workbox: {
				globPatterns: ['**/*.{js,css,html,svg,png,woff2,ico}'],
				maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
				navigateFallback: 'index.html',
				cleanupOutdatedCaches: true,
			},
		}),
	],
	resolve: {
		extensions: ['.jsx', '.js', '.json'],
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
	build: {
		outDir: arquivoUnico ? 'dist-arquivo' : 'dist',
		chunkSizeWarningLimit: 3000,
	},
});
