import ConstructionPhases from "./ConstructionPhases"
import { TIMELINE_WINDOW_SECONDS, timelineBounds, timelineEnd } from "./game/timelineBounds"
import ConstructionDialog from "./ConstructionDialog"
import { isConstruction, hasCustomConstruction, constructionDescription } from "./game/constructionSettings"
import WorkerEventDialog from "./WorkerEventDialog"
import ManualWorkerMoveDialog from "./ManualWorkerMoveDialog"
import WoodReturnDialog from "./WoodReturnDialog"
import { createWoodReturn, WOOD_RETURN_ICON, WOOD_RETURN_NAME } from "./game/woodReturn"
import { formatDuration } from "./durationTime"
import { createManualWorkerMove, manualWorkerMoveIdentities, type ManualWorkerMoveType } from "./game/manualWorkerMoves"
import { createWorkerEvent, workerEventIdentity, type WorkerEventCommand } from "./game/workerEvents"
import GoldMinerLimitDialog from "./GoldMinerLimitDialog"
import { createGoldMinerLimit, GOLD_MINER_LIMIT_NAME, OPENING_GOLD_LIMIT_WARNING, profileGoldMinerLimit } from "./game/goldMinerLimit"
import ManaSpentDialog from "./ManaSpentDialog"
import { createManaSpentAction, manaSpentCollision, type ManaSpentCommand } from "./game/manaSpent"
import Notification, { type NotificationMessage } from "./Notification"
import { ACTION_LIMIT_MESSAGE, MAX_PLAN_ACTIONS, MAX_COMMAND_SECONDS, MAX_TIMELINE_SAMPLES } from "./game/plannerLimits"
import UnitKilledDialog from "./UnitKilledDialog"
import { createUnitKilledAction, foodUsedAt } from "./game/unitsKilled"
import { createManaWellAction, evaluateManaWells, MANA_WELL_EVENTS, type ManaWellEventType } from "./game/manaWells"
import ResourcesCollectedDialog from "./ResourcesCollectedDialog"
import { createResourcesCollectedAction, isTimedEvent } from "./game/resourcesCollected"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type SetStateAction } from "react"
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd"
import { type parseBuildOrder } from "./game/buildOrderFile"
import BuildOrderFiles from "./BuildOrderFiles"
import UsefulLinks from "./UsefulLinks"
import useSitePage from "./useSitePage"
import ScrollDialog from "./ScrollDialog"
import UpgradeCards from "./UpgradeCards"
import EventDropdown from "./EventDropdown"
import pointCapturedLost from "./icons/events/point-captured-lost.png"
import ActionMenu from "./ActionMenu"
import ConfirmActionDialog from "./ConfirmActionDialog"
import { orderedBuildings } from "./buildingDisplayOrder"
import EventTimeDialog from "./EventTimeDialog"
import { createScrollAction, SCROLLS, type ScrollId, isScrollAction, scrollCooldown, scrollEffect } from "./game/scrolls"
import { earliestLegionsCallTime, earliestScrollTime } from "./game/scrollTiming"
import { productionBuildingsAt, legionsCallTargetOptions } from "./game/recruitment"
import GameProfileEditor from "./GameProfileEditor"
import warLegendsLogo from "./icons/war-legends-logo.png"
import { type ScheduledAction, simulateBuildOrder } from "./game/buildSimulation"
import {
    buildOrderWithDependencies,
    type Faction,
    type FactionId,
    factions,
    itemCost,
    isRecruitable,
    type ItemKind,
    type PlannerItem,
} from "./game/gameData"
import { manaAt, projectedGoldAssignmentsBefore, resourceAt, workerAllocationAt } from "./game/resourceSimulation"
import { economyFromProfile, type GameProfile } from "./game/gameProfile"
import { loadFactionProfiles, loadSavedProfile, saveProfile } from "./game/profileStorage"
import { discardFactionDraft, loadActiveFaction, saveActiveFaction, loadFactionDrafts, saveFactionDrafts } from "./game/draftStorage"
import type { BuildDraft } from "./game/draftStorage"
import { actionDuration } from "./game/playerLevels"
import useBuildOrderUpdate from "./useBuildOrderUpdate"
import type { SimulationResult } from "./game/buildOrderSimulation.worker"
import "./index.css"
import "./timeline.css"
import "./parallel-timeline.css"
import "./layout-overrides.css"
import "./build-order-files.css"
import "./scrolls.css"
import "./build-order-busy.css"

const workerResourceEventIcons: Partial<Record<PlannerItem["icon"], Record<FactionId, string>>> = {
    limitGoldMiners: {
        light: require("./icons/events/light-limit-gold-miners.png"),
        dark: require("./icons/events/dark-limit-gold-miners.png"),
    },
    moveGoldMinerToWood: {
        light: require("./icons/events/light-move-gold-miner-to-wood.png"),
        dark: require("./icons/events/dark-move-gold-miner-to-wood.png"),
    },
    moveWoodGathererToGold: {
        light: require("./icons/events/light-move-wood-gatherer-to-gold.png"),
        dark: require("./icons/events/dark-move-wood-gatherer-to-gold.png"),
    },
}

function plannerIconSource(icon: PlannerItem["icon"], faction: FactionId) {
    return workerResourceEventIcons[icon]?.[faction] ?? iconSources[icon]
}

const iconSources: Record<string, string> = {
    lightUnitIsKilled: require("./icons/events/light-unit-is-killed.png"),
    darkUnitIsKilled: require("./icons/events/dark-unit-is-killed.png"),
    manaWellIsCaptured: require("./icons/events/mana-well-is-captured.png"),
    manaWellIsLost: require("./icons/events/mana-well-is-lost.png"),
    lightManaSpent: require("./icons/events/light-mana-spent.png"),
    darkManaSpent: require("./icons/events/dark-mana-spent.png"),
    resourcesCollected: require("./icons/events/resources-collected.png"),
    [WOOD_RETURN_ICON]: require("./icons/events/bring-wood-back-to-base.png"),
    lightLumberGathering: require("./icons/scrolls/light-lumber-gathering.png"),
    lightGoldRush: require("./icons/scrolls/light-gold-rush.png"),
    darkWhip: require("./icons/scrolls/dark-whip.png"),
    darkLegionsCall: require("./icons/scrolls/dark-legions-call.png"),
    lightCastle: require("./icons/buildings/light-castle.png"),
    lightSawmill: require("./icons/buildings/light-sawmill.png"),
    lightFarm: require("./icons/buildings/light-farm.png"),
    lightBarracks: require("./icons/buildings/light-barracks.png"),
    lightFactory: require("./icons/buildings/light-factory.png"),
    lightSanctuary: require("./icons/buildings/light-sanctuary.png"),
    lightShipyard: require("./icons/buildings/light-shipyard.png"),
    lightDwarvenForge: require("./icons/buildings/light-dwarven-forge.png"),
    lightHumanMonument: require("./icons/buildings/light-human-monument.png"),
    lightElvenTree: require("./icons/buildings/light-elven-tree.png"),
    lightAltarOfHeroes: require("./icons/buildings/light-altar-of-heroes.png"),
    lightTowerOfLightMagic: require("./icons/buildings/light-tower-of-light-magic.png"),
    lightCrossbowTower: require("./icons/buildings/light-crossbow-tower.png"),
    lightArtilleryTower: require("./icons/buildings/light-artillery-tower.png"),
    lightTowerOfMana: require("./icons/buildings/light-tower-of-mana.png"),
    lightWorkerIdle: require("./icons/events/light-worker-idle.png"),
    lightWorkerActive: require("./icons/events/light-worker-active.png"),
    darkSlaveIdle: require("./icons/events/dark-slave-idle.png"),
    darkSlaveActive: require("./icons/events/dark-slave-active.png"),
    lightWorker: require("./icons/units/light-worker.png"),
    lightSwordsman: require("./icons/units/light-swordsman.png"),
    lightWarsmith: require("./icons/units/light-warsmith.png"),
    lightArcher: require("./icons/units/light-archer.png"),
    lightKnight: require("./icons/units/light-knight.png"),
    lightCopter: require("./icons/units/light-copter.png"),
    lightHealer: require("./icons/units/light-healer.png"),
    lightGuardsman: require("./icons/units/light-guardsman.png"),
    lightBallista: require("./icons/units/light-ballista.png"),
    lightFoxRider: require("./icons/units/light-fox-rider.png"),
    lightWindMage: require("./icons/units/light-wind-mage.png"),
    lightBiker: require("./icons/units/light-biker.png"),
    lightSniper: require("./icons/units/light-sniper.png"),
    lightSloop: require("./icons/units/light-sloop.png"),
    lightCaravel: require("./icons/units/light-caravel.png"),
    lightGilbert: require("./icons/heroes/light-gilbert.png"),
    lightBerin: require("./icons/heroes/light-berin.png"),
    lightMiriel: require("./icons/heroes/light-miriel.png"),
    darkCitadel: require("./icons/buildings/dark-citadel.png"),
    darkSawmill: require("./icons/buildings/dark-sawmill.png"),
    darkPigsty: require("./icons/buildings/dark-pigsty.png"),
    darkBarracks: require("./icons/buildings/dark-barracks.png"),
    darkWorkshop: require("./icons/buildings/dark-workshop.png"),
    darkDarkGate: require("./icons/buildings/dark-dark-gate.png"),
    darkShipyard: require("./icons/buildings/dark-shipyard.png"),
    darkGoblinLab: require("./icons/buildings/dark-goblin-lab.png"),
    darkTotemOfOrcs: require("./icons/buildings/dark-totem-of-orcs.png"),
    darkUndeadObelisk: require("./icons/buildings/dark-undead-obelisk.png"),
    darkAltarOfHeroes: require("./icons/buildings/dark-altar-of-heroes.png"),
    darkTowerOfDarkMagic: require("./icons/buildings/dark-tower-of-dark-magic.png"),
    darkSlingshotTower: require("./icons/buildings/dark-slingshot-tower.png"),
    darkNapalmTower: require("./icons/buildings/dark-napalm-tower.png"),
    darkTowerOfMana: require("./icons/buildings/dark-tower-of-mana.png"),
    darkSlave: require("./icons/units/dark-slave.png"),
    darkGoon: require("./icons/units/dark-goon.png"),
    darkSkeletonArcher: require("./icons/units/dark-skeleton-archer.png"),
    darkBomber: require("./icons/units/dark-bomber.png"),
    darkWargRider: require("./icons/units/dark-warg-rider.png"),
    darkAeronaut: require("./icons/units/dark-aeronaut.png"),
    darkNecromancer: require("./icons/units/dark-necromancer.png"),
    darkAxeMaster: require("./icons/units/dark-axe-master.png"),
    darkCatapult: require("./icons/units/dark-catapult.png"),
    darkZombie: require("./icons/units/dark-zombie.png"),
    darkVenomspitter: require("./icons/units/dark-venomspitter.png"),
    darkDrill: require("./icons/units/dark-drill.png"),
    darkRocketeer: require("./icons/units/dark-rocketeer.png"),
    darkSchooner: require("./icons/units/dark-schooner.png"),
    darkGalleon: require("./icons/units/dark-galleon.png"),
    darkGrokk: require("./icons/heroes/dark-grokk.png"),
    darkJax: require("./icons/heroes/dark-jax.png"),
    darkEater: require("./icons/heroes/dark-eater.png"),
}

const formatTime = (seconds: number) => {
    const tenths = Math.round(seconds * 10)
    return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}${tenths % 10 ? `.${tenths % 10}` : ""}`
}
const formatTimeWithTenths = (seconds: number) => {
    const tenths = Math.round(seconds * 10)
    return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`
}
type TimelineEvent = ScheduledAction & { index: number }
type TimelineLane = { label: string; events: TimelineEvent[] }

function actionTimingTitle(action: ScheduledAction, globalDelay: number) {
    const { item, departureTime, commandTime, startTime, finishTime, workerReturnTime, workerReturnEndTime, blockedReason } = action
    const custom = hasCustomConstruction(item)
    const details = custom ? constructionDescription(item, globalDelay) : undefined
    if (commandTime === null || startTime === null || finishTime === null) {
        return [details, blockedReason].filter(Boolean).join("\n") || undefined
    }
    const command = `Command ${formatTime(commandTime)}`
    if (!isConstruction(item)) return `${command} · start ${formatTime(startTime)} · finish ${formatTime(finishTime)}`

    const timing = `${command} · Start ${formatTime(startTime)} · Finish ${formatTime(finishTime)}`
    if (!custom) return timing
    const departure = departureTime == null ? undefined : `Departure ${formatTime(departureTime)}`
    const returnTiming = item.construction?.useIdleWorker || workerReturnTime === null ? undefined
        : workerReturnEndTime != null && workerReturnEndTime < workerReturnTime
            ? `return interrupted ${formatTime(workerReturnEndTime)}`
            : `worker returns ${formatTime(workerReturnTime)}`
    return [details, [departure, timing, returnTiming].filter(Boolean).join(" · ")].join("\n")
}

function createTimelineLanes(plan: ScheduledAction[]): TimelineLane[] {
    const availableLanes = new Map<string, Array<{ availableAt: number; events: TimelineEvent[] }>>()
    plan.map((action, index) => ({ action, index })).sort((a, b) => timelineBounds(a.action).start - timelineBounds(b.action).start).forEach(({ action, index }) => {
        if (action.blocked || action.commandTime === null || (action.finishTime === null && action.item.kind !== "manual-worker-move")) {
            return
        }
        const group = isTimedEvent(action.item) ? "Scrolls and events"
            : isRecruitable(action.item) ? action.item.producer : "Construction"
        const lanes = availableLanes.get(group) ?? []
        let lane = lanes.find((candidate) => candidate.availableAt <= timelineBounds(action).start)
        if (!lane) {
            lane = { availableAt: 0, events: [] }
            lanes.push(lane)
        }
        lane.events.push({ ...action, index })
        lane.availableAt = timelineBounds(action).end
        availableLanes.set(group, lanes)
    })
    return Array.from(availableLanes).sort(([a], [b]) =>
        Number(a === "Scrolls and events") - Number(b === "Scrolls and events")).flatMap(([group, lanes]) =>
        lanes.map((lane, index) => ({
            label: lanes.length === 1 ? group : `${group} ${index + 1}`,
            events: lane.events,
        })),
    )
}

export default function App() {
    const { page, pageHref, navigate } = useSitePage()
    const [factionId, setFactionId] = useState<FactionId>(loadActiveFaction)
    useEffect(() => saveActiveFaction(factionId), [factionId])
    const [scrollDialogOpen, setScrollDialogOpen] = useState<ScrollId | null>(null)
    const [configuringConstruction, setConfiguringConstruction] = useState<PlannerItem | null>(null)
    const [workerEventDialogOpen, setWorkerEventDialogOpen] = useState<WorkerEventCommand["type"] | null>(null)
    const [manualWorkerMoveDialogOpen, setManualWorkerMoveDialogOpen] = useState<ManualWorkerMoveType | null>(null)
    const [woodReturnDialogOpen, setWoodReturnDialogOpen] = useState(false)
    const [goldMinerLimitDialogOpen, setGoldMinerLimitDialogOpen] = useState(false)
    const [unitKilledDialogOpen, setUnitKilledDialogOpen] = useState(false)
    const [wellDialogOpen, setWellDialogOpen] = useState<ManaWellEventType | null>(null)
    const [manaSpentDialogOpen, setManaSpentDialogOpen] = useState(false)
    const [resourcesCollectedDialogOpen, setResourcesCollectedDialogOpen] = useState(false)
    const [editingEventId, setEditingEventId] = useState<string | null>(null)
    const [confirmation, setConfirmation] = useState<{ type: "clear" } | { type: "delete-from"; item: PlannerItem } | null>(null)
    const [actionMenu, setActionMenu] = useState<({ item: PlannerItem } & (
        { source: "timeline"; anchor: HTMLButtonElement } | { source: "build-order"; anchor: HTMLLIElement }
    )) | null>(null)
    const closeActionMenu = useCallback(() => setActionMenu(null), [])
    const timelineScroll = useRef<HTMLDivElement>(null)
    const timelineEdit = useRef<{ item: PlannerItem & { orderId: string }; anchor: HTMLButtonElement } | null>(null)
    const nextOrderId = useRef(0)
    const withOrderIds = useCallback((items: PlannerItem[]) => items.map(item => "orderId" in item
        ? item as PlannerItem & { orderId: string }
        : { ...item, orderId: `action-${nextOrderId.current++}` }), [])
    const [initialDrafts] = useState(() => loadFactionDrafts(loadFactionProfiles()))
    useEffect(() => {
        for (const faction of ["light", "dark"] as const) {
            if (initialDrafts[faction].reset) discardFactionDraft(faction)
        }
    }, [initialDrafts])
    const [draftNotices, setDraftNotices] = useState(() => ({ light: !!initialDrafts.light.reset, dark: !!initialDrafts.dark.reset }))
    const draftNotice = useMemo<NotificationMessage | null>(() => draftNotices[factionId]
        ? { text: "Your previous draft could not be restored. Starting a new build.", kind: "warning" } : null, [draftNotices, factionId])
    const dismissDraftNotice = useCallback(() => setDraftNotices(current => ({ ...current, [factionId]: false })), [factionId])
    const [gameProfiles, updateGameProfiles] = useState(() => ({ light: initialDrafts.light.gameProfile, dark: initialDrafts.dark.gameProfile }))
    const [savedProfiles, setSavedProfiles] = useState(() => ({ light: loadSavedProfile("light"), dark: loadSavedProfile("dark") }))
    const [profileNotice, setProfileNotice] = useState<NotificationMessage | null>(null)
    const dismissProfileNotice = useCallback(() => setProfileNotice(null), [])
    const [buildOrders, updateBuildOrders] = useState(() => {
        const drafts = initialDrafts
        return { light: { ...drafts.light, items: withOrderIds(drafts.light.items) }, dark: { ...drafts.dark, items: withOrderIds(drafts.dark.items) } }
    })
    const activeDraft = buildOrders[factionId]
    const buildOrder = activeDraft.items
    useEffect(() => {
        if (actionMenu && !buildOrder.some(item => item === actionMenu.item)) closeActionMenu()
    }, [buildOrder, actionMenu, closeActionMenu])
    const editingEvent = buildOrder.find(item => item.orderId === editingEventId)
    const constructionDialogItem = editingEvent && isConstruction(editingEvent) ? editingEvent : configuringConstruction
    useEffect(() => {
        if (editingEventId || !timelineEdit.current) return
        const { item, anchor } = timelineEdit.current
        timelineEdit.current = null
        const updated = buildOrder.find(entry => entry.orderId === item.orderId)
        const button = Array.from(timelineScroll.current?.querySelectorAll<HTMLButtonElement>("button[data-order-id]") ?? [])
            .find(element => element.dataset.orderId === item.orderId)
        if (updated && updated !== item) {
            button?.scrollIntoView({ block: "nearest", inline: "center" })
        }
        const focusTarget = button ?? (anchor.isConnected ? anchor : null)
        // Backdrop mouse-down can clear focus after React closes the dialog.
        const frame = requestAnimationFrame(() => focusTarget?.focus({ preventScroll: true }))
        return () => cancelAnimationFrame(frame)
    }, [buildOrder, editingEventId])
    const opening = activeDraft.opening
    const initialOrders = useRef(buildOrders)
    useEffect(() => {
        const changed = (["light", "dark"] as const).filter(faction =>
            buildOrders[faction] !== initialOrders.current[faction] || gameProfiles[faction] !== initialDrafts[faction].gameProfile)
        if (changed.length) saveFactionDrafts(buildOrders, gameProfiles, changed)
    }, [buildOrders, gameProfiles, initialDrafts])
    const [actionNotice, setActionNotice] = useState<NotificationMessage | null>(null)
    const dismissActionNotice = useCallback(() => setActionNotice(null), [])
    const gameProfile = gameProfiles[factionId]
    const { shell, pending, showSpinner, error: updateError, dismissError: dismissUpdateError, calculate } = useBuildOrderUpdate()
    const [calculated, setCalculated] = useState<{ draft: BuildDraft; profile: GameProfile; result: SimulationResult }>()
    const updateDraft = useCallback((target: FactionId, draft: BuildDraft, profile: GameProfile, onSuccess?: (result: SimulationResult) => void) => {
        const economy = economyFromProfile(profile, draft.opening)
        const initialFood = (economy.goldWorkers + economy.woodWorkers) * 2
        const accepted = calculate([draft.items, economy, initialFood, profile.player.baseFoodLimit, economy.foodPerFarm, factions[target].startingTownHall], result => {
            // Both views share action objects. Restore the original item for
            // each input row so editing and reordering retain row identity.
            result.plan.forEach((action, index) => { action.item = draft.items[index] })
            setCalculated({ draft, profile, result })
            updateBuildOrders(current => current[target] === draft ? current : { ...current, [target]: draft })
            onSuccess?.(result)
        })
        if (accepted) {
            closeActionMenu()
            setConfirmation(null)
        }
        return accepted
    }, [calculate, closeActionMenu])
    const setBuildOrder = (update: SetStateAction<PlannerItem[]>, onSuccess?: () => void) => {
        const items = typeof update === "function" ? update(buildOrder) : update
        if (items === buildOrder) return
        if (items.length > MAX_PLAN_ACTIONS) {
            setActionNotice({ text: ACTION_LIMIT_MESSAGE, kind: "error" })
            return
        }
        setActionNotice(null)
        // Additions append the chosen action after any automatic prerequisites.
        const addedIndex = items.length > buildOrder.length ? items.length - 1 : -1
        updateDraft(factionId, { opening, items: withOrderIds(items) }, gameProfile, result => {
            const added = result.plan[addedIndex]
            if (added?.blocked && added.blockedReason) {
                const name = added.item.name
                const reason = added.blockedReason
                const text = reason.startsWith(name) ? reason : `${name} — ${reason}`
                setActionNotice({ text, kind: "error" })
            }
            onSuccess?.()
        })
    }
    const [dependencyError, setDependencyError] = useState<string | null>(null)
    const setOpeningGoldWorkers = useCallback((goldWorkers: number) => {
        if (opening.goldWorkers === goldWorkers) return
        updateDraft(factionId, { opening: { type: "allocate-workers", goldWorkers }, items: buildOrder }, gameProfile, () => setHoverTime(null))
    }, [buildOrder, factionId, gameProfile, opening.goldWorkers, updateDraft])
    const setGameProfile = useCallback((profile: GameProfile) => {
        updateGameProfiles(current => ({ ...current, [factionId]: profile }))
    }, [factionId])
    const savePersonalProfile = () => {
        try {
            saveProfile(factionId, gameProfile)
            setSavedProfiles(current => ({ ...current, [factionId]: gameProfile }))
            setProfileNotice({ text: `${factions[factionId].name} profile saved.`, kind: "success" })
        } catch {
            setProfileNotice({ text: "Could not save the profile. Browser storage may be unavailable or full.", kind: "error" })
        }
    }
    const loadPersonalProfile = () => {
        const profile = loadSavedProfile(factionId)
        if (!profile) {
            setSavedProfiles(current => ({ ...current, [factionId]: null }))
            setProfileNotice({ text: "No saved profile is available for this faction.", kind: "error" })
            return
        }
        setGameProfile(profile)
        setProfileNotice({ text: `${factions[factionId].name} saved profile loaded. Timings recalculated.`, kind: "success" })
    }
    const economy = useMemo(() => economyFromProfile(gameProfile, opening), [gameProfile, opening])
    const openingSlider = useRef<HTMLInputElement>(null)
    useLayoutEffect(() => {
        const slider = openingSlider.current
        if (!slider) return
        slider.value = String(economy.goldWorkers)
        const commitAllocation = () => {
            const value = slider.valueAsNumber
            slider.value = String(economy.goldWorkers)
            if (Number.isFinite(value)) setOpeningGoldWorkers(Math.min(4, Math.max(1, Math.round(value))))
        }
        // React's range onChange fires for every movement. The native change
        // event commits on pointer release and on each keyboard adjustment.
        slider.addEventListener("change", commitAllocation)
        return () => slider.removeEventListener("change", commitAllocation)
    }, [economy.goldWorkers, setOpeningGoldWorkers, page])
    const { baseFoodLimit } = gameProfile.player
    const { foodPerFarm } = economy
    const faction = factions[factionId]
    const workerName = faction.workerName.toLowerCase()
    const additionError = buildOrder.length >= MAX_PLAN_ACTIONS ? ACTION_LIMIT_MESSAGE : null
    const addCatalogItem = (item: PlannerItem) => {
        setDependencyError(null)
        if (additionError) { setActionNotice({ text: additionError, kind: "error" }); return }
        try { setBuildOrder(buildOrderWithDependencies(faction, buildOrder, item)) }
        catch (error) {
            const message = (error as Error).message
            if (item.kind === "upgrade") setActionNotice({ text: message, kind: "error" })
            else {
                setActionNotice(null)
                setDependencyError(message)
            }
        }
    }
    const initialWorkerCount = economy.goldWorkers + economy.woodWorkers
    const initialFoodUsed = initialWorkerCount * 2
    const validateSimulatedEvent = useCallback((item: PlannerItem) => {
        const proposed = editingEvent?.kind === item.kind
            ? buildOrder.map(entry => entry === editingEvent ? item : entry) : [...buildOrder, item]
        if (proposed.length > MAX_PLAN_ACTIONS) return ACTION_LIMIT_MESSAGE
        if (item.kind === "mana-spent") {
            const collision = manaSpentCollision(proposed)
            if (collision) return collision
        }
        return simulateBuildOrder(proposed, economy, initialFoodUsed, baseFoodLimit, foodPerFarm, faction.startingTownHall)
            .plan.find(action => action.item === item)?.blockedReason ?? null
    }, [baseFoodLimit, buildOrder, economy, editingEvent, faction.startingTownHall, foodPerFarm, initialFoodUsed])
    const validateManaSpent = useCallback((command: ManaSpentCommand) => validateSimulatedEvent(createManaSpentAction(command, factionId)),
        [factionId, validateSimulatedEvent])
    const [hoverTime, setHoverTime] = useState<number | null>(null)
    const reorderActions = ({ source, destination }: DropResult) => {
        if (!destination || source.index === destination.index) return
        const sourceAction = displayPlan[source.index]
        if (sourceAction.item.kind === "wood-return") {
            const target = displayPlan[destination.index]
            if (!isTimedEvent(target.item) || target.commandTime !== sourceAction.commandTime) return
        } else if (isTimedEvent(sourceAction.item)) return
        setBuildOrder(current => {
            const reordered = [...current]
            const sourceIndex = current.indexOf(displayPlan[source.index].item as typeof current[number])
            const destinationIndex = current.indexOf(displayPlan[destination.index].item as typeof current[number])
            if (sourceIndex < 0 || destinationIndex < 0) return current
            const [moved] = reordered.splice(sourceIndex, 1)
            reordered.splice(destinationIndex, 0, moved)
            return reordered
        })
        setDependencyError(null)
        setHoverTime(null)
    }
    const deferredImport = useRef<() => void>()
    const applyImport = useCallback((result: ReturnType<typeof parseBuildOrder>, onSuccess: () => void) => {
        const { faction, opening, buildOrder, gameProfile } = result
        const draft = { opening, items: withOrderIds(buildOrder) }
        const apply = () => updateDraft(faction, draft, gameProfile, () => {
            setFactionId(faction)
            updateGameProfiles(current => ({ ...current, [faction]: gameProfile }))
            setActionNotice(null)
            setDependencyError(null)
            setHoverTime(null)
            onSuccess()
        })
        // A file read or hash change can finish validation during another
        // update. Keep the latest replacement ready until the planner unlocks.
        deferredImport.current = apply() ? undefined : apply
    }, [updateDraft, withOrderIds])
    useEffect(() => {
        if (pending) return
        const apply = deferredImport.current
        deferredImport.current = undefined
        apply?.()
    }, [pending])
    const applyTemplate = (draft: BuildDraft, onSuccess: () => void) => {
        updateDraft(factionId, { ...draft, items: withOrderIds(draft.items) }, gameProfile, () => {
            setActionNotice(null)
            setDependencyError(null)
            setHoverTime(null)
            setEditingEventId(null)
            onSuccess()
        })
    }
    const removeAction = (item: PlannerItem) => {
        setDependencyError(null)
        setBuildOrder(current => current.filter(entry => entry !== item))
    }
    const defaultGoldWorkers = Math.min(4, initialWorkerCount)
    const clearBuildOrder = () => {
        updateDraft(factionId, { items: [], opening: { type: "allocate-workers", goldWorkers: defaultGoldWorkers } }, gameProfile, () => {
            setActionNotice(null)
            setHoverTime(null)
            setDependencyError(null)
        })
    }
    const previousSimulation = useRef<ReturnType<typeof simulateBuildOrder>>()
    const scheduled = useMemo(
        () =>
            calculated?.draft === activeDraft && calculated.profile === gameProfile ? calculated.result : simulateBuildOrder(
                buildOrder,
                economy,
                initialFoodUsed,
                baseFoodLimit,
                foodPerFarm,
                faction.startingTownHall,
                { previous: previousSimulation.current },
            ),
        [activeDraft, baseFoodLimit, buildOrder, calculated, economy, faction.startingTownHall, foodPerFarm, gameProfile, initialFoodUsed],
    )
    useEffect(() => { previousSimulation.current = scheduled }, [scheduled])
    const deliveries = scheduled.deliveries
    const plan = scheduled.plan
    const scrollTargetOptions = legionsCallTargetOptions(plan, faction.items.find(item => item.name === faction.startingTownHall)!)
    const scrollTargetsAt = (time: number) => Array.from(new Map(productionBuildingsAt(plan,
        faction.items.find(item => item.name === faction.startingTownHall)!, faction.items, time)
        .map(({ item }) => [item.id, item])).values())
    const scrollTimes = plan.filter(action => action.item.kind === "scroll" || (action.item.kind === "mana-spent" && !action.blocked)).map(action => action.commandTime!)
    const scrollCollision = (commandTime: number, selected?: PlannerItem) => manaSpentCollision([
        ...buildOrder.filter(item => item !== selected),
        createScrollAction({ type: "use-scroll", scrollId: "gold-rush", commandTime }, "light"),
    ])
    const minimumScrollTime = scrollTimes.length ? Math.max(...scrollTimes) + scrollCooldown(economy) + economy.orderDelay : 0
    const automaticScrollTime = earliestScrollTime(economy, plan, minimumScrollTime, scrollDialogOpen ?? "gold-rush")
    const displayPlan = buildOrder.some(isTimedEvent) ? scheduled.orderedPlan : plan
    const firstAction = displayPlan[0]
    const openingGoldLimitWarning = firstAction?.item.kind === "limit-gold-miners" &&
        firstAction.commandTime === 0 && firstAction.item.goldLimit < economy.goldWorkers
    const goldLimitBeingEdited = editingEvent?.kind === "limit-gold-miners" ? editingEvent : undefined
    const goldLimitEditIndex = goldLimitBeingEdited ? buildOrder.indexOf(goldLimitBeingEdited) : buildOrder.length
    const goldAssignmentsBeforeLimit = (time: number) => {
        const basePlan = goldLimitBeingEdited && goldLimitBeingEdited.commandTime < time
            ? simulateBuildOrder(buildOrder.filter(item => item !== goldLimitBeingEdited), economy,
                initialFoodUsed, baseFoodLimit, foodPerFarm, faction.startingTownHall).plan
            : plan
        return projectedGoldAssignmentsBefore(economy, basePlan, time)
    }
    const menuRowIndex = actionMenu?.source === "build-order" ? displayPlan.findIndex(({ item }) => item === actionMenu.item) : -1
    const deleteFromIndex = confirmation?.type === "delete-from" ? displayPlan.findIndex(({ item }) => item === confirmation.item) : -1
    const deleteFromHere = () => {
        const removed = new Set(displayPlan.slice(deleteFromIndex).map(({ item }) => item))
        setDependencyError(null)
        setBuildOrder(current => current.filter(item => !removed.has(item)))
    }
    const defaultEventTime = Math.min(MAX_COMMAND_SECONDS, Math.ceil(Math.max(0, ...plan.filter(action => !action.blocked).map(action => action.commandTime ?? 0)) + 1))
    const spending = useMemo(() => plan.flatMap(({ cost, commandTime }) =>
        commandTime === null ? [] : [{ time: commandTime, gold: -cost.gold, wood: -cost.wood }],
    ), [plan])
    const endTime = timelineEnd(plan)
    const samples = useMemo(
        () =>
            Array.from({ length: Math.min(MAX_TIMELINE_SAMPLES, Math.ceil(endTime / 5) + 1) }, (_, index) =>
                resourceAt(economy, deliveries, spending, Math.min(endTime, index * 5)),
            ),
        [deliveries, economy, endTime, spending],
    )
    const totalGold = Math.max(...samples.map(({ gold }) => gold), 1),
        totalWood = Math.max(...samples.map(({ wood }) => wood), 1)
    const foodSamples = useMemo(
        () =>
            Array.from(new Set([
                ...samples.map(({ time }) => time),
                ...plan.flatMap(({ commandTime, finishTime }) => [commandTime, finishTime].filter((time): time is number => time !== null)),
            ])).sort((a, b) => a - b).map(time => {
                const completed = plan.filter(({ item, finishTime }) => finishTime !== null && finishTime <= time)
                const units = foodUsedAt(plan, initialFoodUsed, time)
                const farms = completed.filter(({ item }) => item.id === "farm" || item.id === "pigsty").length
                return { time, used: units, limit: baseFoodLimit + farms * foodPerFarm }
            }),
        [baseFoodLimit, foodPerFarm, initialFoodUsed, plan, samples],
    )
    const latestCommand = [...scheduled.orderedPlan].reverse().find(({ commandTime }) => commandTime !== null)
    const latestCommandTime = latestCommand?.commandTime ?? null
    const inspectedTime = hoverTime ?? latestCommandTime ?? endTime
    const inspectedResources = resourceAt(economy, deliveries, spending, inspectedTime)
    const manaSampleTimes = Array.from(new Set([
        ...samples.map(({ time }) => time),
        ...plan.flatMap(({ item, finishTime }) => item.id === "tower-of-mana" && finishTime !== null ? [finishTime] : []),
        ...plan.flatMap(({ item, commandTime }) => (item.kind === "scroll" || item.kind === "mana-spent" || item.kind === "mana-well") && commandTime !== null ? [commandTime] : []),
    ])).sort((a, b) => a - b)
    const manaSamples = manaSampleTimes.map(time => manaAt(economy, plan, time))
    const inspectedMana = manaAt(economy, plan, inspectedTime)
    const latestMana = latestCommandTime === null ? null : manaAt(economy, plan, latestCommandTime)
    const inspectedFood = foodUsedAt(plan, initialFoodUsed, inspectedTime)
    const inspectedLimit =
        baseFoodLimit +
        plan.filter(
            ({ item, finishTime }) =>
                (item.id === "farm" || item.id === "pigsty") && finishTime !== null && finishTime <= inspectedTime,
        ).length *
            foodPerFarm
    const tooltip = (
        <>
            <div>{formatTimeWithTenths(inspectedTime)}</div>
            <div>Gold: {Math.round(inspectedResources.gold)}</div>
            <div>Wood: {Math.round(inspectedResources.wood)}</div>
            <div>Mana: {Math.floor(inspectedMana.mana)}/{inspectedMana.limit}</div>
            <div>
                Food: {inspectedFood}/{inspectedLimit}
            </div>
        </>
    )
    const timelineLanes = useMemo(() => createTimelineLanes(displayPlan), [displayPlan])
    const blockedActions = displayPlan.map((action, index) => ({ ...action, index })).filter(({ blocked }) => blocked)
    const timelineWidth = `${Math.max(100, (endTime / TIMELINE_WINDOW_SECONDS) * 100)}%`
    const timelineTicks = Array.from({ length: Math.floor(endTime / 20) + 1 }, (_, index) => index * 20)
    const latestResources =
        latestCommandTime === null ? null : resourceAt(economy, deliveries, spending, latestCommandTime)
    const latestFoodUsed =
        latestCommandTime === null
            ? null
            : foodUsedAt(plan, initialFoodUsed, latestCommandTime)
    const latestFoodLimit =
        latestCommandTime === null
            ? null
            : baseFoodLimit +
              plan.filter(
                  ({ item, finishTime }) =>
                      (item.id === "farm" || item.id === "pigsty") &&
                      finishTime !== null &&
                      finishTime <= latestCommandTime,
              ).length *
                  foodPerFarm
    const latestWorkers =
        latestCommandTime === null ? null : workerAllocationAt(economy, plan, latestCommandTime)
    return (
        <>
        <div className="sc2-shell" ref={shell} aria-busy={pending}>
            <header className="topbar">
                <div>
                    <img className="brand-logo" src={warLegendsLogo} alt="" />
                    <strong>
                        <span className="brand-title-full">War Legends Build Order Planner</span>
                        <span className="brand-title-mobile">WL Planner</span>
                    </strong>
                </div>
                <nav aria-label="Main navigation">
                    <a href={pageHref("planner")} onClick={navigate} aria-current={page === "planner" ? "page" : undefined}>Planner</a>
                    <a href={pageHref("useful-links")} onClick={navigate} aria-current={page === "useful-links" ? "page" : undefined}>Useful links</a>
                    <BuildOrderFiles hidden={page !== "planner"} faction={factionId} profile={gameProfile} plan={plan} opening={opening} onImport={applyImport} onSelectTemplate={applyTemplate} />
                </nav>
            </header>
            <Notification notice={draftNotice} onDismiss={dismissDraftNotice} />
            <Notification notice={actionNotice} onDismiss={dismissActionNotice} />
            <div className="build-order-update-error">
                <Notification notice={updateError ? { text: updateError, kind: "error" } : null} onDismiss={dismissUpdateError} />
            </div>
            {page === "useful-links" && <main><UsefulLinks /></main>}
            {page === "planner" && <main>
                <div className="workspace">
                    <section className="title-row">
                        <div className="factions">
                            {(Object.values(factions) as Faction[]).map((entry) => (
                                <button
                                    key={entry.id}
                                    className={entry.id === factionId ? "selected" : ""}
                                    onClick={() => {
                                        if (entry.id === factionId) return
                                        updateDraft(entry.id, buildOrders[entry.id], gameProfiles[entry.id], () => {
                                            setFactionId(entry.id)
                                            setDependencyError(null)
                                            setHoverTime(null)
                                        })
                                    }}
                                >
                                    {entry.name}
                                </button>
                            ))}
                        </div>
                    </section>
                    <section className="planner-area">
                        <section className="action-panel panel" aria-label="Actions">
                            <div className="panel-title"><h2>Actions</h2></div>
                            <div className="action-groups">
                                {dependencyError && <p role="alert">{dependencyError}</p>}
                                {(["building", "unit", "hero", "upgrade"] as ItemKind[]).map((kind) => (
                                    <section key={kind} aria-label={kind === "hero" ? "heroes" : `${kind}s`}>
                                        {kind === "upgrade" ? <UpgradeCards key={faction.id} faction={faction} buildOrder={buildOrder} iconSources={iconSources} portalContainer={shell}
                                            onAdd={addCatalogItem} onConfigure={item => { setDependencyError(null); setConfiguringConstruction(item) }} /> : <div className={`action-grid${kind === "hero" ? ` hero-scroll-grid${factionId === "dark" ? " dark-events-grid" : ""}` : ""}`}>
                                            {(kind === "building" ? orderedBuildings(faction) : faction.items.filter(item => item.kind === kind))
                                                .map((item) => {
                                                    const cost = itemCost(item, buildOrder, faction.startingTownHall)
                                                    const showFood = isRecruitable(item)
                                                    const duration = Number(actionDuration(item, economy).toFixed(2))
                                                    return (
                                                        <button
                                                            className="action"
                                                            key={item.id}
                                                            aria-label={`${item.name} ${cost.gold} gold · ${cost.wood} wood${showFood ? ` · ${item.food} food` : ""} · ${duration}s`}
                                                            title={`${item.name}\nGold: ${cost.gold}\nWood: ${cost.wood}${showFood ? `\nFood: ${item.food}` : ""}\nTime: ${duration}s`}
                                                            onContextMenu={item.kind === "building" ? event => {
                                                                event.preventDefault(); setDependencyError(null); setConfiguringConstruction(item)
                                                            } : undefined}
                                                            onClick={() => addCatalogItem(item)}
                                                        >
                                                            <img src={iconSources[item.icon]} alt="" />
                                                            <small>
                                                                <span className="action-stat">{cost.gold}/{cost.wood}{showFood ? `/${item.food}` : ""}</span>
                                                            </small>
                                                        </button>
                                                    )
                                                })}
                                            {kind === "hero" && <>
                                                <span className="scroll-card-delimiter" aria-hidden="true" />
                                                {(Object.keys(SCROLLS) as ScrollId[]).filter(id => SCROLLS[id].faction === factionId).map(scrollId => {
                                                    const scroll = scrollEffect(scrollId, gameProfile.player)
                                                    return <button key={scrollId} className="action scroll-card"
                                                        aria-label={`${scroll.name} ${scroll.manaCost} mana · ${scroll.duration}s`}
                                                        title={scroll.description} onClick={() => setScrollDialogOpen(scrollId)}>
                                                        <img src={iconSources[scroll.icon]} alt="" />
                                                        <small><span className="action-stat">{scroll.manaCost} mana</span></small>
                                                    </button>
                                                })}
                                            </>}
                                            {kind === "hero" && <>
                                                <span className="scroll-card-delimiter" aria-hidden="true" />
                                                <button className="action resource-card" aria-label="Resources collected" title="Adjust gold and wood instantly at a chosen timestamp"
                                                    onClick={() => setResourcesCollectedDialogOpen(true)}>
                                                    <span className="action-name">Resources collected</span>
                                                    <img src={iconSources.resourcesCollected} alt="" />
                                                </button>
                                                <button className="action resource-card" aria-label="Mana spent" title="Spend mana instantly and start the shared scroll cooldown"
                                                    onClick={() => setManaSpentDialogOpen(true)}>
                                                    <span className="action-name">Mana spent</span>
                                                    <img src={iconSources[factionId === "light" ? "lightManaSpent" : "darkManaSpent"]} alt="" />
                                                </button>
                                                <button className="action resource-card" aria-label="Unit is killed" title="Record a worker, unit or hero being killed at a chosen timestamp"
                                                    onClick={() => setUnitKilledDialogOpen(true)}>
                                                    <span className="action-name">Unit is killed</span>
                                                    <img src={iconSources[factionId === "light" ? "lightUnitIsKilled" : "darkUnitIsKilled"]} alt="" />
                                                </button>
                                                <button className="action resource-card" aria-label={WOOD_RETURN_NAME} title="Send one gatherer back with a partial load of wood"
                                                    onClick={() => setWoodReturnDialogOpen(true)}>
                                                    <span className="action-name">{WOOD_RETURN_NAME}</span>
                                                    <img src={iconSources[WOOD_RETURN_ICON]} alt="" />
                                                </button>
                                                <EventDropdown key={`point-${factionId}`} name="Control point events"
                                                    icon={pointCapturedLost} portalContainer={shell}
                                                    options={(["mana-well-is-captured", "mana-well-is-lost"] as const).map(type => ({
                                                        name: MANA_WELL_EVENTS[type].name,
                                                        icon: iconSources[MANA_WELL_EVENTS[type].icon],
                                                        select: () => setWellDialogOpen(type),
                                                    }))} />
                                                <EventDropdown key={`worker-events-${factionId}`} name={`${faction.workerName} events`}
                                                    icon={iconSources[factionId === "light" ? "lightWorker" : "darkSlave"]}
                                                    portalContainer={shell} options={[
                                                        ...(["move-gold-miner-to-wood", "move-wood-gatherer-to-gold"] as const).map(type => {
                                                            const { source, destination, icon } = manualWorkerMoveIdentities[type]
                                                            return { name: `Move from ${source} to ${destination}`, icon: plannerIconSource(icon, factionId), select: () => setManualWorkerMoveDialogOpen(type) }
                                                        }),
                                                        ...(["make-idle", "make-active"] as const).map(type => {
                                                            const { name, icon } = workerEventIdentity(type, factionId)
                                                            return {
                                                                name: type === "make-active" ? `Activate ${workerName}` : name,
                                                                icon: iconSources[icon],
                                                                select: () => setWorkerEventDialogOpen(type),
                                                            }
                                                        }),
                                                        {
                                                            name: GOLD_MINER_LIMIT_NAME,
                                                            icon: plannerIconSource("limitGoldMiners", factionId),
                                                            select: () => setGoldMinerLimitDialogOpen(true),
                                                        },
                                                    ]} />
                                            </>}
                                        </div>}
                                    </section>
                                ))}
                            </div>
                        </section>
                        <section className="timeline panel">
                            <div className="panel-title">
                                <div className="timeline-title">
                                    <h2>Timeline</h2>
                                    <TimelineHelp />
                                </div>
                            </div>
                            <div className="timeline-grid">
                                <div className="timeline-fixed timeline-legend">
                                    <div className="resource-legend">
                                        <ResourceLegendRow name="Gold" tone="gold" value={inspectedResources.gold} />
                                        <ResourceLegendRow name="Wood" tone="wood" value={inspectedResources.wood} />
                                        <ResourceLegendRow name="Mana" tone="mana" value={Math.floor(inspectedMana.mana)} limit={inspectedMana.limit} />
                                        <ResourceLegendRow name="Food" tone="food" value={inspectedFood} limit={inspectedLimit} />
                                    </div>
                                    <div className="time-scale-spacer" />
                                    {timelineLanes.map((lane) => (
                                        <div className="queue-label" key={lane.label}>{lane.label}</div>
                                    ))}
                                </div>
                                <div className="timeline-scroll" ref={timelineScroll}>
                                    <div className="timeline-canvas" style={{ width: timelineWidth }}>
                                    <ResourceRow
                                        endTime={endTime}
                                        hoverTime={hoverTime}
                                        onHover={setHoverTime}
                                        tooltip={tooltip}
                                        name="Gold and wood"
                                        chartClass="gold-wood-chart"
                                        showLatestTimestamp
                                        latestCommandTime={latestCommandTime}
                                        maximum={Math.max(totalGold, totalWood)}
                                        series={[
                                            { tone: "gold", values: samples.map(({ gold }) => gold), sampleTimes: samples.map(({ time }) => time) },
                                            { tone: "wood", values: samples.map(({ wood }) => wood), sampleTimes: samples.map(({ time }) => time) },
                                        ]}
                                    />
                                    <ResourceRow
                                        endTime={endTime}
                                        hoverTime={hoverTime}
                                        onHover={setHoverTime}
                                        tooltip={tooltip}
                                        name="Food and mana"
                                        chartClass="food-mana-chart"
                                        latestCommandTime={latestCommandTime}
                                        maximum={Math.max(...foodSamples.map(({ limit, used }) => Math.max(limit, used)), ...manaSamples.map(({ limit }) => limit), 1)}
                                        series={[
                                            { tone: "food", capacity: true, step: true, values: foodSamples.map(({ limit }) => limit), sampleTimes: foodSamples.map(({ time }) => time) },
                                            { tone: "mana", capacity: true, step: true, values: manaSamples.map(({ limit }) => limit), sampleTimes: manaSampleTimes },
                                            { tone: "food", step: true, values: foodSamples.map(({ used }) => used), sampleTimes: foodSamples.map(({ time }) => time) },
                                            { tone: "mana", values: manaSamples.map(({ mana }) => Math.floor(mana)), sampleTimes: manaSampleTimes },
                                        ]}
                                    />
                                    <div className="time-scale">
                                        {timelineTicks.map((time) => (
                                            <span key={time} style={{ left: `${(time / endTime) * 100}%` }}>
                                                {formatTime(time)}
                                            </span>
                                        ))}
                                    </div>
                                    <div className="queue-lanes">
                                        {timelineLanes.map((lane) => (
                                            <div className="queue-track" key={lane.label}>
                                                    {lane.events.map(
                                                        (action) => {
                                                            const { item, index } = action
                                                            const bounds = timelineBounds(action)
                                                            const title = actionTimingTitle(action, economy.constructionStartDelay)
                                                            const phaseDescriptionId = isConstruction(item) ? `construction-phases-${index}` : undefined
                                                            const menuOpen = actionMenu?.source === "timeline" && actionMenu.item === item
                                                            const toggleMenu = (anchor: HTMLButtonElement) => setActionMenu(menuOpen ? null : { source: "timeline", item, anchor })
                                                            return <button
                                                                className={`event ${item.kind}${isConstruction(item) ? " construction-event" : ""}${item.kind === "hero" ? " unit" : ""}${isTimedEvent(item) ? " timed-event" : ""}`}
                                                                key={`${item.id}-${index}`}
                                                                style={{ left: `${(bounds.start / endTime) * 100}%`, width: `${((bounds.end - bounds.start) / endTime) * 100}%` }}
                                                                title={title}
                                                                aria-label={isConstruction(item) ? item.name : undefined}
                                                                aria-describedby={phaseDescriptionId}
                                                                aria-haspopup="menu"
                                                                data-order-id={(item as typeof buildOrder[number]).orderId}
                                                                aria-expanded={menuOpen}
                                                                aria-controls={menuOpen ? "planner-action-menu" : undefined}
                                                                onClick={event => toggleMenu(event.currentTarget)}
                                                                onContextMenu={event => { event.preventDefault(); toggleMenu(event.currentTarget) }}
                                                            >
                                                                {phaseDescriptionId ? <ConstructionPhases action={action} icon={iconSources[item.icon]} descriptionId={phaseDescriptionId} timing={title} /> : <><img src={plannerIconSource(item.icon, factionId)} alt="" /><span>{item.name}</span></>}
                                                            </button>
                                                        },
                                                    )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                </div>
                            </div>
                            {blockedActions.length > 0 && <section className="blocked-actions" aria-label="Blocked actions">
                                <h3>{blockedActions.length} blocked {blockedActions.length === 1 ? "action" : "actions"}</h3>
                                {blockedActions.map(({ item, index, blockedReason }) => (
                                    <div className="blocked-event" key={`${item.id}-${index}`}>
                                        <img src={plannerIconSource(item.icon, factionId)} alt="" />
                                        <div><b>#{index + 1} {item.name} — Blocked</b><p>{blockedReason}</p></div>
                                    </div>
                                ))}
                            </section>}
                        </section>
                        <section className="economy panel">
                            <div className="panel-title">
                                <h2>Resource collection</h2>
                                <span>Editable game profile</span>
                            </div>
                            <Notification notice={profileNotice} onDismiss={dismissProfileNotice} />
                            <GameProfileEditor faction={factionId} profile={gameProfile} onChange={setGameProfile}
                                onSave={savePersonalProfile} onLoad={loadPersonalProfile} hasSavedProfile={savedProfiles[factionId] !== null}>
                            <div className="economy-grid">
                                <div className="worker-state">
                                    <b>{initialWorkerCount}</b>
                                    <span>
                                        initial workers · {initialFoodUsed} food
                                    </span>
                                </div>
                            </div>
                            </GameProfileEditor>
                        </section>
                    </section>
                    <aside className="order panel">
                        <div className="panel-title">
                            <h2>Build order</h2>
                            <button className="clear" onClick={() => setConfirmation({ type: "clear" })} disabled={!buildOrder.length && opening.goldWorkers === defaultGoldWorkers}>
                                Clear
                            </button>
                        </div>
                        <section className="opening-action" aria-label={`Opening ${workerName} allocation`}>
                            <div className="worker-allocation">
                                <label htmlFor="initial-worker-allocation">Initial {workerName} allocation ({initialWorkerCount} {workerName}s)</label>
                                <input ref={openingSlider} id="initial-worker-allocation" type="range" min={1} max={4} step={1}
                                    aria-label="Initial gold miners"
                                    aria-valuetext={`${economy.goldWorkers} gold miners, ${economy.woodWorkers} wood gatherers`}
                                    defaultValue={economy.goldWorkers} />
                                <p className="initial-allocation">Initial gold miners: {economy.goldWorkers} · Initial wood gatherers: {economy.woodWorkers}</p>
                                {openingGoldLimitWarning && <p className="opening-gold-limit-warning">{OPENING_GOLD_LIMIT_WARNING}</p>}
                            </div>
                        </section>
                        {!buildOrder.length ? (
                            <p className="empty">Choose actions from the panel above the timeline.</p>
                        ) : (
                            <DragDropContext onDragStart={closeActionMenu} onDragEnd={reorderActions}>
                            <Droppable droppableId="build-order">
                            {provided => <ol className="sortable-order" ref={provided.innerRef} {...provided.droppableProps}>
                                {displayPlan.map((action, index) => {
                                    const { item, commandTime, finishTime, blocked, blockedReason, manualMove, woodReturn } = action
                                    const draggable = !isTimedEvent(item) || item.kind === "wood-return"
                                    const keyboardEditable = isConstruction(item) || item.kind === "wood-return"
                                    let timing = blockedReason
                                    if ((manualMove || woodReturn) && commandTime !== null) timing = `Command ${formatDuration(commandTime)}`
                                    else if (!blocked && commandTime !== null) {
                                        timing = finishTime !== null && finishTime > commandTime
                                            ? `${formatTimeWithTenths(commandTime)} - ${formatTimeWithTenths(finishTime)}`
                                            : `Command ${formatTime(commandTime)}`
                                    }
                                    return <Draggable key={(item as typeof buildOrder[number]).orderId} draggableId={(item as typeof buildOrder[number]).orderId} index={index} isDragDisabled={!draggable} disableInteractiveElementBlocking>
                                    {(drag, snapshot) => <li ref={drag.innerRef} {...drag.draggableProps} className={[blocked && "order-blocked", snapshot.isDragging && "order-dragging", isTimedEvent(item) && "order-timed-event", hasCustomConstruction(item) && "order-custom-construction"].filter(Boolean).join(" ") || undefined} title={actionTimingTitle(action, economy.constructionStartDelay)}
                                        tabIndex={keyboardEditable ? 0 : -1}
                                        onContextMenu={event => {
                                            event.preventDefault()
                                            setActionMenu({ source: "build-order", item, anchor: event.currentTarget })
                                        }}
                                        onKeyDown={event => { if (keyboardEditable && event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setEditingEventId((item as typeof buildOrder[number]).orderId) } }}
                                        onClick={isTimedEvent(item) || isConstruction(item) ? () => {
                                            closeActionMenu()
                                            setDependencyError(null)
                                            setEditingEventId((item as typeof buildOrder[number]).orderId)
                                        } : undefined}>
                                        {!draggable ? <button className="scroll-order-marker" aria-label={`Change ${item.name} timestamp, action ${index + 1}`} title="Click to change timestamp">◷</button>
                                            : <button className="order-drag-handle" {...drag.dragHandleProps} onClick={event => event.stopPropagation()} aria-label={`Reorder ${item.name}, action ${index + 1}`} title="Drag to reorder; or press Space, arrow keys, then Space to drop">⠿</button>}
                                        <span className="order-number">{index + 1}</span>
                                        <img src={plannerIconSource(item.icon, factionId)} alt="" />
                                        <div>
                                            <b>{item.name}{item.kind === "worker-event" && item.workerEvent === "make-idle" && item.count > 1 ? ` (${item.count})` : ""}</b>
                                            {isScrollAction(item) && item.targetItemId && <small>Target: {faction.items.find(target => target.id === item.targetItemId)?.name}</small>}
                                            {item.kind === "worker-event" && item.workerEvent === "make-active" && <small>{item.count} workers · {item.travelDuration}s travel</small>}
                                            {item.kind === "limit-gold-miners" && <small>Limit {item.goldLimit}</small>}
                                            {item.kind === "manual-worker-move" && manualMove &&
                                                <small>{manualMove.completed} of {item.count} moved{manualMove.endTime === null ? " · Waiting" : ""}</small>}
                                            {item.kind === "wood-return" && item.mode === "target" && <small>Target {item.target} wood</small>}
                                            {item.kind === "unit-is-killed" && <small>{faction.items.find(unit => unit.id === item.unitId)?.name}{item.workerGroup ? ` · ${item.workerGroup} worker` : ""}</small>}
                                            {item.kind === "mana-spent" && <small>{item.mana} mana</small>}
                                            {item.kind === "resources-collected" && <small>{item.collectedGold >= 0 ? "+" : ""}{item.collectedGold} gold · {item.collectedWood >= 0 ? "+" : ""}{item.collectedWood} wood</small>}
                                            <small>{timing}</small>
                                            {woodReturn && <small>{woodReturn.reason ?? `Deposited ${woodReturn.delivered} wood at ${formatDuration(finishTime!)}`}</small>}
                                            {manualMove?.reason && manualMove.endTime !== null &&
                                                <small>Ended {formatDuration(manualMove.endTime)} · {manualMove.reason}</small>}
                                        </div>
                                        <button
                                            aria-label={`Remove ${item.name}`}
                                            onClick={event => {
                                                event.stopPropagation()
                                                removeAction(item)
                                            }}
                                        >
                                            ×
                                        </button>
                                    </li>}
                                    </Draggable>
                                })}
                                {provided.placeholder}
                            </ol>}
                            </Droppable>
                            </DragDropContext>
                        )}
                        <div className="resource-summary">
                            <h3>Latest order state</h3>
                            {latestCommandTime === null || !latestResources || latestFoodUsed === null || latestFoodLimit === null || !latestWorkers ? (
                                <span>No command has been sent yet.</span>
                            ) : (
                                <>
                                    <span>Latest command <b>{formatTime(Math.ceil(latestCommandTime))}</b></span>
                                    <span>Gold <b>{Math.round(latestResources.gold)}</b></span>
                                    <span>Wood <b>{Math.round(latestResources.wood)}</b></span>
                                    <span>Food <b>{latestFoodUsed} / {latestFoodLimit}</b></span>
                                    {latestMana && <span>Mana <b>{Math.floor(latestMana.mana)} / {latestMana.limit}</b></span>}
                                    <span>Total {workerName}s <b>{latestWorkers.total}</b></span>
                                    <span>Gathering gold <b>{latestWorkers.gold}</b></span>
                                    <span>Gathering wood <b>{latestWorkers.wood}</b></span>
                                    <span>Building or travelling <b>{latestWorkers.buildingOrTravelling}</b></span>
                                    <span>Idle <b>{latestWorkers.idle}</b></span>
                                </>
                            )}
                        </div>
                    </aside>
                </div>
                {actionMenu && shell.current && buildOrder.some(item => item === actionMenu.item) && <ActionMenu
                    anchor={actionMenu.anchor} container={shell.current} actionName={actionMenu.item.name} onClose={closeActionMenu}
                    onEdit={isTimedEvent(actionMenu.item) || isConstruction(actionMenu.item) ? () => {
                        const item = actionMenu.item as typeof buildOrder[number]
                        if (actionMenu.source === "timeline") timelineEdit.current = { item, anchor: actionMenu.anchor }
                        setDependencyError(null)
                        setEditingEventId(item.orderId)
                    } : undefined}
                    onDelete={() => removeAction(actionMenu.item)}
                    onDeleteFrom={menuRowIndex >= 0 && menuRowIndex < displayPlan.length - 1
                        ? () => setConfirmation({ type: "delete-from", item: actionMenu.item }) : undefined} />}
                {confirmation?.type === "clear" && <ConfirmActionDialog title="Clear build order" confirmLabel="Clear"
                    message="This will remove all actions and reset the initial worker allocation to its default."
                    onClose={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); clearBuildOrder() }} />}
                {deleteFromIndex >= 0 && deleteFromIndex < displayPlan.length - 1 && <ConfirmActionDialog title="Delete from here" confirmLabel="Delete"
                    message={`This will delete ${displayPlan.length - deleteFromIndex} actions, including the selected action and all following actions.`}
                    onClose={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); deleteFromHere() }} />}
                {constructionDialogItem && <ConstructionDialog
                    key={editingEvent?.orderId ?? constructionDialogItem.id} item={constructionDialogItem}
                    buildingName={faction.items.find(item => item.id === constructionDialogItem.buildingId)?.name ?? constructionDialogItem.name}
                    globalDelay={economy.constructionStartDelay} editing={!!editingEvent} validationError={dependencyError ?? (editingEvent ? null : additionError)}
                    onClose={() => { setConfiguringConstruction(null); setEditingEventId(null); setDependencyError(null) }}
                    onSave={construction => {
                        const complete = () => {
                            setConfiguringConstruction(null); setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        }
                        if (editingEvent && isConstruction(editingEvent)) {
                            setBuildOrder(current => current.map(item => item === editingEvent ? { ...item, construction } : item), complete)
                        } else {
                            try {
                                setBuildOrder(buildOrderWithDependencies(faction, buildOrder, { ...configuringConstruction!, construction }), complete)
                            }
                            catch (error) { setDependencyError((error as Error).message); return }
                        }
                    }} />}
                {(manaSpentDialogOpen || editingEvent?.kind === "mana-spent") && <ManaSpentDialog
                    key={editingEvent?.orderId ?? "new-mana-spent"} defaultTime={defaultEventTime}
                    action={editingEvent?.kind === "mana-spent" ? editingEvent : undefined}
                    validate={validateManaSpent}
                    onClose={() => { setManaSpentDialogOpen(false); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createManaSpentAction(command, factionId)
                        setBuildOrder(current => editingEvent?.kind === "mana-spent"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setManaSpentDialogOpen(false); setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {(goldMinerLimitDialogOpen || editingEvent?.kind === "limit-gold-miners") && <GoldMinerLimitDialog
                    key={editingEvent?.orderId ?? "new-gold-miner-limit"} defaultTime={defaultEventTime}
                    items={buildOrder} profileLimit={profileGoldMinerLimit(economy)}
                    action={goldLimitBeingEdited} goldAssignmentsBefore={goldAssignmentsBeforeLimit}
                    openingGoldWorkers={economy.goldWorkers}
                    canBeFirstAtOpening={!plan.some(({ commandTime }, index) => index < goldLimitEditIndex && commandTime === 0)}
                    validationError={editingEvent ? null : additionError}
                    onClose={() => { setGoldMinerLimitDialogOpen(false); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createGoldMinerLimit(command)
                        setBuildOrder(current => editingEvent?.kind === "limit-gold-miners"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setGoldMinerLimitDialogOpen(false); setEditingEventId(null); setHoverTime(null)
                        })
                    }} />}
                {(workerEventDialogOpen || editingEvent?.kind === "worker-event") && <WorkerEventDialog
                    key={editingEvent?.orderId ?? workerEventDialogOpen!} faction={factionId} defaultTime={defaultEventTime}
                    type={editingEvent?.kind === "worker-event" ? editingEvent.workerEvent : workerEventDialogOpen!}
                    action={editingEvent?.kind === "worker-event" ? editingEvent : undefined}
                    validationError={editingEvent ? null : additionError}
                    onClose={() => { setWorkerEventDialogOpen(null); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createWorkerEvent(command, factionId)
                        setBuildOrder(current => editingEvent?.kind === "worker-event"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setWorkerEventDialogOpen(null); setEditingEventId(null); setHoverTime(null)
                        })
                    }} />}
                {(woodReturnDialogOpen || editingEvent?.kind === "wood-return") && <WoodReturnDialog
                    key={editingEvent?.orderId ?? "new-wood-return"} defaultTime={defaultEventTime} woodCapacity={economy.woodPerTrip}
                    action={editingEvent?.kind === "wood-return" ? editingEvent : undefined}
                    validationError={editingEvent ? null : additionError}
                    onClose={() => { setWoodReturnDialogOpen(false); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createWoodReturn(command)
                        setBuildOrder(current => editingEvent?.kind === "wood-return"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, ...withOrderIds([action])], () => {
                                setWoodReturnDialogOpen(false); setEditingEventId(null); setHoverTime(null)
                            })
                    }} />}
                {(manualWorkerMoveDialogOpen || editingEvent?.kind === "manual-worker-move") && <ManualWorkerMoveDialog
                    key={editingEvent?.orderId ?? manualWorkerMoveDialogOpen!} defaultTime={defaultEventTime}
                    type={editingEvent?.kind === "manual-worker-move" ? editingEvent.move : manualWorkerMoveDialogOpen!}
                    action={editingEvent?.kind === "manual-worker-move" ? editingEvent : undefined}
                    validationError={editingEvent ? null : additionError}
                    onClose={() => { setManualWorkerMoveDialogOpen(null); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createManualWorkerMove(command)
                        setBuildOrder(current => editingEvent?.kind === "manual-worker-move"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setManualWorkerMoveDialogOpen(null); setEditingEventId(null); setHoverTime(null)
                        })
                    }} />}
                {(resourcesCollectedDialogOpen || editingEvent?.kind === "resources-collected") && <ResourcesCollectedDialog
                    key={editingEvent?.orderId ?? "new-resources-collected-event"}
                    defaultTime={defaultEventTime}
                    validationError={editingEvent?.kind === "resources-collected" ? null : additionError}
                    action={editingEvent?.kind === "resources-collected" ? editingEvent : undefined}
                    onClose={() => { setResourcesCollectedDialogOpen(false); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createResourcesCollectedAction(command)
                        setBuildOrder(current => editingEvent?.kind === "resources-collected"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setResourcesCollectedDialogOpen(false); setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {(unitKilledDialogOpen || editingEvent?.kind === "unit-is-killed") && <UnitKilledDialog
                    key={editingEvent?.orderId ?? "new-unit-is-killed"} faction={factionId} defaultTime={defaultEventTime}
                    action={editingEvent?.kind === "unit-is-killed" ? editingEvent : undefined}
                    validationError={editingEvent?.kind === "unit-is-killed" ? null : additionError}
                    onClose={() => { setUnitKilledDialogOpen(false); setEditingEventId(null) }}
                    onSave={command => {
                        const action = createUnitKilledAction(command, factionId)
                        setBuildOrder(current => editingEvent?.kind === "unit-is-killed"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setUnitKilledDialogOpen(false); setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {(wellDialogOpen || editingEvent?.kind === "mana-well") && <EventTimeDialog
                    key={editingEvent?.orderId ?? wellDialogOpen!}
                    name={MANA_WELL_EVENTS[editingEvent?.kind === "mana-well" ? editingEvent.wellEvent : wellDialogOpen!].name}
                    title={MANA_WELL_EVENTS[editingEvent?.kind === "mana-well" ? editingEvent.wellEvent : wellDialogOpen!].name}
                    submitLabel={editingEvent?.kind === "mana-well" ? "Save event" : "Add event"} wholeSeconds
                    commandTime={editingEvent?.kind === "mana-well" ? editingEvent.commandTime : defaultEventTime}
                    validateTime={commandTime => {
                        if (editingEvent?.kind !== "mana-well" && additionError) return additionError
                        const item = createManaWellAction({ type: editingEvent?.kind === "mana-well" ? editingEvent.wellEvent : wellDialogOpen!, commandTime })
                        const proposed = editingEvent?.kind === "mana-well"
                            ? buildOrder.map(entry => entry === editingEvent ? item : entry) : [...buildOrder, item]
                        return evaluateManaWells(proposed).find(event => event.item === item)?.blockedReason ?? null
                    }}
                    onClose={() => { setWellDialogOpen(null); setEditingEventId(null) }}
                    onSave={commandTime => {
                        const action = createManaWellAction({ type: editingEvent?.kind === "mana-well" ? editingEvent.wellEvent : wellDialogOpen!, commandTime })
                        setBuildOrder(current => editingEvent?.kind === "mana-well"
                            ? current.map(item => item === editingEvent ? { ...action, orderId: editingEvent.orderId } : item)
                            : [...current, action], () => {
                            setWellDialogOpen(null); setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {editingEvent && isScrollAction(editingEvent) && editingEvent.scrollId === "legions-call" && <ScrollDialog key={editingEvent.orderId}
                    scrollId="legions-call" levels={gameProfile.player} minimumTime={0} automaticTime={null}
                    validateTime={commandTime => scrollCollision(commandTime, editingEvent)} initialCommandTime={editingEvent.commandTime} initialTargetItemId={editingEvent.targetItemId} targetsAt={scrollTargetsAt} targetOptions={scrollTargetOptions}
                    onClose={() => setEditingEventId(null)} onAdd={(commandTime, targetItemId) => {
                        setBuildOrder(current => current.map(item => item === editingEvent ? { ...item, commandTime, targetItemId } : item), () => {
                            setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {editingEvent && isScrollAction(editingEvent) && editingEvent.scrollId !== "legions-call" && <EventTimeDialog key={editingEvent.orderId}
                    name={editingEvent.name} commandTime={editingEvent.commandTime} validateTime={commandTime => scrollCollision(commandTime, editingEvent)}
                    onClose={() => setEditingEventId(null)} onSave={commandTime => {
                        setBuildOrder(current => current.map(item => item === editingEvent ? { ...item, commandTime } : item), () => {
                            setEditingEventId(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
                {scrollDialogOpen && <ScrollDialog validateTime={commandTime => scrollCollision(commandTime)} validationError={additionError} scrollId={scrollDialogOpen} levels={gameProfile.player} minimumTime={scrollDialogOpen === "legions-call" ? 0 : minimumScrollTime} automaticTime={automaticScrollTime}
                    targetsAt={scrollTargetsAt} targetOptions={scrollTargetOptions} automaticTimeForTarget={targetItemId => earliestLegionsCallTime(economy, plan, targetItemId)}
                    onClose={() => setScrollDialogOpen(null)} onAdd={(commandTime, targetItemId) => {
                        setBuildOrder(current => [...current, createScrollAction({ type: "use-scroll", scrollId: scrollDialogOpen, commandTime, targetItemId }, factionId)], () => {
                            setScrollDialogOpen(null); setDependencyError(null); setHoverTime(null)
                        })
                    }} />}
            </main>}
            <footer className="site-footer">
                Please report any bugs or issues on{" "}
                <a href="https://github.com/luckman/wl-build-order-planner/issues" target="_blank" rel="noopener noreferrer">
                    GitHub Issues
                </a>.
            </footer>
        </div>
        <span className="build-order-live-status" aria-live="polite">{pending ? "Updating build order…" : ""}</span>
        {pending && <div className="build-order-lock" aria-hidden="true">
            {showSpinner && <div className="build-order-spinner" />}
        </div>}
        </>
    )
}
type ResourceRowProps = {
    name: string
    chartClass: string
    series: Array<{ tone: string; values: number[]; sampleTimes: number[]; capacity?: boolean; step?: boolean }>
    maximum: number
    endTime: number
    hoverTime: number | null
    latestCommandTime: number | null
    showLatestTimestamp?: boolean
    onHover: (time: number | null) => void
    tooltip: React.ReactNode
}
function ResourceRow({
    name,
    chartClass,
    series,
    maximum,
    endTime,
    hoverTime,
    latestCommandTime,
    showLatestTimestamp,
    onHover,
    tooltip,
}: ResourceRowProps) {
    const [active, setActive] = useState(false)
    const position = hoverTime === null ? 0 : (hoverTime / endTime) * 100
    return (
        <div
            className={`resource-chart ${chartClass}`}
            aria-label={`${name} graph`}
                onMouseMove={(event) => {
                    const box = event.currentTarget.getBoundingClientRect()
                    const time = Math.min(endTime, Math.max(0, ((event.clientX - box.left) / box.width) * endTime))
                    onHover(Math.round(time * 10) / 10)
                    setActive(true)
                }}
                onMouseLeave={() => {
                    onHover(null)
                    setActive(false)
                }}
            >
                    <svg className="resource-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        {series.map(series => (
                            <polyline
                                key={`${series.tone}-${series.capacity ? "capacity" : "current"}`}
                                className={`${series.tone}-line ${series.capacity ? "capacity-line" : "current-line"}`}
                                points={series.values.flatMap((value, index) => {
                                    const x = (series.sampleTimes[index] / endTime) * 100
                                    const point = `${x},${100 - (value / maximum) * 100}`
                                    return series.step && index > 0
                                        ? [`${x},${100 - (series.values[index - 1] / maximum) * 100}`, point]
                                        : [point]
                                }).join(" ")}
                            />
                        ))}
                    </svg>
                {latestCommandTime !== null && (
                    <div
                        className="latest-command-line"
                        aria-hidden="true"
                        style={{ left: `${(latestCommandTime / endTime) * 100}%` }}
                    />
                )}
                {showLatestTimestamp && latestCommandTime !== null && (
                    <div
                        className={`latest-command-caption${latestCommandTime / endTime < 0.08 ? " align-right" : ""}`}
                        aria-label={`Latest command ${formatTimeWithTenths(latestCommandTime)}`}
                        style={{ left: `${(latestCommandTime / endTime) * 100}%` }}
                    >
                        {formatTimeWithTenths(latestCommandTime)}
                    </div>
                )}
                {hoverTime !== null && <div className="hover-line" style={{ left: `${position}%` }} />}
                {hoverTime !== null && active && (
                    <div
                        role="tooltip"
                        className={`resource-tooltip ${position > 50 ? "align-right" : ""}`}
                        style={{ left: `${position}%` }}
                    >
                        {tooltip}
                    </div>
                )}
        </div>
    )
}

function TimelineHelp() {
    const [hovered, setHovered] = useState(false)
    const [focused, setFocused] = useState(false)
    return <div className="timeline-help-trigger" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <button type="button" className="timeline-help-button" aria-label="Timeline help" aria-describedby="timeline-help-text"
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        >?</button>
        <div id="timeline-help-text" className="timeline-help-tooltip" role="tooltip" hidden={!hovered && !focused}>
            Hover a graph to see resources at that time. Otherwise, values show the latest command.
            Hover an action to see its command, start, finish, and worker return times.
            Left-click or right-click a command to open its menu. Choose Edit when available, or Delete to remove the command.
            After editing a timeline event, the timeline follows its new position.
        </div>
    </div>
}

function ResourceLegendRow({ name, tone, value, limit }: { name: string; tone: string; value: number; limit?: number }) {
    return <div className="resource-legend-row">
        <span className="resource-label"><i className={tone} />{name}</span>
        <ResourceValue value={value} limit={limit} />
    </div>
}

function ResourceValue({ value, limit, precision = 0 }: { value: number; limit?: number; precision?: number }) {
    return <b className="resource-value">{Number(value.toFixed(precision))}{limit === undefined ? "" : ` / ${limit}`}</b>
}
