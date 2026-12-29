import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Built from props, so Tailwind cannot see these names in the source.
  safelist: ['btn-danger', 'physics', 'chemistry', 'biology', 'mathematics', 'neet', 'daily', 'mixed', 'easy', 'medium', 'hard', 'good', 'warn', 'bad', 'brand', 'xp', 'some', 'all', 'r1', 'r2', 'r3', 'locked', 'reward'],
  theme: {
    extend: {
      colors: { ink: 'var(--ink)', paper: 'var(--paper)', panel: 'var(--panel)', surface: 'var(--surface)', sunken: 'var(--sunken)', brand: 'var(--brand)', pop: 'var(--pop)' },
      fontFamily: {
        display: ['"Hanken Grotesk Variable"', 'system-ui', 'sans-serif'],
        body: ['"Hanken Grotesk Variable"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
} satisfies Config
