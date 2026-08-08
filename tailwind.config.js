/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Dark-first, restrained palette built for trust and legibility.
        vault: {
          bg: '#0b0b0f',
          surface: '#121218',
          raised: '#181820',
          border: '#23232e',
          accent: '#34d399',
          accentDim: '#0f3d33',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(52, 211, 153, 0.25), 0 8px 32px -12px rgba(52, 211, 153, 0.25)',
      },
    },
  },
  plugins: [],
};
