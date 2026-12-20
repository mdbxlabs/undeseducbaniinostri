import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const PAGES = [
  '/',
  '/bani',
  '/politica',
  '/control',
  '/harta',
  '/confidentialitate',
  '/termeni',
  '/buget',
  '/executie',
  '/datorie',
  '/societate',
  '/saracie',
  '/sanatate',
  '/educatie',
  '/pensii',
  '/economie',
  '/mobilitate',
  '/autostrazi',
  '/drumuri',
  '/stiri',
  '/fonduri',
  '/recente',
  '/localitati',
  '/localitati/1017',
  '/localitati/1017?fila=buget',
  '/localitati/1017?fila=comparatie',
  '/localitati?judet=Cluj',
  '/localitati?nivel=regiuni',
  '/localitati?nivel=judete&regiune=RO11',
  '/localitati?nivel=localitati',
  '/institutii',
  '/institutii/4305857',
  '/deputati/1',
  '/voturi',
  '/achizitii',
  '/achizitii?vedere=anunturi',
  '/legislativ',
  '/partide',
  '/alegeri',
  '/alegeri?alegere=senat-2024&partid=AUR&judet=Cluj',
  '/legislativ?partid=PNL',
  '/legislativ?rezultat=lege',
  '/surse',
  '/starea-surselor',
  '/glosar',
  '/cum-citesti',
  '/date',
  '/de-verificat',
  '/credite',
  '/sustine',
  '/metodologie',
  '/asistent',
]

for (const path of PAGES) {
  test(`${path}: se încarcă fără erori și fără probleme grave de accesibilitate`, async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const res = await page.goto(path, { waitUntil: 'networkidle' })
    expect(res?.status()).toBe(200)
    await expect(page.locator('h1')).toHaveCount(1)
    expect(errors).toEqual([])

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    const serious = axe.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
    expect(serious).toEqual([])
  })
}

test('căutarea de localități actualizează URL-ul și lista', async ({ page }) => {
  await page.goto('/localitati')
  await page.getByRole('searchbox').fill('alba iulia')
  await expect(page).toHaveURL(/q=alba/)
  await expect(page.getByRole('link', { name: 'Alba Iulia' })).toBeVisible()
})

test('achiziții: filtrul pe cumpărător arată anunțurile lui', async ({ page }) => {
  await page.goto('/achizitii?an=2025')
  const first = page.locator('tbody th a').first()
  const name = (await first.textContent())?.trim() ?? ''
  await first.click()
  await expect(page).toHaveURL(/cumparator=/)
  await expect(page.locator('ol li').first()).toContainText(name.slice(0, 20))
})

test('firmă: profilul se deschide din lista de câștigători', async ({ page }) => {
  await page.goto('/achizitii?vedere=castigatori&an=2025')
  await page.locator('tbody td a[href*="/firme/"]').first().click()
  await expect(page).toHaveURL(/\/firme\/\d+/)
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: /Pe ani/ })).toBeVisible()
})

test('selecția Base UI: se deschide, alege un an și actualizează URL-ul', async ({ page }) => {
  await page.goto('/partide')
  await page.getByRole('combobox').last().click()
  await page.getByRole('option').nth(2).click()
  await expect(page).toHaveURL(/an=/)
})

test('căutarea din antet găsește o localitate și deschide fișa ei', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox', { name: /Caută o localitate/ }).fill('Alba Iulia')
  const hit = page.getByRole('option').filter({ hasText: 'Alba Iulia' }).first()
  await expect(hit).toBeVisible()
  await hit.click()
  await expect(page).toHaveURL(/\/localitati\//)
})

test('distribuire: dialogul se deschide, arată linkul și se închide cu Esc', async ({ page }) => {
  await page.goto('/datorie')
  await page.getByRole('button', { name: 'Distribuie pagina' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('https://undeseducbaniinostri.ro/datorie')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('datorie: graficul de arie în lei are nume accesibil și se desenează', async ({ page }) => {
  await page.goto('/datorie')
  const chart = page.getByLabel('Datoria publică, în lei').first()
  await expect(chart).toBeVisible()
})

test('asistent: fără cheie AI e oprit, spune asta și API-ul răspunde 503', async ({
  page,
  request,
}) => {
  test.skip(Boolean(process.env.ANTHROPIC_API_KEY), 'rulează doar fără cheie')
  await page.goto('/asistent')
  await expect(page.getByText('Asistentul nu este activ încă')).toBeVisible()
  const r = await request.post('/api/asistent', {
    data: { messages: [{ role: 'user', content: 'Salut' }] },
  })
  expect(r.status()).toBe(503)
})

test('date deschise: CSV-ul indicatorilor are antet și celule goale pentru lipsă', async ({
  request,
}) => {
  const r = await request.get('/api/date/indicatori_sociali?format=csv')
  expect(r.status()).toBe(200)
  const t = await r.text()
  expect(t.split('\r\n')[0]).toBe('indicator,theme,dataset,unit,geo,year,value,flag')
  expect((await request.get('/api/date/nu_exista')).status()).toBe(404)
})

test('navigare: bara secțiunii arată paginile surori și marchează pagina curentă', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/fonduri')
  const bar = page.getByRole('navigation', { name: /Paginile din Bani publici/ })
  await expect(bar.getByRole('link', { name: 'Datorie' })).toBeVisible()
  await expect(bar.locator('[aria-current="page"]')).toHaveText(/Fonduri europene/)
  await page.goto('/localitati/1017')
  await expect(
    page
      .getByRole('navigation', { name: /Paginile din Bani publici/ })
      .locator('[aria-current="page"]'),
  ).toHaveText('Localități')
})

test('navigare: pe telefon meniul grupează paginile pe secțiuni', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await page.getByText('Meniu', { exact: true }).click()
  const nav = page.getByRole('navigation', { name: 'Navigare principală' }).last()
  await expect(nav.getByRole('link', { name: 'Bani publici' })).toBeVisible()
  await expect(
    nav.getByRole('link', { name: 'Fonduri europene (coeziune 2014-2020)' }),
  ).toBeVisible()
})

test('căutare: găsește și pagini ale site-ului, iar „/” mută focusul în căsuță', async ({
  page,
}) => {
  await page.goto('/buget')
  await page.waitForLoadState('networkidle') // scurtătura există abia după hidratare
  await page.keyboard.press('/')
  const box = page.getByRole('combobox').first()
  await expect(box).toBeFocused()
  await box.fill('fonduri')
  await page.getByRole('option', { name: /Fonduri europene/ }).click()
  await expect(page).toHaveURL(/\/fonduri$/)
})

test('căutare: un deputat, fără diacritice, duce la fișa lui', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const box = page.getByRole('combobox').first()
  await box.fill('adomnicai')
  await page.getByRole('option', { name: /Adomnicăi/ }).click()
  await expect(page).toHaveURL(/\/deputati\/1$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Adomnicăi/)
  await expect(page.getByText(/Apare pe lista nominală la/)).toBeVisible()
})

test('încheierea paginii duce spre paginile surori și alte secțiuni', async ({ page }) => {
  await page.goto('/fonduri')
  const end = page.getByRole('navigation', { name: /Mai departe din Bani publici/ })
  await expect(end.getByRole('link', { name: 'Datorie' })).toBeVisible()
  await expect(end.getByRole('link', { name: 'Legi și politică' })).toBeVisible()
})

test('antete: pagini cu cache scurt, API fără cache, protecții de bază', async ({ request }) => {
  const home = await request.get('/')
  expect(home.headers()['cache-control']).toContain('s-maxage=300')
  expect(home.headers()['x-content-type-options']).toBe('nosniff')
  expect(home.headers()['x-frame-options']).toBe('DENY')
  const health = await request.get('/api/health')
  expect(health.headers()['cache-control']).toBe('no-store')
})

test('comparație: țările alese stau în adresă și se pot scoate', async ({ page }) => {
  await page.goto('/datorie?tari=PL,HU')
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Comparat cu: Polonia, Ungaria')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Ungaria' }).click()
  await expect(page).toHaveURL(/tari=PL$/)
  await page.getByRole('button', { name: 'Doar România și UE' }).click()
  await expect(page).not.toHaveURL(/tari=/)
})

test('semnalare: fiecare grafic are legătura lui, cu secțiunea și valorile', async ({ page }) => {
  await page.goto('/datorie')
  await page.waitForLoadState('networkidle')
  const link = page.getByRole('link', { name: 'Semnalează o greșeală în acest grafic' }).first()
  await expect(link).toBeVisible()
  const href = new URL((await link.getAttribute('href')) as string)
  expect(href.searchParams.get('template')).toBe('eroare-date.yml')
  expect(href.searchParams.get('pagina')).toContain('/datorie#datorie-grafic')
  expect(href.searchParams.get('element')).toBeTruthy()
  expect(href.searchParams.get('valori')).toContain('România')
})

test('localitate: radarul față de mediană are listă accesibilă', async ({ page }) => {
  await page.goto('/localitati')
  await page.waitForLoadState('networkidle')
  const href = await page.locator('a[href^="/localitati/"]').nth(3).getAttribute('href')
  await page.goto(href as string)
  await page.getByRole('tab', { name: 'Comparație' }).click()
  await expect(
    page.getByRole('img', { name: /față de mediana localităților similare/ }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Distanța față de mediană' })).toBeVisible()
})

test('localitate: filele se pot parcurge cu tastatura și se țin în adresă', async ({ page }) => {
  await page.goto('/localitati/1017')
  const sinteza = page.getByRole('tab', { name: 'Sinteză' })
  await expect(sinteza).toHaveAttribute('aria-selected', 'true')
  await sinteza.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Buget' })).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(/fila=buget/)
  await page.keyboard.press('End')
  await expect(page.getByRole('tab').last()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(sinteza).toHaveAttribute('aria-selected', 'true')
})
