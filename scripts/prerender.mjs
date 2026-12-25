// Writes the rendered page into dist/index.html so it reads without JavaScript.
import { readFileSync, writeFileSync } from 'node:fs'
import { render } from '../.ssr/entry-server.js'

const file = new URL('../dist/index.html', import.meta.url)
const html = readFileSync(file, 'utf8')
if (!html.includes('<!--app-->')) throw new Error('dist/index.html has no <!--app--> marker')
writeFileSync(file, html.replace('<!--app-->', () => render()))
console.log('Pre-rendered dist/index.html')
