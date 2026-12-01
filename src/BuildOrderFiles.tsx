import Notification, { type NotificationMessage } from "./Notification"
import { trackEvent } from "./analytics"
import { useCallback, useEffect, useRef, useState } from "react"
import { createShareableLink, parseShareableLink } from "./game/shareableLink"
import { saveJson } from "./saveJson"
import { MAX_FILE_BYTES, parseBuildOrder, serializeBuildOrder, type GameProfile } from "./game/buildOrderFile"
import { type FactionId } from "./game/gameData"
import { type ScheduledAction } from "./game/buildSimulation"

import type { OpeningAction } from "./game/gameProfile"
import type { BuildDraft } from "./game/draftStorage"
import { createBuildOrderFromTemplate, buildOrderTemplates } from "./game/buildOrderTemplates"

type Props = {
    hidden?: boolean
    opening: OpeningAction
    faction: FactionId
    profile: GameProfile
    plan: ScheduledAction[]
    onImport: (result: ReturnType<typeof parseBuildOrder>, onSuccess: () => void) => void
    onSelectTemplate: (draft: BuildDraft, onSuccess: () => void) => void
}

export default function BuildOrderFiles({ hidden, faction, profile, plan, opening, onImport, onSelectTemplate }: Props) {
    const input = useRef<HTMLInputElement>(null)
    const menu = useRef<HTMLDetailsElement>(null)
    const trackedHash = useRef<string | null>(null)
    const closeMenu = () => {
        if (menu.current) {
            menu.current.open = false
            menu.current.querySelector("summary")?.focus()
        }
    }
    const [includeTimings, setIncludeTimings] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [notice, setNotice] = useState<NotificationMessage | null>(null)
    const [busy, setBusy] = useState(false)
    const [manualLink, setManualLink] = useState<string | null>(null)
    const dismissNotice = useCallback(() => setNotice(null), [])
    useEffect(() => {
        const dismissOutside = (event: MouseEvent) => {
            if (menu.current?.open && !menu.current.closest("[inert]") && event.target instanceof Node && !menu.current.contains(event.target)) {
                menu.current.open = false
            }
        }
        document.addEventListener("click", dismissOutside, true)
        return () => document.removeEventListener("click", dismissOutside, true)
    }, [])
    useEffect(() => {
        const loadLink = () => {
            const hash = window.location.hash
            if (new URLSearchParams(hash.slice(1)).has("build")) {
                if (trackedHash.current !== hash) {
                    trackedHash.current = hash
                    trackEvent("open-build-link")
                }
            } else trackedHash.current = null
            try {
                const result = parseShareableLink(hash)
                if (!result) return
                setNotice(null)
                if (menu.current) menu.current.open = false
                onImport(result, () => {
                    // Consume the applied link so reloads restore the latest
                    // draft. A newer fragment may be waiting to apply.
                    if (window.location.hash !== hash) return
                    const url = new URL(window.location.href)
                    const fragment = new URLSearchParams(url.hash.slice(1))
                    fragment.delete("build")
                    url.hash = fragment.toString()
                    window.history.replaceState(window.history.state, "", url.href)
                    setNotice({ text: result.warning ?? "Shared build order and game profile loaded. Timings recalculated.", kind: result.warning ? "warning" : "success" })
                })
            } catch (reason) {
                setNotice({ text: reason instanceof Error ? reason.message : "Could not open the shareable link.", kind: "error" })
            }
        }
        loadLink()
        window.addEventListener("hashchange", loadLink)
        return () => window.removeEventListener("hashchange", loadLink)
    }, [onImport])
    const shareLink = async () => {
        setBusy(true)
        setError(null)
        setNotice(null)
        setManualLink(null)
        try {
            const link = createShareableLink(window.location.href, faction, profile, plan, opening)
            try {
                await navigator.clipboard.writeText(link)
                trackEvent("copy-link")
                setNotice({ text: "Shareable link copied to clipboard.", kind: "success" })
                closeMenu()
            } catch {
                setManualLink(link)
                setError("Could not copy automatically. Copy the link below.")
            }
        } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create a shareable link.") }
        finally { setBusy(false) }
    }
    const exportFile = async () => {
        setBusy(true)
        setManualLink(null)
        setError(null)
        setNotice(null)
        try {
            const saved = await saveJson(serializeBuildOrder(faction, profile, plan, includeTimings, opening), `${faction}-build-order.wl-build-order.json`)
            if (saved) closeMenu()
        } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save the build order. Please try again.") }
        finally { setBusy(false) }
    }
    return <><details hidden={hidden} ref={menu} className="file-menu" onKeyDown={event => {
        if (event.key === "Escape") {
            event.currentTarget.open = false
            event.currentTarget.querySelector("summary")?.focus()
        }
    }}>
        <summary>Share / Import</summary>
        <div className="build-order-files">
        <button type="button" className="share-link-row" onClick={shareLink} disabled={busy}
            aria-labelledby="copy-link-title" aria-describedby="copy-link-description">
            <span id="copy-link-title">Copy link</span>
            <small id="copy-link-description">Share this build order</small>
        </button>
        {buildOrderTemplates[faction].length > 0 && <section className="build-order-templates" aria-label="Start from template">
            <strong>Start from template</strong>
            <small>Keeps Resource collection settings.</small>
            <div className="file-buttons">
                {buildOrderTemplates[faction].map(template => <button key={template.name} type="button" disabled={busy} onClick={() => {
                    if (plan.length > 0 && !window.confirm(`“${template.name}” will replace your current build order. Continue?`)) return
                    setError(null)
                    setManualLink(null)
                    setNotice(null)
                    closeMenu()
                    onSelectTemplate(createBuildOrderFromTemplate(faction, template), () => {
                        setNotice({ text: "Build order template loaded. Resource collection settings preserved. Timings recalculated.", kind: "success" })
                    })
                }}>{template.name}</button>)}
            </div>
        </section>}
        <details className="json-files">
            <summary>JSON files</summary>
            <div className="json-file-actions">
                <div className="json-export">
                    <button type="button" onClick={exportFile} disabled={busy}>Export JSON</button>
                    <label><input type="checkbox" checked={includeTimings} onChange={event => setIncludeTimings(event.target.checked)} /> Include calculated timings</label>
                </div>
                <div className="json-import">
                    <button type="button" onClick={() => input.current?.click()} disabled={busy}>Import JSON</button>
                    <small>Replaces build order and game profile.<br />Timings are recalculated.</small>
                </div>
            </div>
        </details>
        <input ref={input} type="file" accept=".json,application/json" aria-label="Import build order JSON" hidden
            onChange={async event => {
                const file = event.target.files?.[0]
                event.target.value = ""
                if (!file) return
                setBusy(true)
                setManualLink(null)
                setError(null)
                setNotice(null)
                try {
                    if (file.size > MAX_FILE_BYTES) throw new Error("Choose a JSON file smaller than 1 MB.")
                    const result = parseBuildOrder(await file.text())
                    closeMenu()
                    onImport(result, () => {
                        setNotice({ text: result.warning ?? "Build order and game profile imported. Timings recalculated.", kind: result.warning ? "warning" : "success" })
                    })
                } catch (reason) {
                    setError(reason instanceof Error ? reason.message : "Could not read the file.")
                } finally { setBusy(false) }
            }} />
        {error && <p role="alert">{error}</p>}
        {manualLink && <label>Shareable link<input readOnly value={manualLink}
            ref={element => { element?.focus(); element?.select() }} onFocus={event => event.target.select()} /></label>}
        </div>
    </details>
    <Notification notice={notice} onDismiss={dismissNotice} />
    </>
}
