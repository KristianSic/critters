import { defineConfig } from 'vite'

// Builds the package (not the demo page): one ES module with animals.txt inlined.
export default defineConfig({
  build: {
    outDir: 'lib',
    lib: { entry: 'src/critter.ts', formats: ['es'], fileName: 'critter' },
  },
})
