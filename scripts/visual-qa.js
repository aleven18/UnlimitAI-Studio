const { chromium } = require('playwright-core')
const fs = require('fs')
const path = require('path')

const SCREENSHOT_DIR = path.resolve(__dirname, '..', 'screenshots')
const BASE_URL = 'http://localhost:5173'
const QA_URL = `${BASE_URL}/windows/main/qa.html`
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
}

const results = {
  screenshots: [],
  consoleErrors: [],
  consoleWarnings: [],
  webglErrors: [],
  fpsMeasurements: [],
  responsiveChecks: [],
  issues: [],
  passed: []
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function ss(page, name) {
  const p = path.join(SCREENSHOT_DIR, `${name}.png`)
  await page.screenshot({ path: p, fullPage: false })
  results.screenshots.push({ name, path: p })
  console.log(`  [OK] Screenshot: ${name}`)
}

;(async () => {
  console.log('=== AI Office Visual QA ===\n')
  console.log('Target:', QA_URL)
  console.log('Browser:', CHROME_PATH, '\n')

  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_PATH,
    args: ['--enable-webgl', '--use-gl=angle', '--disable-gpu-sandbox', '--no-sandbox']
  })

  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true
  })

  const page = await ctx.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') results.consoleErrors.push({ text: msg.text() })
    else if (msg.type() === 'warning') results.consoleWarnings.push({ text: msg.text() })
  })
  page.on('pageerror', (e) => results.consoleErrors.push({ text: e.message, isPageError: true }))

  // ── Step 1: Load page ───────────────────────────────────────
  console.log('Step 1: Load AI Office QA page')
  try {
    await page.goto(QA_URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await sleep(8000)
    const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas'))
    if (hasCanvas) {
      console.log('  [OK] WebGL canvas found')
      results.passed.push('WebGL canvas initialized')
    } else {
      results.issues.push({ severity: 'critical', message: 'No WebGL canvas found on page' })
      console.log('  [FAIL] No WebGL canvas found')
    }
    await ss(page, 'initial-load')
  } catch (err) {
    results.issues.push({ severity: 'critical', message: 'Page load failed: ' + err.message })
    console.log('  [FAIL]', err.message)
    await ss(page, 'error-load')
    await browser.close()
    fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-results.json'), JSON.stringify(results, null, 2))
    process.exit(1)
  }

  // ── Step 2: Avatar styles ───────────────────────────────────
  console.log('\nStep 2: Avatar style screenshots')
  for (const style of ['cartoon', 'q', 'realistic']) {
    try {
      await page.evaluate((s) => {
        const items = document.querySelectorAll('[style*="padding: 4px 10px"]')
        for (const el of items) {
          if (el.textContent?.trim() === s) {
            el.click()
            return true
          }
        }
        return false
      }, style)
      await sleep(3000)
      await ss(page, `style-${style}`)
      results.passed.push(`Avatar style "${style}" captured`)
    } catch (err) {
      results.issues.push({ severity: 'medium', message: `Style "${style}" error: ${err.message}` })
    }
  }
  // Reset to cartoon
  await page.evaluate(() => {
    const items = document.querySelectorAll('[style*="padding: 4px 10px"]')
    for (const el of items) {
      if (el.textContent?.trim() === 'cartoon') {
        el.click()
        return
      }
    }
  })
  await sleep(2000)

  // ── Step 3: Animation states ────────────────────────────────
  console.log('\nStep 3: Animation state screenshots')
  for (const state of ['idle', 'talking', 'working', 'resting']) {
    try {
      await page.evaluate((s) => {
        const btns = document.querySelectorAll('button')
        for (const b of btns) {
          if (b.textContent?.trim() === s) {
            b.click()
            return true
          }
        }
        return false
      }, state)
      await sleep(3000)
      await ss(page, `state-${state}`)
      results.passed.push(`Animation state "${state}" captured`)
    } catch (err) {
      results.issues.push({ severity: 'medium', message: `State "${state}" error: ${err.message}` })
    }
  }
  // Reset to idle
  await page.evaluate(() => {
    const btns = document.querySelectorAll('button')
    for (const b of btns) {
      if (b.textContent?.trim() === 'idle') {
        b.click()
        return
      }
    }
  })
  await sleep(2000)

  // ── Step 4: Camera presets ──────────────────────────────────
  console.log('\nStep 4: Camera preset screenshots')
  for (const preset of ['overview', 'front-close', 'side-profile', 'over-shoulder', 'low-angle']) {
    try {
      await page.evaluate((p) => {
        const items = document.querySelectorAll('[style*="padding: 4px 10px"]')
        for (const el of items) {
          if (el.textContent?.trim() === p) {
            el.click()
            return true
          }
        }
        return false
      }, preset)
      await sleep(3000)
      await ss(page, `camera-${preset}`)
      results.passed.push(`Camera preset "${preset}" captured`)
    } catch (err) {
      results.issues.push({ severity: 'low', message: `Camera "${preset}" error: ${err.message}` })
    }
  }

  // ── Step 5: Post-processing toggle ──────────────────────────
  console.log('\nStep 5: Post-processing effects')
  await ss(page, 'postprocessing-on')
  await page.evaluate(() => {
    const btns = document.querySelectorAll('button')
    for (const b of btns) {
      if (b.textContent?.trim() === 'FX') {
        b.click()
        return
      }
    }
  })
  await sleep(3000)
  await ss(page, 'postprocessing-off')
  results.passed.push('Post-processing toggle captured')
  // Re-enable
  await page.evaluate(() => {
    const btns = document.querySelectorAll('button')
    for (const b of btns) {
      if (b.textContent?.trim() === 'FX') {
        b.click()
        return
      }
    }
  })
  await sleep(2000)

  // ── Step 6: Console errors ──────────────────────────────────
  console.log('\nStep 6: Console error check')
  const webglErrs = results.consoleErrors.filter((e) => /webgl|gl_|shader|three/i.test(e.text || ''))
  if (webglErrs.length > 0) {
    results.webglErrors = webglErrs
    results.issues.push({
      severity: 'high',
      message: `${webglErrs.length} WebGL errors`,
      details: webglErrs.map((e) => (e.text || '').substring(0, 200)).slice(0, 5)
    })
    console.log(`  [FAIL] ${webglErrs.length} WebGL errors`)
  } else {
    results.passed.push('No WebGL console errors')
    console.log('  [OK] No WebGL errors')
  }

  const realErrs = results.consoleErrors.filter((e) => !/DevTools|favicon|net::|Download the React/i.test(e.text || ''))
  if (realErrs.length > 0) {
    results.issues.push({
      severity: 'medium',
      message: `${realErrs.length} console errors`,
      details: realErrs.map((e) => (e.text || '').substring(0, 200)).slice(0, 10)
    })
    console.log(`  [WARN] ${realErrs.length} console errors:`)
    realErrs.slice(0, 5).forEach((e) => console.log(`    - ${(e.text || '').substring(0, 150)}`))
  } else {
    results.passed.push('No console errors')
    console.log('  [OK] No console errors')
  }

  // ── Step 7: FPS ─────────────────────────────────────────────
  console.log('\nStep 7: FPS measurement')
  try {
    const fps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let c = 0
          const s = performance.now()
          ;(function tick() {
            c++
            if (performance.now() - s >= 3000) resolve(Math.round((c / (performance.now() - s)) * 1000))
            else requestAnimationFrame(tick)
          })()
        })
    )
    results.fpsMeasurements.push({ fps, viewport: '1440x900' })
    console.log(`  FPS: ${fps}`)
    if (fps >= 30) {
      results.passed.push(`FPS OK: ${fps}`)
      console.log('  [OK] FPS >= 30')
    } else {
      results.issues.push({ severity: 'high', message: `Low FPS: ${fps}` })
      console.log(`  [FAIL] FPS ${fps} < 30`)
    }
  } catch (err) {
    results.issues.push({ severity: 'medium', message: `FPS failed: ${err.message}` })
  }

  // ── Step 8: Memory ──────────────────────────────────────────
  console.log('\nStep 8: Memory check')
  try {
    const m1 = await page.evaluate(() => performance.memory?.usedJSHeapSize || null)
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => {
        const btns = document.querySelectorAll('button')
        for (const b of btns) {
          if (b.textContent?.trim() === 'talking') {
            b.click()
            return
          }
        }
      })
      await sleep(500)
      await page.evaluate(() => {
        const btns = document.querySelectorAll('button')
        for (const b of btns) {
          if (b.textContent?.trim() === 'idle') {
            b.click()
            return
          }
        }
      })
      await sleep(500)
    }
    const m2 = await page.evaluate(() => performance.memory?.usedJSHeapSize || null)
    if (m1 && m2) {
      const delta = ((m2 - m1) / 1024 / 1024).toFixed(2)
      console.log(`  Memory delta: ${delta} MB`)
      if (m2 - m1 > 50 * 1024 * 1024) {
        results.issues.push({ severity: 'high', message: `Memory leak: +${delta} MB after 5 cycles` })
      } else {
        results.passed.push(`Memory stable: +${delta} MB`)
      }
    } else {
      results.passed.push('Memory check skipped')
    }
  } catch (err) {
    results.issues.push({ severity: 'low', message: `Memory check failed: ${err.message}` })
  }

  // ── Step 9: Responsive ──────────────────────────────────────
  console.log('\nStep 9: Responsive validation')
  for (const vp of [
    { w: 1920, h: 1080, l: 'desktop-large' },
    { w: 1440, h: 900, l: 'desktop-medium' },
    { w: 1280, h: 720, l: 'desktop-small' },
    { w: 1024, h: 768, l: 'tablet-landscape' },
    { w: 768, h: 1024, l: 'tablet-portrait' }
  ]) {
    try {
      await page.setViewportSize({ width: vp.w, height: vp.h })
      await sleep(2000)
      const ok = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        if (!c) return false
        const r = c.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })
      if (ok) {
        await ss(page, `responsive-${vp.l}`)
        results.responsiveChecks.push({ viewport: vp.l, size: `${vp.w}x${vp.h}`, status: 'ok' })
      } else {
        results.issues.push({ severity: 'high', message: `Canvas hidden at ${vp.w}x${vp.h}` })
        results.responsiveChecks.push({ viewport: vp.l, size: `${vp.w}x${vp.h}`, status: 'hidden' })
      }
    } catch (err) {
      results.responsiveChecks.push({ viewport: vp.l, size: `${vp.w}x${vp.h}`, status: 'error' })
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })

  // ── Step 10: WebGL info ─────────────────────────────────────
  console.log('\nStep 10: WebGL capabilities')
  try {
    const gl = await page.evaluate(() => {
      const c = document.createElement('canvas')
      const g = c.getContext('webgl2') || c.getContext('webgl')
      if (!g) return { supported: false }
      const d = g.getExtension('WEBGL_debug_renderer_info')
      return {
        supported: true,
        version: g.getParameter(g.VERSION),
        renderer: d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown',
        vendor: d ? g.getParameter(d.UNMASKED_VENDOR_WEBGL) : 'unknown',
        maxTex: g.getParameter(g.MAX_TEXTURE_SIZE),
        exts: g.getSupportedExtensions().length
      }
    })
    console.log(`  WebGL: ${gl.version}`)
    console.log(`  Renderer: ${gl.renderer}`)
    console.log(`  Max texture: ${gl.maxTex}`)
    console.log(`  Extensions: ${gl.exts}`)
    results.webglInfo = gl
  } catch (err) {
    results.issues.push({ severity: 'medium', message: `WebGL info failed: ${err.message}` })
  }

  await browser.close()

  const rp = path.join(SCREENSHOT_DIR, 'qa-results.json')
  fs.writeFileSync(rp, JSON.stringify(results, null, 2))

  console.log('\n=== QA Complete ===')
  console.log(`Screenshots: ${results.screenshots.length}`)
  console.log(`Passed: ${results.passed.length}`)
  console.log(`Issues: ${results.issues.length}`)
  console.log(`Results: ${rp}`)

  if (results.issues.length > 0) {
    console.log('\nIssues:')
    results.issues.forEach((i) => console.log(`  [${i.severity.toUpperCase()}] ${i.message}`))
  }

  if (results.passed.length > 0) {
    console.log('\nPassed:')
    results.passed.forEach((p) => console.log(`  [OK] ${p}`))
  }
})().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
