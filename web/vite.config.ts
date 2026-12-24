import { defineConfig } from 'vite'
import { publication } from './tools/site.mjs'

export default defineConfig({
  plugins: [publication()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js$/ }]
        }
      }
    }
  }
})
