/* global process, console, document, getComputedStyle */
// Run after npm run build and npx playwright install chromium.
// Optional CHROMIUM_PATH lets you supply a Chromium executable.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const root = path.resolve('dist')
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}
const server = http.createServer(async (req, res) => {
  try {
    const file = path.resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url.split('?')[0]))
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403).end()
      return
    }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream')
    res.end(await readFile(file))
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-sandbox',
  ],
})
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    }),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const nav = page.getByRole('navigation', { name: 'Dashboard navigation' })
  await page.goto(url)
  await page.locator('canvas, .fallback').first().waitFor()
  await page.waitForTimeout(1000)
  assert.equal(await page.title(), 'New Tab')
  assert.equal(await page.locator('link[rel~=icon]').count(), 0)
  if (process.env.SCREENSHOT_PATH)
    await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true })
  assert.ok(await page.getByText('Demo mode', { exact: true }).isVisible())
  assert.equal(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
    ),
    '#22272e',
  )
  const sidebarScroll = await page.locator('.workspace-sidebar').evaluate((el) => {
    const old = el.scrollTop
    el.scrollTop = 120
    const scrolled = el.scrollTop > 0
    el.scrollTop = old
    return {
      hidden: getComputedStyle(el).scrollbarWidth === 'none',
      overflow: el.scrollHeight > el.clientHeight,
      scrolled,
    }
  })
  assert.deepEqual(sidebarScroll, { hidden: true, overflow: true, scrolled: true })
  await page.getByRole('button', { name: 'Light interface' }).click()
  assert.equal(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
    ),
    '#fff',
  )
  await page.getByRole('button', { name: 'Dark interface' }).click()

  await page.getByRole('button', { name: 'Themes', exact: true }).click()
  await page.getByRole('button', { name: /Cyberpunk Electric/ }).click()
  await page.getByRole('button', { name: 'Done', exact: false }).click()
  assert.ok(await page.locator('.city-toolbar-label').getByText('Cyberpunk').isVisible())
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Reset camera', exact: true }).click()
  await nav.getByRole('button', { name: 'Analytics', exact: true }).click()
  assert.ok(await page.getByRole('heading', { name: 'Contribution analytics' }).isVisible())
  await nav.getByRole('button', { name: 'My city' }).click()
  await page.getByRole('button', { name: '2D heatmap' }).click()
  await page.locator('.heat-cell').first().click()
  assert.ok(await page.getByRole('heading', { name: 'Available activity' }).isVisible())
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  assert.equal(await page.locator('.topbar, .navline').count(), 0)
  const assertViewport = async (width, height) => {
    assert.deepEqual(
      await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        shell: Math.round(document.querySelector('.app-shell').getBoundingClientRect().height),
        main: Math.round(
          document.querySelector('.workspace-content').getBoundingClientRect().height,
        ),
      })),
      { width, height, shell: height, main: height },
    )
  }
  assert.equal(
    await page.locator('.workspace-sidebar .brand, .workspace-sidebar select').count(),
    0,
  )
  const toggle = page.locator('.sidebar-bookmark')
  assert.equal(await page.locator('.workspace-sidebar .sidebar-bookmark').count(), 0)
  assert.equal(await page.getByRole('combobox', { name: 'Select contribution year' }).count(), 1)
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true')
  const bookmarkEdge = async () => {
    const sidebar = await page.locator('.workspace-sidebar').boundingBox()
    const bookmark = await toggle.boundingBox()
    assert.ok(Math.abs(bookmark.x - (sidebar.x + sidebar.width)) <= 1)
  }
  await bookmarkEdge()
  await assertViewport(1440, 900)
  // The city panel and the summary fit on-screen without scrolling on desktop.
  const assertCityFits = async () => {
    const panel = await page.locator('.city-panel').boundingBox()
    const summary = await page.locator('.city-summary').boundingBox()
    const footer = await page.locator('.app-footer').boundingBox()
    assert.ok(panel.y + panel.height <= summary.y + 1)
    assert.ok(summary.y + summary.height <= footer.y + 1)
  }
  await assertCityFits()
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  await assertViewport(1440, 900)
  await bookmarkEdge()
  await assertCityFits()
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  for (const [width, height] of [
    [1440, 900],
    [1536, 700],
    [1024, 768],
    [768, 600],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    for (const name of ['My city', 'Analytics', 'Repositories', 'Goals', 'Utilities']) {
      if (
        width <= 700 &&
        (await page.getByRole('button', { name: 'Expand navigation' }).isVisible())
      )
        await page.getByRole('button', { name: 'Expand navigation' }).click()
      await nav.getByRole('button', { name, exact: true }).click()
      await assertViewport(width, height)
      if (name === 'My city' && width >= 1440) await assertCityFits()
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  if (await page.getByRole('button', { name: 'Expand navigation' }).isVisible())
    await page.getByRole('button', { name: 'Expand navigation' }).click()
  await nav.getByRole('button', { name: 'My city' }).click()
  // Mock GitHub so no credentials or external writes are needed.
  let reject = false
  const today = new Date().toISOString().slice(0, 10),
    year = Number(today.slice(0, 4))
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization,content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
  }
  await page.route('https://avatars.githubusercontent.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      path: path.join(root, 'icons/icon128.png'),
    }),
  )
  await page.route('https://api.github.com/**', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (reject) return route.fulfill({ status: 401, headers, body: '{}' })
    if (route.request().url().endsWith('/graphql'))
      return route.fulfill({
        status: 200,
        headers,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            viewer: {
              login: 'test-developer',
              name: 'Test Developer',
              avatarUrl: 'https://avatars.githubusercontent.com/u/1',
              createdAt: '2021-01-01',
              url: 'https://github.com/test-developer',
              repositories: {
                nodes: [
                  {
                    id: 'test-repo',
                    name: 'test-project',
                    nameWithOwner: 'test-developer/test-project',
                    url: 'https://github.com/test-developer/test-project',
                    primaryLanguage: { name: 'TypeScript', color: '#3178c6' },
                    stargazerCount: 3,
                    forkCount: 1,
                    issues: { totalCount: 0 },
                    isPrivate: false,
                    updatedAt: today + 'T00:00:00Z',
                    pushedAt: today + 'T00:00:00Z',
                    isArchived: false,
                  },
                ],
                pageInfo: { hasNextPage: false, endCursor: null },
              },
              contributionsCollection: {
                contributionYears: [year],
                restrictedContributionsCount: 0,
                totalCommitContributions: 5,
                totalIssueContributions: 0,
                totalPullRequestContributions: 0,
                totalPullRequestReviewContributions: 0,
                contributionCalendar: {
                  totalContributions: 5,
                  weeks: [{ contributionDays: [{ date: today, contributionCount: 5 }] }],
                },
              },
            },
          },
        }),
      })
    return route.fulfill({ status: 200, headers, contentType: 'application/json', body: '[]' })
  })
  await page.getByRole('button', { name: 'Demo mode', exact: true }).click()
  await page.getByPlaceholder('ghp_…').fill('mock-test-token')
  await page.getByRole('button', { name: 'Connect and build my city' }).click()
  await page.getByText('Connected', { exact: true }).waitFor()
  assert.ok(
    await page
      .locator('.profile-identity')
      .getByText('Test Developer', { exact: true })
      .isVisible(),
  )
  const avatar = page.getByRole('img', { name: 'GitHub profile photo' })
  await avatar.waitFor()
  assert.equal(Math.round((await page.locator('.profile-avatar').boundingBox()).width), 88)
  assert.ok(await avatar.evaluate((img) => img.complete && img.naturalWidth > 0))
  await nav.getByRole('button', { name: 'Repositories' }).click()
  await page.getByRole('button', { name: 'Pin repository' }).click()
  await nav.getByRole('button', { name: 'My city' }).click()
  assert.ok(await page.locator('.pinned-list').getByText('test-project').isVisible())
  reject = true
  await page.getByRole('button', { name: 'Refresh GitHub data' }).click()
  await page.getByText(/Showing cached data/).waitFor()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('dialog').getByRole('button', { name: 'Account', exact: true }).click()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Disconnect', exact: true }).click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByText('Demo mode', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Browser smoke passed: theme, camera controls, analytics, heatmap, mobile, mocked connection, pinning, cached data on error, disconnection.',
  )
} finally {
  await browser.close()
  server.close()
}
