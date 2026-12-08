import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "node:path"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/unit/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    css: false,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "lcov"],
      // Plano técnico 7.2: lib/, features/ e componentes de domínio ≥ 70% de linhas.
      include: [
        "src/lib/**/*.{ts,tsx}",
        "src/features/**/*.{ts,tsx}",
        "src/components/domain/**/*.{ts,tsx}",
      ],
      exclude: ["src/lib/api/schema.d.ts", "src/lib/utils.ts", "**/*.d.ts"],
      thresholds: { lines: 70 },
    },
  },
})
