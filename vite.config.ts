import { config as loadDotenv } from 'dotenv';
import { sveltekit } from '@sveltejs/kit/vite';
import { getSocketServer } from './src/lib/server/socketServer.js';
import { defineConfig } from 'vitest/config';
import type { ViteDevServer } from 'vite';

export function socketIoDevPlugin(
	resolveSocketServer: typeof getSocketServer = getSocketServer
) {
	return {
		name: 'socket-io-dev',
		configureServer(server: ViteDevServer) {
			if (!server.httpServer) return;

			const io = resolveSocketServer(server.httpServer);

			server.httpServer.once('close', () => {
				io.close();
				globalThis._tandemIO = undefined;
			});
		}
	};
}

// Load .env into process.env for the dev server (PM2 doesn't). Skip under vitest:
// DB integration tests must opt into a database explicitly, never inherit the dev one.
if (!process.env.VITEST) {
	loadDotenv();
}

export default defineConfig({
	plugins: [sveltekit(), socketIoDevPlugin()],
	server: {
		port: 3002,
		host: true,
		allowedHosts: ['home-server.tail7ea870.ts.net', 'home-server']
	},
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		environment: 'node',
		globals: true
	}
});
