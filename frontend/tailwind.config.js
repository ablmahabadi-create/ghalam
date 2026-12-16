/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'rgb(var(--border) / <alpha-value>)',
        input: 'rgb(var(--input) / <alpha-value>)',
        ring: 'rgb(var(--ring) / <alpha-value>)',
        background: 'rgb(var(--background) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
          foreground: 'rgb(var(--primary-foreground) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--secondary) / <alpha-value>)',
          foreground: 'rgb(var(--secondary-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'rgb(var(--destructive) / <alpha-value>)',
          foreground: 'rgb(var(--destructive-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'rgb(var(--muted) / <alpha-value>)',
          foreground: 'rgb(var(--muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          foreground: 'rgb(var(--accent-foreground) / <alpha-value>)',
        },
        card: {
          DEFAULT: 'rgb(var(--card) / <alpha-value>)',
          foreground: 'rgb(var(--card-foreground) / <alpha-value>)',
        },
        success: 'rgb(var(--success) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        q: {
          canvas: 'var(--q-canvas)',
          surface: 'var(--q-surface)',
          ink: 'var(--q-ink)',
          soft: 'var(--q-soft)',
          faint: 'var(--q-faint)',
          line: 'var(--q-line)',
          hover: 'var(--q-hover)',
          brand: 'var(--q-brand)',
          'brand-ink': 'var(--q-brand-ink)',
          'brand-soft': 'var(--q-brand-soft)',
          correctness: 'var(--q-correctness)',
          'correctness-soft': 'var(--q-correctness-soft)',
          clarity: 'var(--q-clarity)',
          'clarity-soft': 'var(--q-clarity-soft)',
          engagement: 'var(--q-engagement)',
          'engagement-soft': 'var(--q-engagement-soft)',
          delivery: 'var(--q-delivery)',
          'delivery-soft': 'var(--q-delivery-soft)',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: ['var(--uipm-font-body)', 'Vazirmatn', 'system-ui', 'sans-serif'],
        display: ['var(--uipm-font-heading)', 'Vazirmatn', 'sans-serif'],
        heading: ['var(--uipm-font-heading)', 'Vazirmatn', 'sans-serif'],
      },
      boxShadow: {
        'q-sm': 'var(--q-shadow-sm)',
        'q-md': 'var(--q-shadow-md)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
