import { useEffect, useState, type MouseEvent } from "react"

type SitePage = "planner" | "useful-links"
const currentPage = (): SitePage => new URLSearchParams(window.location.search).get("page") === "useful-links" ? "useful-links" : "planner"

export default function useSitePage() {
    const [page, setPage] = useState(currentPage)
    useEffect(() => {
        const followHistory = () => setPage(currentPage())
        window.addEventListener("popstate", followHistory)
        return () => window.removeEventListener("popstate", followHistory)
    }, [])
    const pageHref = (destination: SitePage) => {
        const url = new URL(window.location.href)
        url.searchParams.delete("page")
        if (destination === "useful-links") url.searchParams.set("page", destination)
        return `${url.pathname}${url.search}${url.hash}`
    }
    const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        if (event.currentTarget.getAttribute("aria-current") === "page") return
        window.history.pushState(null, "", event.currentTarget.href)
        setPage(currentPage())
        window.scrollTo(0, 0)
    }
    return { page, pageHref, navigate }
}
