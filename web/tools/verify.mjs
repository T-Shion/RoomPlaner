import { fileURLToPath } from 'node:url'
import { createPocServer } from './serve.mjs'

const root=fileURLToPath(new URL('../dist-check/',import.meta.url))
createPocServer(root).listen(4175,'127.0.0.1',()=>console.log('http://127.0.0.1:4175/  (Ctrl+C to stop)'))
