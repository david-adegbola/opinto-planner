import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--color-bg-canvas)",
        surface: "var(--color-bg-surface)",
        subtle: "var(--color-bg-subtle)",
        sidebar: "var(--color-bg-sidebar)",
        "border-default": "var(--color-border-default)",
        "text-primary": "var(--color-text-primary)",
        "text-secondary": "var(--color-text-secondary)",
        "text-on-dark": "var(--color-text-on-dark)",
        "major-bg": "var(--color-major-bg)",
        "major-accent": "var(--color-major-accent)",
        "minor-bg": "var(--color-minor-bg)",
        "minor-accent": "var(--color-minor-accent)",
        "critical-bg": "var(--color-conflict-critical-bg)",
        critical: "var(--color-conflict-critical)",
        "warning-bg": "var(--color-conflict-warning-bg)",
        warning: "var(--color-conflict-warning)",
        "resolved-bg": "var(--color-status-resolved-bg)",
        resolved: "var(--color-status-resolved)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        "bento-xl": "24px",
        bento: "20px",
        block: "14px",
        btn: "12px",
        tag: "8px",
      },
      boxShadow: {
        bento: "var(--shadow-bento)",
        "floating-nav": "var(--shadow-floating-nav)",
      },
    },
  },
  plugins: [],
};

export default config;
