import type { Config } from 'tailwindcss';

const config: Config = {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	darkMode: 'class',
	theme: {
		extend: {
			colors: {
				warm: {
					50: '#fdf8f0',
					100: '#f9eed9',
					200: '#f1d9a8',
					300: '#e8c070',
					400: '#dfa040',
					500: '#c8861e',
					600: '#a86c14',
					700: '#855210',
					800: '#63400f',
					900: '#4a3010',
					950: '#2a1c07'
				}
			},
			fontFamily: {
				sans: ['Inter', 'system-ui', 'sans-serif']
			},
			borderRadius: {
				xl: '1rem',
				'2xl': '1.25rem',
				'3xl': '1.5rem'
			},
			boxShadow: {
				warm: '0 4px 24px -4px rgba(200, 134, 30, 0.15)',
				card: '0 2px 12px -2px rgba(0,0,0,0.4)'
			}
		}
	}
};

export default config;
