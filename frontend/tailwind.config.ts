import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0A2E4C',
        teal: {
          DEFAULT: '#17A2AE',
          dark: '#0F7E8B',
        },
        accent: {
          orange: '#E4783C',
        },
        slate: {
          text: '#37506A',
          muted: '#5E7488',
          faint: '#9AACB9',
          border: '#DFE7EC',
        },
        good: '#3A8E5F',
        bad: '#B4502F',
      },
      fontFamily: {
        sans: ['"Public Sans"', 'sans-serif'],
        serif: ['"Source Serif 4"', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
