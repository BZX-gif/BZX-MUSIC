import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b0d0c",
        panel: "#111412",
        lime: "#c9f36b",
      },
    },
  },
  plugins: [],
};

export default config;
