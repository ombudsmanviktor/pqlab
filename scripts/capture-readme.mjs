// Gera os prints do README (modo demonstração). Requer o dev server em http://localhost:5173
import { chromium } from 'playwright'
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots')
const W = 1360, H = 860

const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage()
const shot = async (name) => { await page.waitForTimeout(900); writeFileSync(join(OUT, name), await page.screenshot({ type: 'png' })); console.log('✓', name) }
const go = async (route) => { await page.goto(`http://localhost:5173/#${route}`); await page.waitForTimeout(1200) }

await page.addInitScript(() => localStorage.setItem('pqlab_demo_logged_in', 'true'))
await page.goto('http://localhost:5173/#/diario')
await page.waitForTimeout(1500)

// Diário
await go('/diario'); await shot('01-diario.png')
await go('/diario/diario-geral'); await page.locator('button[title="Expandir"]').first().click().catch(() => {}); await shot('01-diario-exp.png')

// Literatura
await go('/revisoes-literatura'); await shot('10-literatura.png')
for (const [tab, name] of [['leituras', '10-literatura-leituras.png'], ['busca', '10-literatura-busca.png'], ['matriz', '10-literatura-matriz.png'], ['lacunas', '10-literatura-lacunas.png']]) {
  await go(`/revisoes-literatura/demo-1?tab=${tab}`); await shot(name)
}

// Listas
await go('/listas'); await shot('02-listas.png')
await go('/listas/demo-lista-1?tab=lista')
await page.locator('button', { hasText: 'Numerada' }).click().catch(() => {}); await shot('02-listas-exp.png')
await go('/listas/demo-lista-1?tab=canva')
await page.locator('button[title="Caneta (à mão livre)"]').click()
const box = await page.locator('[data-world]').boundingBox()
await page.mouse.move(box.x + 120, box.y + 330); await page.mouse.down()
for (let i = 0; i < 24; i++) await page.mouse.move(box.x + 120 + i * 9, box.y + 330 + Math.sin(i / 2.5) * 22)
await page.mouse.up()
await page.locator('button[title="Selecionar e mover"]').click()
await shot('02-listas-canva.png')

// Tarefas
await go('/tarefas'); await page.locator('text=Tarefas de março').first().click().catch(() => {}); await shot('03-tarefas-exp.png')
await go('/tarefas'); await shot('03-tarefas.png')

// Fichamentos (com tags)
await go('/fichamentos')
await page.locator('button[title="Editar metadados"] + button + button, button[title="Excluir"] + button').first().click()
for (const t of ['Projeto Memes', 'teoria', 'Humor e Democracia']) { await page.getByPlaceholder('tag').fill(t); await page.keyboard.press('Enter') }
await shot('05-fichamentos-exp.png')
await go('/fichamentos'); await shot('05-fichamentos.png')
await browser.close()
