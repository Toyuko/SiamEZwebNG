import type { Config } from "tailwindcss";

const config: Config = {
  // Same as `darkMode: "class"` (Tailwind 3.4 emits `:where(.dark, .dark *)`), but `dark:`
  // utilities are switched off inside `.light-only` — used by surfaces with no dark
  // design (the admin), so an OS/user dark theme can't produce pale-on-white text there.
  // Wrapped in :where() so specificity is unchanged.
  darkMode: ["variant", "&:where(.dark, .dark *):not(:where(.light-only, .light-only *))"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic (theme-aware via CSS vars in globals.css)
        background: "var(--background)",
        foreground: "var(--foreground)",
        muted: "var(--muted)",
        card: "var(--card)",
        "card-foreground": "var(--card-foreground)",
        border: "var(--border)",
        "header-bg": "var(--header-bg)",
        "header-border": "var(--header-border)",
        "header-text": "var(--header-text)",
        "header-text-muted": "var(--header-text-muted)",
        input: "var(--input)",
        "input-border": "var(--input-border)",
        overlay: "var(--overlay)",
        ring: "var(--ring)",
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        // Brand – Premium SiamEZ palette (CSS var single source)
        siam: {
          navy: {
            DEFAULT: "var(--siam-navy)",
            deep: "var(--siam-navy-deep)",
          },
          blue: {
            DEFAULT: "var(--siam-blue)",
            light: "var(--siam-blue-light)",
            dark: "var(--siam-blue-dark)",
            bright: "var(--siam-blue-bright)",
            mid: "var(--siam-blue-mid)",
            // Brand blue as *text* on dark-theme surfaces (globals.css): use as `dark:text-siam-blue-on-dark`.
            "on-dark": "var(--siam-blue-on-dark)",
          },
          yellow: {
            DEFAULT: "var(--siam-yellow)",
            light: "var(--siam-yellow-light)",
            dark: "var(--siam-yellow-dark)",
          },
          surface: {
            DEFAULT: "var(--siam-surface)",
            pale: "var(--siam-surface-pale)",
          },
          "admin-bg": "var(--siam-admin-bg)",
          ink: {
            DEFAULT: "var(--siam-ink)",
            muted: "var(--siam-ink-muted)",
            subtle: "var(--siam-ink-subtle)",
          },
          // Hairline borders / inactive track on light surfaces (booking flow).
          line: "var(--siam-line)",
          gray: {
            DEFAULT: "#374151",
            light: "#6b7280",
            dark: "#1f2937",
          },
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "var(--font-thai)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      fontSize: {
        "display-lg": ["clamp(2.25rem, 5vw, 3.5rem)", { lineHeight: "1.15" }],
        "display-md": ["clamp(1.875rem, 4vw, 2.5rem)", { lineHeight: "1.2" }],
      },
      borderRadius: {
        "siam-sm": "var(--radius-sm)",
        "siam-md": "var(--radius-md)",
        "siam-lg": "var(--radius-lg)",
        "siam-xl": "var(--radius-xl)",
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        card: "var(--shadow-card)",
      },
      backgroundImage: {
        "hero-gradient": "var(--gradient-hero)",
        "gold-gradient": "var(--gradient-gold)",
      },
      transitionDuration: {
        premium: "200ms",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in-scale": {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "slide-in-right": {
          "0%": { opacity: "0", transform: "translateX(20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "skeleton-pulse": {
          "50%": { opacity: "0.5" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.6s ease-out forwards",
        "fade-in-up": "fade-in-up 0.6s ease-out forwards",
        "fade-in-scale": "fade-in-scale 0.5s ease-out forwards",
        "slide-in-right": "slide-in-right 0.6s ease-out forwards",
        "skeleton-pulse": "skeleton-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};

export default config;
