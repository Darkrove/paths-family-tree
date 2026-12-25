import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))", input: "hsl(var(--input))", ring: "hsl(var(--ring))",
        background: "hsl(var(--background))", foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        sand: { 50:"#faf3e3",100:"#f3e5c3",200:"#e8d29a",300:"#dbb96e",400:"#cda34c",500:"#b98a34",600:"#966d28" },
        night: { 700:"#1b2a4a",800:"#121f3a",900:"#0a1428",950:"#060d1d" },
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
      fontFamily: { sans: ["ui-sans-system","system-ui","sans-serif"], serif: ["Georgia","'Times New Roman'","serif"] },
      keyframes: { pulseGlow: { "0%,100%": { opacity: ".55" }, "50%": { opacity: "1" } }, floatUp: { from: { transform: "translateY(8px)", opacity: "0" }, to: { transform: "translateY(0)", opacity: "1" } } },
      animation: { "pulse-glow": "pulseGlow 3s ease-in-out infinite", "float-up": "floatUp .7s ease-out both" },
    },
  },
  plugins: [],
};
export default config;
