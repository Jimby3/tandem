import { fileURLToPath } from 'node:url';
import webpush from 'web-push';

import { renderVapidInstructions } from '../src/lib/server/push/vapid-env.js';

export function generateVapidConfig(subject = 'mailto:you@example.com') {
	const keys = webpush.generateVAPIDKeys();
	return {
		publicKey: keys.publicKey,
		privateKey: keys.privateKey,
		subject
	};
}

export function main() {
	console.log(renderVapidInstructions(generateVapidConfig()));
}

const isExecutedDirectly = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isExecutedDirectly) {
	main();
}
