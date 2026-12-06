/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // "white" pasa a ser la tinta del tema: blanco en oscuro, violeta profundo en claro.
        // Asi text-white/60, bg-white/[0.04], border-white/10... funcionan solos en ambos modos.
        white: 'rgb(var(--ink) / <alpha-value>)',
        snow: '#ffffff',
        bg0: 'rgb(var(--bg) / <alpha-value>)',
        bg1: 'rgb(var(--bg-deep) / <alpha-value>)',
        panel: 'rgb(var(--panel) / <alpha-value>)',
        'dark-bg': '#030108',
        'dark-panel': '#0c0717',
        'purple-base': '#13052A',
        'purple-glow': 'rgb(var(--glow) / <alpha-value>)',
        'purple-light': 'rgb(var(--glow2) / <alpha-value>)',
        'cyan-neon': 'rgb(var(--cyan) / <alpha-value>)',
        'pink-neon': 'rgb(var(--pink) / <alpha-value>)',
        'dark-pill': '#130A24',
        // borde unico del sistema (ver --line en index.css)
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
      },
      borderRadius: {
        '3xl': '1.5rem',
        '4xl': '2rem',
        '5xl': '2.5rem',
        'blob': '40% 60% 70% 30% / 40% 50% 60% 50%',
        'blob-alt': '60% 40% 30% 70% / 50% 40% 50% 60%',
      },
      animation: {
        'blob-spin': 'blobSpin 10s infinite alternate ease-in-out',
        'blob-spin-reverse': 'blobSpinRev 12s infinite alternate ease-in-out',
        'noise-shift': 'noiseShift 1s infinite alternate steps(10)',
      },
      keyframes: {
        blobSpin: {
          '0%': { transform: 'rotate(0deg) scale(1) translate(0, 0)' },
          '50%': { transform: 'rotate(180deg) scale(1.2) translate(10%, -10%)' },
          '100%': { transform: 'rotate(360deg) scale(1) translate(-10%, 10%)' },
        },
        blobSpinRev: {
          '0%': { transform: 'rotate(360deg) scale(1) translate(0, 0)' },
          '50%': { transform: 'rotate(180deg) scale(0.8) translate(-10%, 15%)' },
          '100%': { transform: 'rotate(0deg) scale(1.2) translate(10%, -15%)' },
        },
        noiseShift: {
          '0%': { transform: 'translate(0,0)' },
          '10%': { transform: 'translate(-5%,-5%)' },
          '20%': { transform: 'translate(-10%,5%)' },
          '30%': { transform: 'translate(5%,-10%)' },
          '40%': { transform: 'translate(-5%,15%)' },
          '50%': { transform: 'translate(-10%,5%)' },
          '60%': { transform: 'translate(15%,0)' },
          '70%': { transform: 'translate(0,10%)' },
          '80%': { transform: 'translate(-15%,0)' },
          '90%': { transform: 'translate(10%,5%)' },
          '100%': { transform: 'translate(5%,0)' },
        }
      }
    },
  },
  plugins: [],
}
