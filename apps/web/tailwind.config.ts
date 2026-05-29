import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Za-Chat brand — deep indigo/violet with warm accent
        brand: {
          50: '#eef0ff',
          100: '#e0e3ff',
          200: '#c7ccff',
          300: '#a5a8ff',
          400: '#857ffb',
          500: '#6c5cf5',
          600: '#5b3fe6',
          700: '#4d31cb',
          800: '#402ba4',
          900: '#372a82',
          950: '#221752',
        },
        surface: {
          0: '#0a0a0f',
          1: '#101018',
          2: '#16161f',
          3: '#1d1d29',
          4: '#262635',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(108,92,245,0.25), 0 8px 40px -12px rgba(108,92,245,0.45)',
        soft: '0 1px 2px rgba(0,0,0,0.2), 0 8px 24px -16px rgba(0,0,0,0.5)',
        panel: '0 24px 64px -32px rgba(0,0,0,0.7)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.8)', opacity: '0.7' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s cubic-bezier(0.16,1,0.3,1)',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
