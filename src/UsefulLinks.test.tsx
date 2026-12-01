import { fireEvent, render, screen } from "@testing-library/react"
import App from "./App"

beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/?page=useful-links")
})
afterEach(() => {
    localStorage.clear()
    window.history.replaceState(null, "", "/")
})

test("Useful links has the agreed content and external destinations on direct entry", () => {
    render(<App />)
    expect(screen.getByRole("heading", { name: "Useful links" })).toBeTruthy()
    expect(screen.getByRole("link", { name: "Useful links" }).getAttribute("aria-current")).toBe("page")
    expect(screen.getByText("These links lead to third-party websites. The War Legends Build Order Planner does not own or control these websites and is not responsible for their content.")).toBeTruthy()
    const links = [
        ["Official War Legends website", "https://warlegendsrts.com/", "Official website for War Legends."],
        ["Unofficial upgrades guide", "https://mrbotk.github.io/war-legends-guide/", "Community-made guide to War Legends upgrades, gear and unit stats."],
    ]
    for (const [title, href, description] of links) {
        const link = screen.getByRole("link", { name: `${title} (opens in a new tab)` })
        expect(link.textContent).toBe(`${title} ↗`)
        expect(link.getAttribute("href")).toBe(href)
        expect(link.getAttribute("target")).toBe("_blank")
        expect(link.getAttribute("rel")).toBe("noopener noreferrer")
        expect(screen.getByText(description)).toBeTruthy()
    }
    expect(screen.queryByRole("group")).toBeNull()
    expect(screen.getByText("Share / Import").closest("details")?.hidden).toBe(true)
    expect(screen.getByRole("link", { name: "GitHub Issues" })).toBeTruthy()
})

test("navigation retains both factions' builds, opening allocations and profiles", () => {
    window.history.replaceState(null, "", "/")
    render(<App />)
    for (const [faction, worker, gold, miners] of [["Light", "Worker", "777", "2"], ["Dark", "Slave", "888", "3"]]) {
        fireEvent.click(screen.getByRole("button", { name: faction, exact: true }))
        fireEvent.change(screen.getByLabelText("Starting gold"), { target: { value: gold } })
        fireEvent.change(screen.getByLabelText("Initial gold miners"), { target: { value: miners } })
        fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${worker} 150`) }))
    }
    fireEvent.click(screen.getByRole("link", { name: "Useful links" }))
    expect(window.location.search).toBe("?page=useful-links")
    expect(screen.queryByRole("button", { name: "Dark", exact: true })).toBeNull()
    fireEvent.click(screen.getByRole("link", { name: "Planner" }))
    expect(window.location.search).toBe("")
    expect(screen.getByRole("button", { name: "Dark", exact: true }).classList.contains("selected")).toBe(true)
    for (const [faction, worker, gold, miners] of [["Dark", "Slave", "888", "3"], ["Light", "Worker", "777", "2"]]) {
        fireEvent.click(screen.getByRole("button", { name: faction, exact: true }))
        expect((screen.getByLabelText("Starting gold") as HTMLInputElement).value).toBe(gold)
        expect((screen.getByLabelText("Initial gold miners") as HTMLInputElement).value).toBe(miners)
        expect(screen.getByRole("button", { name: `Remove ${worker}` })).toBeTruthy()
    }
    expect(screen.getByText("Share / Import")).toBeTruthy()
})
