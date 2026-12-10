// BeamMP New UI?
// import bridge and route definitions
import { useBridge } from "@/bridge"
import { ROUTE_SOURCE_ID, routeRecords } from "./routes.js"
import { BEAMMP_ROUTE_NAME, BEAMMP_TOS_ROUTE_NAME, BEAMMP_LAUNCHER_ROUTE_NAME, BEAMMP_LOGIN_ROUTE_NAME } from "./shared/constants.js"
import { useBeamMPState, disposeListeners, resetSharedState } from "./shared/beammpState.js"
import { $translate } from "@/services/translation"
import { ACCENTS } from "@/common/components/base"
import { openConfirmation } from "@/services/popup"

// get lua and events interfaces
const { api, lua, events } = useBridge()
// note: here we use "low-level" events from the bridge because this file is not a Vue component
//       so, never forget to unsubscribe from events when the mod is unloaded

const { state } = useBeamMPState()

// mod root directory
const MOD_ROOT = "/ui/ui-vue/mods/BeamMP"

// title for the button and tabs
const TITLE = "BeamMP"
const TITLE_translationId = 'ui.common.beammp.title'

// 1 and 2. Register a Main Menu button. `addButton` is a function.
function addBeamMPMainMenuButton(addButton) {
  addButton({
    // Old Angular-compatible menu button shape.
    //translateid: TITLE_translationId,
    //icon: `${MOD_ROOT}/icons/account-multiple.svg`,
    //targetState: BEAMMP_ROUTE_NAME,

    // New Vue Way
    // main menu button title
    title: TITLE,
    // main menu button icon (must be a valid icon id from the bngIcons.js)
    iconId: "peopleOutline",
    // route to open when the button is pressed
    action: BEAMMP_ROUTE_NAME,
  })
}

// Vue records include component objects, while Lua only needs the serialisable route configuration.
function toLuaRoutes(records) {
  return records.map(record => ({
    name: record.name,
    path: record.path,
    meta: record.meta,
    ...(record.children ? { children: toLuaRoutes(record.children) } : {}),
  }))
}

// Register the Vue matcher first, then expose the same route to Lua navigation.
async function registerRoutes() {
  window.bngRoutes.add([{ path: ROUTE_SOURCE_ID, routes: routeRecords }])
  const result = await lua.extensions.ui_router_routeManager.registerModRoutes(
    ROUTE_SOURCE_ID,
    toLuaRoutes(routeRecords),
  )
  if (!result?.success) {
    window.bngRoutes.remove([ROUTE_SOURCE_ID])
    console.error("Failed to register BeamMP route", result?.errors)
  }
  return result
}

// Remove the Vue matcher first so navigation cannot target a stale component.
async function unregisterRoutes() {
  window.bngRoutes.remove([ROUTE_SOURCE_ID])
  await lua.extensions.ui_router_routeManager.unregisterModRoutes(
    ROUTE_SOURCE_ID,
    { fallbackRoute: "menu" },
  )
}

// convenience ID for for example #3
const TAB_ID = "beammp"
const ROUTE_GUARD_DISPOSE_KEY = "__beammpRouteGuardDispose"
const ENTRY_EVENTS_DISPOSE_KEY = "__beammpEntryEventsDispose"
const PINNED_STYLE_ATTR = "data-beammp-pinned-style"
let activeBeamMPDialog = null

function disposeRouteGuard() {
  if (typeof globalThis[ROUTE_GUARD_DISPOSE_KEY] === "function") {
    globalThis[ROUTE_GUARD_DISPOSE_KEY]()
    delete globalThis[ROUTE_GUARD_DISPOSE_KEY]
  }
}

function disposeEntryEvents() {
  if (typeof globalThis[ENTRY_EVENTS_DISPOSE_KEY] === "function") {
    globalThis[ENTRY_EVENTS_DISPOSE_KEY]()
    delete globalThis[ENTRY_EVENTS_DISPOSE_KEY]
  }
}

function collectBeamMPScopeIds() {
  const scopeIds = new Set()
  const root = typeof document !== "undefined" ? document.querySelector(".beammp-route") : null
  if (!root) return scopeIds

  const collectFrom = el => {
    for (const attr of el.attributes) {
      if (attr.name.startsWith("data-v-")) {
        scopeIds.add(attr.name)
      }
    }
  }

  collectFrom(root)
  for (const el of root.querySelectorAll("*")) {
    collectFrom(el)
  }
  return scopeIds
}

// Snapshot active BeamMP <style> elements into unmanaged clones as soon as
// UiModsChanged fires (before runtime-sfc removes its managed <style> tags
// from <head>), preventing any unstyled flash while mods recompile.
function pinActiveBeamMPStyles() {
  if (typeof document === "undefined" || !document.head) return
  const scopeIds = collectBeamMPScopeIds()
  if (scopeIds.size === 0) return

  const pinnedTexts = new Set(
    Array.from(document.head.querySelectorAll(`style[${PINNED_STYLE_ATTR}]`))
      .map(el => el.textContent || ""),
  )

  for (const styleEl of document.head.querySelectorAll(`style:not([${PINNED_STYLE_ATTR}])`)) {
    const css = styleEl.textContent || ""
    if (!css || pinnedTexts.has(css)) continue

    let matchesBeamMP = css.includes("/ui/assets/BeamMP/")
    if (!matchesBeamMP) {
      for (const scopeId of scopeIds) {
        if (css.includes(`[${scopeId}]`)) {
          matchesBeamMP = true
          break
        }
      }
    }
    if (!matchesBeamMP) continue

    const clone = document.createElement("style")
    clone.setAttribute(PINNED_STYLE_ATTR, "true")
    clone.textContent = css
    document.head.appendChild(clone)
    pinnedTexts.add(css)
  }
}

function clearPinnedBeamMPStyles(force = false) {
  if (typeof document === "undefined" || !document.head) return
  const pinned = document.head.querySelectorAll(`style[${PINNED_STYLE_ATTR}]`)
  if (!pinned.length) return

  if (force) {
    for (const el of pinned) el.remove()
    return
  }

  // Keep a pinned stylesheet if the currently mounted DOM still references a
  // scopeId whose live <style> was stripped by an overlapping UiModsChanged.
  const activeScopeIds = collectBeamMPScopeIds()
  const liveCss = Array.from(document.head.querySelectorAll(`style:not([${PINNED_STYLE_ATTR}])`))
    .map(el => el.textContent || "")
    .join("\n")
  const unstyledScopes = [...activeScopeIds].filter(id => !liveCss.includes(`[${id}]`))
  const missingSharedAssets = unstyledScopes.length > 0 && !liveCss.includes("/ui/assets/BeamMP/")

  for (const el of pinned) {
    const css = el.textContent || ""
    const stillNeeded = unstyledScopes.some(id => css.includes(`[${id}]`))
      || (missingSharedAssets && css.includes("/ui/assets/BeamMP/"))
    if (!stillNeeded) el.remove()
  }
}

// Distinguish a collateral UiModsChanged hot-reload (triggered when another mod
// with files under /ui/ui-vue/mods/ activates) from BeamMP actually unloading.
async function isBeamMPUiStillActive() {
  return new Promise(resolve => {
    let settled = false
    // Allow extra headroom because GE Lua can be busy mounting large server mods.
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      resolve(false)
    }, 3000)

    try {
      api.engineLua(
        "(MPModManager and MPModManager.isBeamMPUiActive and MPModManager.isBeamMPUiActive()) or FS:fileExists('/ui/ui-vue/mods/BeamMP/index.js') == true",
        val => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          resolve(val === true)
        },
      )
    } catch {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        resolve(false)
      }
    }
  })
}

// BeamNG's runtime-sfc allocates a fresh data-v-* scopeId whenever a .vue file
// is recompiled during UiModsChanged and removes the previous <style> tags from
// <head>. Replacing the active BeamMP route with a cache-busting query token
// makes <router-view> swap to the newly compiled component definitions (matching
// the new scopeIds) while preserving shared state.
async function remountActiveBeamMPRoute() {
  const current = typeof vueRouter !== "undefined" ? vueRouter?.currentRoute?.value : null
  if (typeof current?.name !== "string" || !current.name.startsWith(BEAMMP_ROUTE_NAME)) return

  try {
    await vueRouter.replace({
      name: current.name,
      params: current.params,
      query: {
        ...current.query,
        _bmpr: String(Date.now()),
      },
    })
  } catch (err) {
    console.warn("[BeamMP] Failed to refresh active route after UI mod reload", err)
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;")
}


async function showBeamMPDialog(options = {}) {
  if (activeBeamMPDialog) return

  activeBeamMPDialog = openConfirmation(
    escapeHtml(options.title) || $translate.instant("ui.beammp.mdDialog.disconnectGeneric"),
    escapeHtml(options.text) || "",
    [
      {
        label: escapeHtml(options.okText) || $translate.instant("ui.beammp.mdDialog.returnToMenu"),
        value: "returnToMenu",
        extras: { default: true, confirm: true, accent: ACCENTS.main },
      },
      {
        label: $translate.instant("ui.beammp.mdDialog.continueOffline"),
        value: "continueOffline",
        extras: { cancel: true, outsideCancel: false, accent: ACCENTS.text },
      },
    ],
  )

  try {
    const result = await activeBeamMPDialog
    if (result === "returnToMenu") {
      api.engineLua(
        options.okLua
        || "if MPCoreNetwork and MPCoreNetwork.leaveServer then MPCoreNetwork.leaveServer(true) end",
      )
    }
  } finally {
    activeBeamMPDialog = null
  }
}

async function isLauncherConnected() {
	return new Promise(function(resolve, reject) {
		bngApi.engineLua("MPCoreNetwork.isLauncherConnected()", (data) => {
			resolve(data);
		});
	});
}

export async function onLoad() {
  disposeEntryEvents()
  let mainMenuListenerAttached = false
  events.on("onBeamMPShowVueDialog", showBeamMPDialog)
  events.on("UiModsChanged", pinActiveBeamMPStyles)
  globalThis[ENTRY_EVENTS_DISPOSE_KEY] = () => {
    events.off("onBeamMPShowVueDialog", showBeamMPDialog)
    events.off("UiModsChanged", pinActiveBeamMPStyles)
    if (mainMenuListenerAttached) {
      events.off("MainMenuButtons", addBeamMPMainMenuButton)
    }
  }
  // Re-attach bridge listeners immediately so live download/session updates
  // keep flowing to mounted views after a collateral UiModsChanged reload.
  useBeamMPState(events)

  // Register the standalone route before advertising its Main Menu button.
  const routeResult = await registerRoutes()
  if (routeResult?.success) {
    // This event is sent when we're in the main menu.
    events.on("MainMenuButtons", addBeamMPMainMenuButton)
    mainMenuListenerAttached = true
    // Broadcast this event in case we already were in main menu when the mod loaded
    events.emit("BroadcastMainMenuButtons")
  }

  // 3. A dedicated "BeamMP" pause tab.
  // tab must be registered before its buttons, so make sure to await for it
  await lua.extensions.ui_pause_actions.registerModTab({
    id: TAB_ID,
    label: TITLE,
    icon: "peopleOutline",
    //card2ComponentName: `${MOD_ROOT}/cards/BeamMPPausePlayersCard.vue`,
  })
  // then, register rail buttons for that tab
  await lua.extensions.ui_pause_actions.registerModButton({
    id: "beammp-pause-player-list",
    tabId: TAB_ID,
    label: $translate.instant("ui.common.beammp.playerList"),
    icon: "itemsTree",
    //componentName: `${MOD_ROOT}/cards/BeamMPPauseMainCard.vue`,
    componentName: `${MOD_ROOT}/cards/BeamMPPausePlayersCard.vue`,
  })
  await lua.extensions.ui_pause_actions.registerModButton({
    id: "beammp-pause-server-details	",
    tabId: TAB_ID,
    label: $translate.instant("ui.common.beammp.serverDetails"),
    icon: "globeSimplified",
    componentName: `${MOD_ROOT}/cards/BeamMPPauseServerDetailsRedirect.vue`,
  })

  disposeRouteGuard()
  globalThis[ROUTE_GUARD_DISPOSE_KEY] = vueRouter.beforeEach(async (to, from) => {
    if (to.name.startsWith(BEAMMP_ROUTE_NAME)) {
      var connected = await isLauncherConnected()
      

      if (!connected) {
        if (to.name !== BEAMMP_LAUNCHER_ROUTE_NAME) {
          return { name: BEAMMP_LAUNCHER_ROUTE_NAME }
        }
      }

      if (state.tosAccepted.value == false && to.name !== BEAMMP_TOS_ROUTE_NAME) {
        return { name: BEAMMP_TOS_ROUTE_NAME }
      }

      if (state.auth.value == null && to.name !== BEAMMP_LOGIN_ROUTE_NAME) {
        return { name: BEAMMP_LOGIN_ROUTE_NAME }
      }
      
    }
  })

  await remountActiveBeamMPRoute()
  if (typeof requestAnimationFrame === "function") {
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
  clearPinnedBeamMPStyles(false)
}

export async function onUnload() {
  pinActiveBeamMPStyles()
  // Always detach listeners and the router guard so reloads never leak duplicates.
  disposeEntryEvents()
  disposeRouteGuard()
  disposeListeners()

  // On a collateral UiModsChanged reload (e.g. a server mod activating during
  // download), keep routes, pause tabs, and shared state intact so the user is
  // not kicked out of menu.beammp; onLoad() will reconcile them in-place.
  if (await isBeamMPUiStillActive()) {
    return
  }

  clearPinnedBeamMPStyles(true)
  events.emit("BroadcastMainMenuButtons") // poke buttons to update

  // remove the standalone route
  await unregisterRoutes()

  // you can unregister buttons manually at any time like so:
  // await lua.extensions.ui_pause_actions.unregisterModButton("annas-toolbox-workshop")
  // await lua.extensions.ui_pause_actions.unregisterModButton("annas-toolbox-vehicle")

  // however, unregisterModTab already unregisters its buttons, so this call is enough for cleanup
  await lua.extensions.ui_pause_actions.unregisterModTab(TAB_ID)
  resetSharedState()
}
