import { expect, test } from "@playwright/test"
import { createShareableLink } from "../src/game/shareableLink"
import { initialGameProfile } from "../src/game/gameProfile"

test("bookmarks, refresh and keyboard navigation work under a deployment subdirectory", async ({ page }) => {
    // The test server mounts build/ at root. Model a static host mounting the
    // same files at /planner/, without changing the address seen by the app.
    await page.route("http://localhost:2987/planner/**", async route => {
        const url = new URL(route.request().url())
        url.pathname = url.pathname.replace(/^\/planner\//, "/")
        await route.fulfill({ response: await route.fetch({ url: url.href }) })
    })
    await page.goto("http://localhost:2987/planner/?page=useful-links")
    await expect(page.getByRole("heading", { name: "Useful links" })).toBeVisible()
    await page.reload()
    await expect(page.getByRole("link", { name: "Useful links", exact: true })).toHaveAttribute("aria-current", "page")
    await expect(page.getByText("Share / Import", { exact: true })).toBeHidden()
    const planner = page.getByRole("link", { name: "Planner", exact: true })
    await planner.focus()
    await expect(planner).toBeFocused()
    expect(await planner.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("solid")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL("http://localhost:2987/planner/")
    await expect(page.getByText("Share / Import", { exact: true })).toBeVisible()
    await page.keyboard.press("Tab")
    await expect(page.getByRole("link", { name: "Useful links", exact: true })).toBeFocused()
    await page.keyboard.press("Enter")
    await page.keyboard.press("Tab")
    const official = page.getByRole("link", { name: /^Official War Legends website/ })
    await expect(official).toBeFocused()
    expect(await official.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("solid")
    await expect(official).toHaveAttribute("target", "_blank")
    // Inspect layout without contacting the external destinations.
    for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        await expect(page.getByRole("heading", { name: "Useful links" })).toBeVisible()
        await expect(official).toBeVisible()
        await expect(page.getByRole("link", { name: "GitHub Issues" })).toBeVisible()
        await page.screenshot({ path: `test-results/useful-links-${width}.png`, fullPage: true })
    }
})

test("history preserves edits to an imported build and generated links open Planner", async ({ page }) => {
    const link = createShareableLink("http://localhost:2987/?page=useful-links&view=planner", "light", initialGameProfile, [])
    expect(new URL(link).searchParams.has("page")).toBe(false)
    await page.goto(link)
    await expect(page.getByRole("status")).toContainText("Shared build order")
    await page.getByLabel("Starting gold", { exact: true }).fill("777")
    await page.getByLabel("Initial gold miners", { exact: true }).focus()
    await page.keyboard.press("Home")
    await page.getByRole("button", { name: /^Worker \d+ gold/ }).click()
    await expect(page.getByRole("button", { name: "Remove Worker", exact: true })).toBeVisible()
    await page.getByRole("link", { name: "Useful links", exact: true }).click()
    await expect(page).toHaveURL("http://localhost:2987/?view=planner&page=useful-links")
    await page.goBack()
    await expect(page.getByLabel("Starting gold", { exact: true })).toHaveValue("777")
    await expect(page.getByLabel("Initial gold miners", { exact: true })).toHaveValue("1")
    await expect(page.getByRole("button", { name: "Remove Worker", exact: true })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole("heading", { name: "Useful links" })).toBeVisible()
    await page.getByRole("link", { name: "Planner", exact: true }).click()
    await expect(page.getByLabel("Starting gold", { exact: true })).toHaveValue("777")
    await expect(page.getByRole("button", { name: "Remove Worker", exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByLabel("Starting gold", { exact: true })).toHaveValue("777")
    await expect(page.getByRole("button", { name: "Remove Worker", exact: true })).toBeVisible()
})
