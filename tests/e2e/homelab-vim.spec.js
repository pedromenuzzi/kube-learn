// O vim do Home Lab: com sudo, comentar a swap no /etc/fstab e salvar grava o arquivo; sem sudo, o editor avisa
// [readonly] logo ao abrir.
import { test, expect } from './base.js';

test('home lab: sudo vim /etc/fstab, comenta a swap, salva, e o arquivo muda', async ({ page }) => {
  await page.goto('#/homelab');
  const terminal = page.locator('input.term-entrada');
  const saida = page.locator('.term-saida');
  const rodar = async (linha) => {
    await terminal.fill(linha);
    await terminal.press('Enter');
  };
  await rodar('ssh cp1');
  await expect(saida).toContainText('Welcome to Ubuntu');

  await rodar('vim /etc/fstab');
  const dialogo = page.getByRole('dialog', { name: 'vim /etc/fstab' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.locator('.edicao-aviso')).toContainText('sudo vim /etc/fstab');
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();

  await rodar('sudo vim /etc/fstab');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.locator('.edicao-aviso')).toHaveCount(0);
  await dialogo.locator('.cm-line', { hasText: /^\/swap\.img/ }).click();
  await page.keyboard.press('Home');
  await page.keyboard.type('# ');
  await dialogo.getByRole('button', { name: /Salvar e sair/ }).click();
  await expect(dialogo).toBeHidden();
  await expect(saida).toContainText('"/etc/fstab" 9L');

  await rodar('grep swap /etc/fstab');
  await expect(saida.locator('pre').last()).toContainText(/# \/swap\.img/);
});
