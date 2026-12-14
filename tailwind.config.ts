import type { Config } from 'tailwindcss';

function withOpacity(variableName: string) {
  return (({ opacityValue }: { opacityValue?: string }) => {
    if (opacityValue !== undefined) {
      const numeric = Number(opacityValue);
      const pct = Number.isFinite(numeric)
        ? `${+(numeric * 100).toFixed(2)}%`
        : `calc(${opacityValue} * 100%)`;
      return `color-mix(in srgb, var(${variableName}) ${pct}, transparent)`;
    }
    return `var(${variableName})`;
  }) as unknown as string;
}

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: withOpacity('--surface'),
        'surface-dim': withOpacity('--surface-dim'),
        'surface-bright': withOpacity('--surface-bright'),
        'surface-container-lowest': withOpacity('--surface-container-lowest'),
        'surface-container-low': withOpacity('--surface-container-low'),
        'surface-container': withOpacity('--surface-container'),
        'surface-container-high': withOpacity('--surface-container-high'),
        'surface-container-highest': withOpacity('--surface-container-highest'),
        'on-surface': withOpacity('--on-surface'),
        'on-surface-variant': withOpacity('--on-surface-variant'),
        'inverse-surface': withOpacity('--inverse-surface'),
        'inverse-on-surface': withOpacity('--inverse-on-surface'),
        outline: withOpacity('--outline'),
        'outline-variant': withOpacity('--outline-variant'),
        'surface-tint': withOpacity('--surface-tint'),

        primary: withOpacity('--primary'),
        'on-primary': withOpacity('--on-primary'),
        'primary-container': withOpacity('--primary-container'),
        'on-primary-container': withOpacity('--on-primary-container'),
        'inverse-primary': withOpacity('--inverse-primary'),
        'primary-fixed': withOpacity('--primary-fixed'),
        'primary-fixed-dim': withOpacity('--primary-fixed-dim'),
        'on-primary-fixed': withOpacity('--on-primary-fixed'),
        'on-primary-fixed-variant': withOpacity('--on-primary-fixed-variant'),

        secondary: withOpacity('--secondary'),
        'on-secondary': withOpacity('--on-secondary'),
        'secondary-container': withOpacity('--secondary-container'),
        'on-secondary-container': withOpacity('--on-secondary-container'),
        'secondary-fixed': withOpacity('--secondary-fixed'),
        'secondary-fixed-dim': withOpacity('--secondary-fixed-dim'),
        'on-secondary-fixed': withOpacity('--on-secondary-fixed'),
        'on-secondary-fixed-variant': withOpacity('--on-secondary-fixed-variant'),

        tertiary: withOpacity('--tertiary'),
        'on-tertiary': withOpacity('--on-tertiary'),
        'tertiary-container': withOpacity('--tertiary-container'),
        'on-tertiary-container': withOpacity('--on-tertiary-container'),
        'tertiary-fixed': withOpacity('--tertiary-fixed'),
        'tertiary-fixed-dim': withOpacity('--tertiary-fixed-dim'),
        'on-tertiary-fixed': withOpacity('--on-tertiary-fixed'),
        'on-tertiary-fixed-variant': withOpacity('--on-tertiary-fixed-variant'),

        error: withOpacity('--error'),
        'on-error': withOpacity('--on-error'),
        'error-container': withOpacity('--error-container'),
        'on-error-container': withOpacity('--on-error-container'),

        background: withOpacity('--background'),
        'on-background': withOpacity('--on-background'),
        'surface-variant': withOpacity('--surface-variant'),
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
        full: '9999px',
      },
      spacing: {
        'margin-mobile': '16px',
        'sub-unit': '4px',
        'base-unit': '8px',
        'margin-desktop': '32px',
        gutter: '16px',
      },
      fontSize: {
        'headline-xl': ['22px', { lineHeight: '1.4', letterSpacing: '-0.02em', fontWeight: '700' }],
        'body-base': ['15px', { lineHeight: '1.6', fontWeight: '400' }],
        hero: ['52px', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '800' }],
        'headline-3xl': ['36px', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        'label-xs': ['11px', { lineHeight: '1.2', fontWeight: '500' }],
        'label-sm': ['13px', { lineHeight: '1.4', fontWeight: '500' }],
        'body-lg': ['18px', { lineHeight: '1.5', fontWeight: '400' }],
        'headline-2xl': ['28px', { lineHeight: '1.3', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-xl-mobile': ['20px', { lineHeight: '1.4', fontWeight: '700' }],
      },
      boxShadow: {
        ambient: '0 4px 24px rgba(91, 79, 232, 0.04), 0 2px 8px rgba(91, 79, 232, 0.02)',
        'ambient-md': '0 8px 32px rgba(91, 79, 232, 0.06), 0 4px 12px rgba(91, 79, 232, 0.03)',
        'ambient-lg': '0 12px 48px rgba(91, 79, 232, 0.08), 0 6px 16px rgba(91, 79, 232, 0.04)',
        'glow-purple': '0 0 20px rgba(124, 58, 237, 0.3)',
        'glow-purple-lg': '0 0 40px rgba(124, 58, 237, 0.4)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        glow: 'glow 2s ease-in-out infinite alternate',
        'slide-up': 'slideUp 0.3s ease-out',
        'fade-in': 'fadeIn 0.3s ease-out',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(124, 58, 237, 0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(124, 58, 237, 0.6)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('tailwindcss-animate'),
  ],
};

export default config;
