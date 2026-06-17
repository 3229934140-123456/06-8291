/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        "vod-bg": "#0f0f0f",
        "vod-card": "#1a1a2e",
        "vod-surface": "#16213e",
        "vod-accent": "#e50914",
        "vod-accent-hover": "#ff1a25",
        "vod-pink": "#e94560",
        "vod-muted": "#8b8b8b",
        "vod-border": "#2a2a3e",
      },
      fontFamily: {
        display: ['"Outfit"', '"Noto Sans SC"', "sans-serif"],
        body: ['"Noto Sans SC"', "sans-serif"],
      },
      animation: {
        "danmaku": "danmaku-scroll 8s linear forwards",
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.4s ease-out",
        "pulse-slow": "pulse 3s ease-in-out infinite",
      },
      keyframes: {
        "danmaku-scroll": {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(-100%)" },
        },
        "fadeIn": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slideUp": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};
