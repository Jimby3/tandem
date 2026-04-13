export type VapidConfig = {
	publicKey: string;
	privateKey: string;
	subject: string;
};

export function formatVapidEnvLines(config: VapidConfig): string[] {
	return [
		`VAPID_PUBLIC_KEY=${config.publicKey}`,
		`VAPID_PRIVATE_KEY=${config.privateKey}`,
		`VAPID_SUBJECT=${config.subject}`
	];
}

export function renderVapidInstructions(config: VapidConfig): string {
	return ['', 'Add these to your .env file:', '', ...formatVapidEnvLines(config), ''].join('\n');
}
