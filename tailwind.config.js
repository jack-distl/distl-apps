const defaultColors = require('tailwindcss/colors')

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Distl brand colors
        coral: {
          50: '#FDF0ED',
          100: '#FCE0D8',
          200: '#F2A090',
          DEFAULT: '#E8806A',
          dark: '#D66B55',
          light: '#F2A090',
        },
        charcoal: '#1A1A1A',
        'off-black': '#111111',
        cream: '#FAF9F7',

        // The SEO Plan screens are shared with the WordPress build
        // (distl-app-wp), which uses pink / sage / ink class names. They map
        // onto this app's coral and cream here, so those files can be copied
        // across unchanged and still look like this app.
        pink: {
          50: '#FDF0ED',
          100: '#FCE0D8',
          // The proposals' pink numerals (01, 02): large text only
          numeral: '#F6ADC6',
          soft: '#FCE0D8',
          light: '#F2A090',
          DEFAULT: '#E8806A',
          dark: '#D66B55',
        },
        sage: {
          light: '#FAF9F7',
          DEFAULT: '#F3F4F6',
          line: '#E5E7EB',
          deep: '#D1D5DB',
        },
        ink: {
          DEFAULT: '#1A1A1A',
          soft: '#666666',
          faint: '#9CA3AF',
        },

        // shadcn/ui semantic colors
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      // Borders one step darker than the fill colours of the same name, so
      // cards, inputs and white buttons hold their edge on cream and white.
      // Only borders (and dividers) change; backgrounds keep the lighter shade.
      borderColor: {
        gray: { ...defaultColors.gray, 50: '#EEF0F2', 100: '#E5E7EB', 200: '#D1D5DB', 300: '#B8BEC6' },
        sage: { line: '#D1D5DB', deep: '#9CA3AF' },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        // WordPress build's large panel corner, kept subtle here.
        panel: '1rem',
      },
      fontFamily: {
        // Poppins, as in the proposals (Proposal Design System): hierarchy from
        // weight, ExtraLight for big headings and numbers, Medium for labels.
        sans: ['Poppins', 'Arial', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
