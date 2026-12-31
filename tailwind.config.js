/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      screens: {
        short: { raw: '(max-height: 520px)' },
      },
      colors: {
        veloster: {
          navy: '#060c1a',
          slate: '#0d172c',
          panel: '#101d36',
          amber: '#ff7a18',
          orange: '#ff5500',
          gold: '#eab308',
          cyan: '#38bdf8',
        },
      },
      fontFamily: {
        display: ['"Orbitron"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(255, 122, 24, 0.35)',
        gold: '0 0 20px rgba(234, 179, 8, 0.3)',
      },
    },
  },
  plugins: [],
};
