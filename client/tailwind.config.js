/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Fredoka", "ui-rounded", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        canvas: "#FFF8EC",
        surface: "#FFFFFF",
        ink: "#231F2E",
        "ink-muted": "#5E586E",
        line: "#2A2536",
        describer: {
          DEFAULT: "#FF6B35",
          dark: "#C94518",
          edge: "#D94F1C",
          soft: "#FFF0E8",
          tint: "#FFD8C7",
        },
        builder: {
          DEFAULT: "#0EA5A4",
          dark: "#0B6E6D",
          edge: "#097D7C",
          soft: "#E6F8F7",
          tint: "#BDECEB",
        },
        sunny: {
          DEFAULT: "#FFC83D",
          dark: "#A97500",
          soft: "#FFF7D6",
        },
        grape: {
          DEFAULT: "#6D5DF6",
          dark: "#4939C9",
          soft: "#F0EDFF",
        },
        success: {
          DEFAULT: "#16A34A",
          dark: "#14532D",
          soft: "#DCFCE7",
        },
        warn: {
          DEFAULT: "#D97706",
          dark: "#78350F",
          soft: "#FEF3C7",
        },
        error: {
          DEFAULT: "#DC2626",
          dark: "#7F1D1D",
          soft: "#FEE2E2",
        },
      },
      boxShadow: {
        chunky: "0 5px 0 #2A2536",
        "chunky-sm": "0 3px 0 #2A2536",
        "chunky-lg": "0 8px 0 #2A2536",
        "chunky-coral": "0 5px 0 #B63B10",
        "chunky-teal": "0 5px 0 #076362",
        "chunky-sunny": "0 5px 0 #B98300",
        "chunky-pressed": "0 2px 0 #2A2536",
      },
      borderRadius: {
        chunky: "1.25rem",
        pill: "9999px",
      },
      keyframes: {
        "pop-in": {
          "0%": { transform: "scale(0.86)", opacity: "0" },
          "70%": { transform: "scale(1.04)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "float-soft": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "timer-pulse": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.06)" },
        },
        confetti: {
          "0%": { transform: "translateY(-12px) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translateY(260px) rotate(520deg)", opacity: "0" },
        },
      },
      animation: {
        "pop-in": "pop-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both",
        "float-soft": "float-soft 3.6s ease-in-out infinite",
        "timer-pulse": "timer-pulse 1s ease-in-out infinite",
        confetti: "confetti 2.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards",
      },
    },
  },
  plugins: [],
};
