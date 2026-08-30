import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#11151A",
        panel: "#1A1F26",
        panel2: "#212832",
        line: "#2C3440",
        paper: "#EDEFF2",
        mute: "#8A94A3",
        tally: "#F4A93A",
        signal: "#4FD1C5"
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"]
      },
      keyframes: {
        wave: {
          "0%, 100%": { transform: "scaleY(0.3)" },
          "50%": { transform: "scaleY(1)" }
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.25" }
        }
      },
      animation: {
        wave: "wave 1.1s ease-in-out infinite",
        blink: "blink 1.6s ease-in-out infinite"
      }
    }
  },
  plugins: []
};

export default config;
