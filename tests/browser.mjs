import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { SQLiteStore } from '../local/sqlite-store.mjs';
import { Operations } from '../core/operations.ts';
import { initialize } from '../core/seed.ts';
import { routing } from '../core/google.ts';
import { serveTestApp } from './http-fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const store = new SQLiteStore(':memory:');
await initialize(store, true);
const server = await serveTestApp(
  new Operations(store, routing(), 'reference'),
  resolve(root, 'frontend/dist'),
);
const browser = await chromium.launch({
  channel: process.env.OSTOICH_BROWSER_CHANNEL || 'chrome',
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, locale: 'es-AR' });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  // The test transports browser requests to the real application over local IPC.
  // Both the static bundle and the JSON API come from the server under test.
  await page.route('https://ostoich.test/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const result = await server.send(url.pathname + url.search, {
      method: req.method(),
      headers: await req.allHeaders(),
      body: req.postDataBuffer(),
    });
    await route.fulfill({
      status: result.status,
      contentType: String(result.headers['content-type']),
      body: result.buffer,
    });
  });
  await page.goto('https://ostoich.test/');
  await page.getByRole('heading', { name: 'Panel general' }).waitFor();
  await page.getByRole('button', { name: 'Cantidad', exact: true }).click();
  await page.getByRole('button', { name: 'Importe', exact: true }).click();
  if (process.env.OSTOICH_SCREENSHOT) {
    const filename = resolve(process.env.OSTOICH_SCREENSHOT);
    await mkdir(dirname(filename), { recursive: true });
    await page.screenshot({ path: filename, fullPage: true, animations: 'disabled' });
  }
  await page.getByRole('link', { name: 'Clientes', exact: true }).click();
  await page.getByRole('button', { name: 'Nuevo cliente' }).click();
  await page.getByLabel('Nombre o razón social').fill('Prueba del recorrido');
  await page.getByLabel('Persona de contacto').fill('Contacto de prueba');
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await page.getByRole('button', { name: 'Cotizar para este cliente' }).click();
  await page.getByRole('button', { name: 'Calcular cotización' }).click();
  assert.match(await page.locator('.preview .total').innerText(), /200\.000/);
  await page.getByRole('button', { name: 'Guardar cotización' }).click();
  const detail = page.getByRole('dialog');
  await detail.getByRole('button', { name: 'Aceptar cotización' }).waitFor();
  const title = await detail.locator('h2').innerText();
  const quoteNumber = title.match(/CT-\d+/)[0];
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Tarifas', exact: true }).click();
  await page
    .getByRole('row')
    .filter({ hasText: 'Carga general' })
    .getByRole('button', { name: 'Editar' })
    .click();
  await page.getByLabel('Cargo base (ARS)').fill('44000');
  await page.getByRole('button', { name: 'Guardar tarifa' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('link', { name: 'Cotizaciones', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Buscar cliente, recorrido o número' })
    .fill('Prueba del recorrido');
  await page.getByRole('button', { name: quoteNumber, exact: true }).click();
  assert.match(await detail.locator('.total').innerText(), /200\.000/);
  await detail.getByRole('button', { name: 'Aceptar cotización' }).click();
  await detail.getByRole('button', { name: 'Registrar cobro' }).click();
  await page.getByRole('button', { name: 'Confirmar cobro' }).click();
  await page.getByText('Cobro registrado', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Caja y balances' }).click();
  await page.getByText('Cobro de cotización · Prueba del recorrido', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Nuevo movimiento' }).click();
  await page.getByLabel('Tipo de movimiento').selectOption('expense');
  await page.getByLabel('Concepto').fill('Peaje de prueba');
  await page.getByLabel('Importe en pesos').fill('1500');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await page.getByText('Peaje de prueba', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('Peaje de prueba', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir navegación' }).click();
  await page.getByRole('link', { name: 'Panel general', exact: true }).click();
  await page.getByRole('heading', { name: 'Panel general' }).waitFor();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Desborde horizontal en móvil',
  );
  if (process.env.OSTOICH_MOBILE_SCREENSHOT)
    await page.screenshot({
      path: resolve(process.env.OSTOICH_MOBILE_SCREENSHOT),
      fullPage: true,
      animations: 'disabled',
    });
  await page.getByRole('button', { name: 'Nueva cotización' }).click();
  await page
    .getByRole('dialog', { name: 'Nueva cotización' })
    .getByRole('combobox', { name: 'Cliente', exact: true })
    .selectOption({ label: 'Prueba del recorrido' });
  await page.getByRole('button', { name: 'Calcular cotización' }).click();
  assert.match(await page.locator('.preview .total').innerText(), /212\.000/);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
  console.log(
    'Chrome: alta de cliente, cotización, recálculo de tarifa, aceptación, cobro, caja, recarga y navegación móvil correctos.',
  );
} finally {
  await browser.close();
  await server.close();
  store.close();
}
