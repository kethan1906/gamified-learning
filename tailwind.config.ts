import type { Config } from 'tailwindcss'

export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Built from props, so Tailwind cannot see these names in the source.
  safelist: ['btn-danger', 'physics', 'chemistry', 'biology', 'mathematics', 'neet', 'daily', 'easy', 'medium', 'hard'],
  theme: {
    extend: {
      colors: { ink: 'var(--ink)', paper: 'var(--paper)', panel: 'var(--panel)', pop: 'var(--pop)' },
      fontFamily: {
        display: ['"Bowlby One"', '"Arial Black"', '"Helvetica Neue"', 'sans-serif'],
        body: ['"Atkinson Hyperlegible"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
} satisfies Config
