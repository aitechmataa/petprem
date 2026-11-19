/** @type {import('tailwindcss').Config} */
const ok = (v) => `oklch(var(--${v}) / <alpha-value>)`;
module.exports = {
  blocklist: ["overline"],
  darkMode: ["class"],
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    extend: {
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 4px)", sm: "calc(var(--radius) - 8px)" },
      colors: {
        canvas: ok("canvas"), surface: ok("surface"), subtle: ok("subtle"),
        ink: ok("ink"), ink2: ok("ink2"), ink3: ok("ink3"), line: ok("line"), "line-strong": ok("line-strong"),
        brand: { DEFAULT: ok("brand"), hover: ok("brand-hover"), soft: ok("brand-soft") },
        palm: { DEFAULT: ok("palm"), soft: ok("palm-soft") },
        urgent: { DEFAULT: ok("urgent"), soft: ok("urgent-soft") },
        warn: { DEFAULT: ok("warn"), soft: ok("warn-soft") },
        okc: { DEFAULT: ok("ok"), soft: ok("ok-soft") },
        info: { DEFAULT: ok("info"), soft: ok("info-soft") },
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: { "accordion-down": "accordion-down 0.2s ease-out", "accordion-up": "accordion-up 0.2s ease-out" },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
