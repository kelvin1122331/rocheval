import { test, expect } from "@playwright/test";

test("beranda, navigasi, dan detail katalog", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/KoiStream/);
  await expect(page.locator(".sidebar .logo")).toHaveText("KoiStream");
  await expect(page.getByRole("heading", { name: /Di Balik/ })).toBeVisible();
  await page.getByRole("button", { name: "Lihat detail", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Media demo orisinal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Drama China", exact: true }).first().click();
  await expect(page).toHaveURL(/drama-china/);
  await expect(page.getByRole("heading", { name: "Drama China", exact: true })).toBeVisible();
});

test("branding KoiStream konsisten pada katalog dan halaman masuk", async ({ page }) => {
  await page.goto("/musik");
  await expect(page.getByRole("heading", { name: "Musik", exact: true })).toBeVisible();
  await expect(page.getByText("NOVA Collective", { exact: false })).toHaveCount(0);
  await expect(page.getByText("NOVA Sounds", { exact: false })).toHaveCount(0);
  await expect(page.getByText("KoiStream", { exact: true }).first()).toBeVisible();
  await page.goto("/masuk");
  await expect(
    page.getByRole("heading", { name: "Masuk ke KoiStream.", exact: true }),
  ).toBeVisible();
});

test("favorit tamu memerlukan akun", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Simpan ke favorit", exact: true }).click();
  await expect(page.getByText("Masuk terlebih dahulu untuk menyimpan favorit.")).toBeVisible();
  await page.getByRole("link", { name: "Favorit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Masuk untuk melihat koleksimu." })).toBeVisible();
});

test("pencarian dan filter katalog", async ({ page }) => {
  await page.goto("/jelajahi");
  await page.getByRole("textbox", { name: "Cari katalog" }).fill("Malam");
  await expect(page.getByRole("link", { name: "Lihat Malam Terakhir", exact: true })).toBeVisible();
  await expect(page.getByText("1 judul ditemukan")).toBeVisible();
  await page.getByRole("textbox", { name: "Cari katalog" }).fill("tidak-ada-judul");
  await expect(page.getByRole("heading", { name: "Belum menemukan ceritamu?" })).toBeVisible();
});

test("langganan tidak melakukan pembayaran", async ({ page }) => {
  await page.goto("/langganan");
  await page.getByRole("button", { name: "Pilih paket" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText(/Tidak ada uang ditagihkan/)).toBeVisible();
});

test("mobile tidak overflow dan navigasi dapat dibuka", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Di Balik/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await page.getByRole("link", { name: "Musik", exact: true }).first().click();
  await expect(page).toHaveURL(/musik/);
});
