/**
 * AI Office Visual QA Script
 * Uses Playwright to perform comprehensive visual validation of the AI Office page.
 *
 * Tests:
 * 1. Avatar style screenshots (cartoon, q, realistic)
 * 2. Animation state screenshots (idle, talking, working, resting)
 * 3. Camera preset screenshots
 * 4. Post-processing effects verification
 * 5. Console error checking
 * 6. FPS measurement
 * 7. Responsive layout checks
 */

import fs from 'fs'
import path from 'path'
import { chromium } from 'playwright'

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '..', 'screenshots')
const BASE_URL = process.env.RENDERER_URL || 'http://localhost:5173'
const TIMEOUT = 60000

// Ensure screenshot directory exists
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
}

// Results collector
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

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function takeScreenshot(page, name) {
  const filePath = path.join(SCREENSHOT_DIR, `${name}.png`)
  await page.screenshot({ path: filePath, fullPage: false })
  results.screenshots.push({ name, path: filePath })
  console.log(`  ✓ Screenshot: ${name}`)
  return filePath
}

;(async () => {
  console.log('=== AI Office Visual QA ===\n')
  console.log(`Target: ${BASE_URL}\n`)

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-webgl2-compute-context',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=swiftshader',
      '--enable-features=WebGL2ComputeContext'
    ]
  })

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    ignoreHTTPSErrors: true
  })

  const page = await context.newPage()

  // Collect console messages
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      results.consoleErrors.push({ text: msg.text(), location: msg.location() })
    } else if (msg.type() === 'warning') {
      results.consoleWarnings.push({ text: msg.text() })
    }
  })

  page.on('pageerror', (error) => {
    results.consoleErrors.push({ text: error.message, isPageError: true })
  })

  // ── Step 1: Navigate to AI Office page ────────────────────────
  console.log('Step 1: Navigate to AI Office page')
  try {
    await page.goto(`${BASE_URL}/app/ai-office`, {
      waitUntil: 'domcontentloaded',
      timeout: TIMEOUT
    })
    console.log('  ✓ Page loaded')

    // Wait for WebGL canvas to initialize
    await sleep(5000)

    // Check if canvas exists
    const canvasExists = await page.evaluate(() => {
      const canvas = document.querySelector('canvas')
      return canvas ? true : false
    })

    if (canvasExists) {
      console.log('  ✓ WebGL canvas found')
      results.passed.push('WebGL canvas initialized')
    } else {
      results.issues.push({ severity: 'critical', message: 'No WebGL canvas found on page' })
      console.log('  ✗ No WebGL canvas found')
    }
  } catch (err) {
    results.issues.push({ severity: 'critical', message: `Failed to load page: ${err.message}` })
    console.log(`  ✗ Failed to load: ${err.message}`)

    // Save error state screenshot
    await takeScreenshot(page, 'error-page-load')
    await browser.close()

    // Output results
    fs.writeFileSync(path.join(SCREENSHOT_DIR, 'qa-results.json'), JSON.stringify(results, null, 2))
    process.exit(1)
  }

  // ── Step 2: Avatar Style Screenshots ──────────────────────────
  console.log('\nStep 2: Avatar style screenshots')

  const styles = ['cartoon', 'q', 'realistic']
  for (const style of styles) {
    try {
      // Find the style selector and click the right option
      const styleClicked = await page.evaluate((targetStyle) => {
        // Find the Segmented control for avatar styles
        const segments = document.querySelectorAll('.ant-segmented-item')
        for (const seg of segments) {
          const label = seg.querySelector('.ant-segmented-item-label')
          if (label) {
            const text = label.textContent || ''
            const labels = { cartoon: '卡通', q: 'Q版', realistic: '写实' }
            if (text.includes(labels[targetStyle])) {
              seg.click()
              return true
            }
          }
        }
        return false
      }, style)

      if (styleClicked) {
        await sleep(3000) // Wait for style change to render
        await takeScreenshot(page, `style-${style}`)
        results.passed.push(`Avatar style "${style}" rendered`)
      } else {
        // Try alternative: find by data attributes or button clicks
        console.log(`  ⚠ Could not find style selector for "${style}", trying fallback`)

        // Try clicking the Segmented component directly
        const clicked = await page.evaluate((targetStyle) => {
          const allSegmented = document.querySelectorAll('.ant-segmented')
          for (const seg of allSegmented) {
            const items = seg.querySelectorAll('.ant-segmented-item')
            for (const item of items) {
              const label = item.textContent || ''
              const labels = { cartoon: '卡通', q: 'Q版', realistic: '写实' }
              if (label.includes(labels[targetStyle])) {
                item.click()
                return true
              }
            }
          }
          return false
        }, style)

        if (clicked) {
          await sleep(3000)
          await takeScreenshot(page, `style-${style}`)
          results.passed.push(`Avatar style "${style}" rendered (fallback click)`)
        } else {
          results.issues.push({ severity: 'medium', message: `Could not switch to style "${style}"` })
          console.log(`  ✗ Could not switch to style "${style}"`)
        }
      }
    } catch (err) {
      results.issues.push({ severity: 'medium', message: `Error switching style "${style}": ${err.message}` })
    }
  }

  // Reset to cartoon style
  await page.evaluate(() => {
    const allSegmented = document.querySelectorAll('.ant-segmented')
    for (const seg of allSegmented) {
      const items = seg.querySelectorAll('.ant-segmented-item')
      for (const item of items) {
        if ((item.textContent || '').includes('卡通')) {
          item.click()
          return
        }
      }
    }
  })
  await sleep(2000)

  // ── Step 3: Animation State Screenshots ───────────────────────
  console.log('\nStep 3: Animation state screenshots')

  // Animation state buttons: idle (SmileOutlined), talking (AudioOutlined),
  // working (DesktopOutlined), resting (CoffeeOutlined)
  // We need to find the buttons by their tooltip or order
  const animationStates = [
    { state: 'idle', tooltip: '待机' },
    { state: 'talking', tooltip: '对话' },
    { state: 'working', tooltip: '工作' },
    { state: 'resting', tooltip: '休息' }
  ]

  for (const { state, tooltip } of animationStates) {
    try {
      // First, click idle to reset, then click the target state
      if (state === 'idle') {
        // Click idle button (first button)
        const clicked = await page.evaluate(() => {
          const buttons = document.querySelectorAll('.ant-btn')
          // Look for the animation control buttons (they have icons)
          // They're in the bottom-left area
          for (const btn of buttons) {
            const tooltip = btn.closest('[data-tooltip]') || btn.parentElement
            if (tooltip && tooltip.title === '待机') {
              btn.click()
              return true
            }
          }
          // Fallback: click first icon-only button group
          const iconButtons = document.querySelectorAll('button.ant-btn-icon-only')
          if (iconButtons.length >= 1) {
            iconButtons[0].click()
            return true
          }
          return false
        })

        await sleep(3000)
        await takeScreenshot(page, `state-${state}`)
        results.passed.push(`Animation state "${state}" captured`)
      } else {
        // Click the target state button
        const clicked = await page.evaluate((targetTooltip) => {
          // Find buttons by parent tooltip
          const tooltips = document.querySelectorAll('.ant-tooltip')
          // Better approach: find the button by its aria-label or nearby tooltip trigger
          const allButtons = document.querySelectorAll('button')
          for (const btn of allButtons) {
            const parentTooltip = btn.closest('.ant-tooltip-trigger')
            // Check tooltip text from sibling
          }

          // Most reliable: use the button order. Animation buttons are the first group
          // of icon-only buttons in the bottom-left overlay.
          const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
          if (!container) return false

          const leftCol = container.querySelector('.flex.flex-col.gap-2')
          if (!leftCol) return false

          const btnGroup = leftCol.querySelector('.flex.gap-2')
          if (!btnGroup) return false

          const buttons = btnGroup.querySelectorAll('button')
          const stateMap = { talking: 1, working: 2, resting: 3 }
          const idx = stateMap[targetTooltip]
          if (idx !== undefined && buttons[idx]) {
            buttons[idx].click()
            return true
          }
          return false
        }, state)

        if (clicked) {
          await sleep(3000)
          await takeScreenshot(page, `state-${state}`)
          results.passed.push(`Animation state "${state}" captured`)
        } else {
          results.issues.push({ severity: 'medium', message: `Could not trigger animation state "${state}"` })
          console.log(`  ✗ Could not trigger state "${state}"`)
        }
      }
    } catch (err) {
      results.issues.push({ severity: 'medium', message: `Error capturing state "${state}": ${err.message}` })
    }
  }

  // Reset to idle
  await page.evaluate(() => {
    const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
    if (!container) return
    const leftCol = container.querySelector('.flex.flex-col.gap-2')
    if (!leftCol) return
    const btnGroup = leftCol.querySelector('.flex.gap-2')
    if (!btnGroup) return
    const buttons = btnGroup.querySelectorAll('button')
    if (buttons[0]) buttons[0].click()
  })
  await sleep(2000)

  // ── Step 4: Camera Preset Screenshots ─────────────────────────
  console.log('\nStep 4: Camera preset screenshots')

  const cameraPresets = ['overview', 'front-close', 'side-profile', 'over-shoulder', 'low-angle']
  const cameraLabels = {
    overview: '全景',
    'front-close': '正面',
    'side-profile': '侧面',
    'over-shoulder': '过肩',
    'low-angle': '仰角'
  }

  for (const preset of cameraPresets) {
    try {
      const clicked = await page.evaluate((targetLabel) => {
        // Camera preset is in the Segmented control below the animation buttons
        const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
        if (!container) return false

        const leftCol = container.querySelector('.flex.flex-col.gap-2')
        if (!leftCol) return false

        // Find the Segmented control for camera
        const segmenteds = leftCol.querySelectorAll('.ant-segmented')
        if (segmenteds.length === 0) return false

        // The camera segmented is the second one
        const cameraSeg = segmenteds[0]
        const items = cameraSeg.querySelectorAll('.ant-segmented-item')
        for (const item of items) {
          const label = item.textContent || ''
          if (label.includes(targetLabel)) {
            item.click()
            return true
          }
        }
        return false
      }, cameraLabels[preset])

      if (clicked) {
        await sleep(3000) // Wait for camera transition
        await takeScreenshot(page, `camera-${preset}`)
        results.passed.push(`Camera preset "${preset}" captured`)
      } else {
        results.issues.push({ severity: 'low', message: `Could not select camera preset "${preset}"` })
        console.log(`  ✗ Could not select camera preset "${preset}"`)
      }
    } catch (err) {
      results.issues.push({ severity: 'low', message: `Error with camera preset "${preset}": ${err.message}` })
    }
  }

  // ── Step 5: Post-Processing Effects ───────────────────────────
  console.log('\nStep 5: Post-processing effects')

  // Screenshot with post-processing ON
  await takeScreenshot(page, 'postprocessing-on')

  // Toggle post-processing OFF
  const toggleClicked = await page.evaluate(() => {
    const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
    if (!container) return false

    const rightCol = container.querySelector('.flex.flex-col.items-end.gap-2')
    if (!rightCol) return false

    // Find the EyeOutlined button (effects toggle)
    const btnGroups = rightCol.querySelectorAll('.flex.items-center.gap-2')
    if (btnGroups.length < 2) return false

    const utilityBtns = btnGroups[1].querySelectorAll('button')
    // Second button is the effects toggle
    if (utilityBtns[1]) {
      utilityBtns[1].click()
      return true
    }
    return false
  })

  if (toggleClicked) {
    await sleep(3000)
    await takeScreenshot(page, 'postprocessing-off')
    results.passed.push('Post-processing toggle works')

    // Re-enable post-processing
    await page.evaluate(() => {
      const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
      if (!container) return
      const rightCol = container.querySelector('.flex.flex-col.items-end.gap-2')
      if (!rightCol) return
      const btnGroups = rightCol.querySelectorAll('.flex.items-center.gap-2')
      if (btnGroups.length < 2) return
      const utilityBtns = btnGroups[1].querySelectorAll('button')
      if (utilityBtns[1]) utilityBtns[1].click()
    })
    await sleep(2000)
  } else {
    results.issues.push({ severity: 'low', message: 'Could not toggle post-processing effects' })
  }

  // ── Step 6: Console Error Check ───────────────────────────────
  console.log('\nStep 6: Console error check')

  // Check for WebGL-specific errors
  const webglErrors = results.consoleErrors.filter(
    (e) =>
      e.text.toLowerCase().includes('webgl') ||
      e.text.toLowerCase().includes('gl_') ||
      e.text.toLowerCase().includes('shader') ||
      e.text.toLowerCase().includes('three') ||
      e.text.toLowerCase().includes('opengl')
  )

  if (webglErrors.length > 0) {
    results.webglErrors = webglErrors
    results.issues.push({
      severity: 'high',
      message: `Found ${webglErrors.length} WebGL-related errors`,
      details: webglErrors.map((e) => e.text).slice(0, 5)
    })
    console.log(`  ✗ Found ${webglErrors.length} WebGL errors`)
  } else {
    results.passed.push('No WebGL-related console errors')
    console.log('  ✓ No WebGL errors')
  }

  // General console errors (filter out known benign ones)
  const realErrors = results.consoleErrors.filter(
    (e) =>
      !e.text.includes('DevTools') &&
      !e.text.includes('Download the React DevTools') &&
      !e.text.includes('Electron Security') &&
      !e.text.includes('autofill') &&
      !e.text.includes('net::') &&
      !e.text.includes('favicon')
  )

  if (realErrors.length > 0) {
    results.issues.push({
      severity: 'medium',
      message: `${realErrors.length} console errors found`,
      details: realErrors.map((e) => e.text?.substring(0, 200)).slice(0, 10)
    })
    console.log(`  ⚠ ${realErrors.length} console errors found`)
    realErrors.slice(0, 5).forEach((e) => console.log(`    - ${e.text?.substring(0, 150)}`))
  } else {
    results.passed.push('No console errors')
    console.log('  ✓ No console errors')
  }

  // ── Step 7: FPS Measurement ───────────────────────────────────
  console.log('\nStep 7: FPS measurement')

  try {
    // Use requestAnimationFrame to measure FPS
    const fps = await page.evaluate(async () => {
      return new Promise((resolve) => {
        let frameCount = 0
        const startTime = performance.now()
        const duration = 3000 // measure for 3 seconds

        function tick() {
          frameCount++
          const elapsed = performance.now() - startTime
          if (elapsed >= duration) {
            const fps = Math.round((frameCount / elapsed) * 1000)
            resolve(fps)
          } else {
            requestAnimationFrame(tick)
          }
        }
        requestAnimationFrame(tick)
      })
    })

    results.fpsMeasurements.push({ fps, viewport: '1440x900' })
    console.log(`  FPS: ${fps} (at 1440x900)`)

    if (fps >= 30) {
      results.passed.push(`FPS acceptable: ${fps} (>= 30)`)
      console.log(`  ✓ FPS acceptable (>= 30)`)
    } else {
      results.issues.push({
        severity: 'high',
        message: `Low FPS: ${fps} (expected >= 30)`
      })
      console.log(`  ✗ FPS below threshold (${fps} < 30)`)
    }
  } catch (err) {
    results.issues.push({ severity: 'medium', message: `FPS measurement failed: ${err.message}` })
  }

  // ── Step 8: Memory Leak Check ─────────────────────────────────
  console.log('\nStep 8: Memory check')

  try {
    const memoryBefore = await page.evaluate(() => {
      if (performance.memory) {
        return {
          usedJSHeapSize: performance.memory.usedJSHeapSize,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
        }
      }
      return null
    })

    // Trigger some state changes to exercise the code
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => {
        const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
        if (!container) return
        const leftCol = container.querySelector('.flex.flex-col.gap-2')
        if (!leftCol) return
        const btnGroup = leftCol.querySelector('.flex.gap-2')
        if (!btnGroup) return
        const buttons = btnGroup.querySelectorAll('button')
        // Toggle between talking and idle
        if (buttons[1]) buttons[1].click()
      })
      await sleep(500)
      await page.evaluate(() => {
        const container = document.querySelector('.absolute.right-4.bottom-4.left-4')
        if (!container) return
        const leftCol = container.querySelector('.flex.flex-col.gap-2')
        if (!leftCol) return
        const btnGroup = leftCol.querySelector('.flex.gap-2')
        if (!btnGroup) return
        const buttons = btnGroup.querySelectorAll('button')
        if (buttons[0]) buttons[0].click()
      })
      await sleep(500)
    }

    const memoryAfter = await page.evaluate(() => {
      if (performance.memory) {
        return {
          usedJSHeapSize: performance.memory.usedJSHeapSize,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
        }
      }
      return null
    })

    if (memoryBefore && memoryAfter) {
      const delta = memoryAfter.usedJSHeapSize - memoryBefore.usedJSHeapSize
      const deltaMB = (delta / 1024 / 1024).toFixed(2)
      console.log(`  Memory delta: ${deltaMB} MB`)

      if (delta > 50 * 1024 * 1024) {
        // > 50MB growth is concerning
        results.issues.push({
          severity: 'high',
          message: `Potential memory leak: ${deltaMB} MB growth after 5 state toggle cycles`
        })
      } else {
        results.passed.push(`Memory stable: ${deltaMB} MB growth after 5 cycles`)
      }
    } else {
      console.log('  ⚠ performance.memory not available (non-Chromium)')
      results.passed.push('Memory check skipped (API not available)')
    }
  } catch (err) {
    results.issues.push({ severity: 'low', message: `Memory check failed: ${err.message}` })
  }

  // ── Step 9: Responsive Validation ─────────────────────────────
  console.log('\nStep 9: Responsive validation')

  const viewports = [
    { width: 1920, height: 1080, label: 'desktop-large' },
    { width: 1440, height: 900, label: 'desktop-medium' },
    { width: 1280, height: 720, label: 'desktop-small' },
    { width: 1024, height: 768, label: 'tablet-landscape' },
    { width: 768, height: 1024, label: 'tablet-portrait' }
  ]

  for (const vp of viewports) {
    try {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await sleep(2000)

      // Check if canvas is still visible
      const canvasVisible = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')
        if (!canvas) return false
        const rect = canvas.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0
      })

      if (canvasVisible) {
        await takeScreenshot(page, `responsive-${vp.label}`)
        results.responsiveChecks.push({
          viewport: vp.label,
          size: `${vp.width}x${vp.height}`,
          status: 'ok'
        })
      } else {
        results.responsiveChecks.push({
          viewport: vp.label,
          size: `${vp.width}x${vp.height}`,
          status: 'canvas-hidden'
        })
        results.issues.push({
          severity: 'high',
          message: `Canvas not visible at ${vp.width}x${vp.height}`
        })
      }
    } catch (err) {
      results.responsiveChecks.push({
        viewport: vp.label,
        size: `${vp.width}x${vp.height}`,
        status: 'error',
        error: err.message
      })
    }
  }

  // Reset viewport
  await page.setViewportSize({ width: 1440, height: 900 })

  // ── Step 10: WebGL Capabilities Check ─────────────────────────
  console.log('\nStep 10: WebGL capabilities check')

  try {
    const glInfo = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
      if (!gl) return { supported: false }

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        supported: true,
        version: gl.getParameter(gl.VERSION),
        renderer: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'unknown',
        vendor: debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'unknown',
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        extensions: gl.getSupportedExtensions()?.length || 0
      }
    })

    console.log(`  WebGL: ${glInfo.version || 'N/A'}`)
    console.log(`  Renderer: ${glInfo.renderer || 'N/A'}`)
    console.log(`  Extensions: ${glInfo.extensions}`)
    results.webglInfo = glInfo
  } catch (err) {
    results.issues.push({ severity: 'medium', message: `WebGL info check failed: ${err.message}` })
  }

  // ── Cleanup ───────────────────────────────────────────────────
  await browser.close()

  // Save results
  const resultsPath = path.join(SCREENSHOT_DIR, 'qa-results.json')
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2))

  console.log('\n=== QA Complete ===')
  console.log(`Screenshots: ${results.screenshots.length}`)
  console.log(`Passed: ${results.passed.length}`)
  console.log(`Issues: ${results.issues.length}`)
  console.log(`Results saved to: ${resultsPath}`)

  // Print summary
  if (results.issues.length > 0) {
    console.log('\nIssues found:')
    for (const issue of results.issues) {
      console.log(`  [${issue.severity.toUpperCase()}] ${issue.message}`)
    }
  }

  process.exit(0)
})()
