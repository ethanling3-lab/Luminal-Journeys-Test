import puppeteer from 'puppeteer'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const url = process.argv[2] || 'http://localhost:3000'
const label = process.argv[3] || ''

const screenshotsDir = path.join(__dirname, 'temporary screenshots')
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true })
}

// Auto-increment screenshot number
const existing = fs.readdirSync(screenshotsDir).filter(f => f.endsWith('.png'))
const numbers = existing.map(f => {
  const match = f.match(/^screenshot-(\d+)/)
  return match ? parseInt(match[1]) : 0
})
const nextN = numbers.length > 0 ? Math.max(...numbers) + 1 : 1

const filename = label
  ? `screenshot-${nextN}-${label}.png`
  : `screenshot-${nextN}.png`
const outputPath = path.join(screenshotsDir, filename)

;(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  })
  const page = await browser.newPage()

  // Desktop viewport
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })

  console.log(`Navigating to ${url}...`)
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })

  // Scroll through the page to trigger IntersectionObserver reveals
  const pageHeight = await page.evaluate(() => document.body.scrollHeight)
  const step = 600
  for (let y = 0; y <= pageHeight; y += step) {
    await page.evaluate(yPos => window.scrollTo(0, yPos), y)
    await new Promise(r => setTimeout(r, 120))
  }
  // Scroll back to top
  await page.evaluate(() => window.scrollTo(0, 0))

  // Wait for images and animations to settle (Pollinations.ai can be slow)
  await new Promise(r => setTimeout(r, 4000))

  await page.screenshot({ path: outputPath, fullPage: true })
  await browser.close()

  console.log(`Screenshot saved: temporary screenshots/${filename}`)
})()
