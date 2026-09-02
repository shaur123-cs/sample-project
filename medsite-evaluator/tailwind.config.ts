import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#e6f7fb',
          100: '#b3e7f5',
          200: '#80d7ef',
          300: '#4dc7e9',
          400: '#26bae5',
          500: '#00b4d8',
          600: '#009ab9',
          700: '#00809a',
          800: '#00657b',
          900: '#004b5c',
        },
        surface: {
          900: '#0f1117',
          800: '#16191f',
          700: '#1a1d26',
          600: '#22263a',
          500: '#2c3047',
        },
      },
    },
  },
  plugins: [],
}

export default config
