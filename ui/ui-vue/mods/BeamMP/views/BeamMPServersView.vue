<template>
  <section class="servers-wrap">
    <div class="browser-layout">
      <div class="server-pane">
        <header class="toolbar">
          <div class="toolbar-main">
            <div class="search-field">
              <svg class="search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" stroke-width="1.8" />
                <path d="m15.5 15.5 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              </svg>
              <input v-bng-text-input class="search-input" type="search" :value="uiFilters.searchText"
                :placeholder="$tt('ui.common.beammp.searchPlaceholder')"
                :aria-label="$tt('ui.common.beammp.searchPlaceholder')"
                @input="onSearch($event.target.value)" />
            </div>
            <BngButton class="clear-search-btn" accent="secondary"
              :aria-label="$tt('ui.common.beammp.clearSearch')"
              @click="onSearch('')">
              <svg class="clear-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2.5"
                  stroke-linecap="round" />
              </svg>
            </BngButton>
            <BngButton class="refresh-btn" @click="requestServerList">
              <svg class="refresh-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M20 7v5h-5M4.9 9a7 7 0 0 1 11.6-2.6L20 12M4 17v-5h5m10.1 3a7 7 0 0 1-11.6 2.6L4 12"
                  stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              {{ $tt("ui.common.beammp.refresh") }}
            </BngButton>
            <BngButton v-if="state.view.value === 'recent'" class="refresh-btn clear-recents-btn"
              @click="clearRecents">
              <svg class="refresh-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7h16M10 11v6m4-6v6M5 7l1 13h12l1-13M9 7V4h6v3"
                  stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              {{ $tt("ui.beammp.serverBrowser.clearRecent") }}
            </BngButton>
          </div>
          <span v-if="visibleServers.length != allServersCount" class="server-count"
          >{{ visibleServers.length }}{{ state.view.value === 'servers' ? " / " + allServersCount : "" }} {{ $tt("ui.beammp.serverBrowser.visibleServers") }}</span>
        </header>

        <p v-if="launcherTooOld" class="incompatible-notice" role="alert">
          {{ $tt("ui.beammp.serverBrowser.compatibility.launcherTooOld") }}
          <small>{{ $tt("ui.beammp.serverBrowser.compatibility.launcherVersion") }}
            {{ state.beammpMetrics.value.beammpLauncherVer }}</small>
        </p>

        <table class="servers-table">
          <thead>
            <tr>
              <th @click="sortServers('location')">{{ $tt("ui.common.beammp.location") }}</th>
              <th @click="sortServers('title')">{{ $tt("ui.common.beammp.title") }}</th>
              <th @click="sortServers('mapName')">{{ $tt("ui.common.beammp.map") }}</th>
              <th @click="sortServers('players')">{{ $tt("ui.common.beammp.players") }}</th>
            </tr>
          </thead>
          <tbody ref="serversTbody" @scroll.passive="onServersScroll">
            <tr v-if="state.view.value === 'recent' && state.recents.value.length === 0" class="recent-empty-row">
              <td colspan="4">
                <section class="recent-empty-state" role="status">
                  <img src="/ui/assets/BeamMP/beammp_new_cropped.png" alt="BeamMP" />
                  <p>{{ $tt("ui.beammp.serverBrowser.recentEmptyDescription") }}</p>
                </section>
              </td>
            </tr>
            <tr v-if="onlyIncompatibleServers" class="recent-empty-row">
              <td colspan="4">
                <section class="recent-empty-state" role="status">
                  <p>{{ $tt("ui.beammp.serverBrowser.compatibility.allHidden") }}</p>
                  <BngButton accent="secondary" @click="showIncompatibleServers">{{
                    $tt("ui.beammp.serverBrowser.filters.showIncompatible") }}</BngButton>
                </section>
              </td>
            </tr>
            <template v-for="server in renderedServers" :key="server.id">
              <tr class="server-row"
                :class="[serverCategoryClass(server), { selected: state.selectedServerId.value === server.id, incompatible: !isJoinable(server) }]"
                tabindex="0" @click="selectServer(server.id)" @keydown.enter.prevent="selectServer(server.id)"
                @keydown.space.prevent="selectServer(server.id)">
                <td class="location-cell">
                  <img class="location-flag" :src="locationFlag(server.location)"
                    :alt="`${server.location || 'Unknown'} flag`" :title="server.location || 'Unknown location'"
                    @error="useFallbackFlag" />
                </td>
                <td class="title-cell">
                  <span class="server-title server-title-viewport" @mouseenter="scrollServerTitle"
                    @mouseleave="resetServerTitleScroll">
                    <span class="server-title-content" v-html="serverTitleMarkup(server)"></span>
                  </span>
                </td>
                <td style="text-align: center;">{{ server.mapName }}</td>
                <td style="text-align: center;">{{ server.players }}/{{ server.maxplayers }}</td>
              </tr>
              <tr v-if="state.selectedServerId.value === server.id" class="details-row">
                <td colspan="5">
                  <section class="details">
                    <h3 class="server-title server-title--detail server-title-viewport" @mouseenter="scrollServerTitle"
                      @mouseleave="resetServerTitleScroll">
                      <span class="server-title-content" v-html="serverTitleMarkup(server)"></span>
                    </h3>

                    <div class="details-grid">
                      <section class="info-panel">
                        <h4 class="section-header">{{ $tt("ui.common.beammp.serverDetails") }}</h4>
                        <table class="description-table">
                          <tr>
                            <th>{{ $tt("ui.beammp.serverBrowser.server.owner") }}</th>
                            <td>{{ server.owner || "" }}</td>
                          </tr>
                          <tr>
                            <th>{{ $tt("ui.beammp.serverBrowser.server.map") }}</th>
                            <td>{{ server.mapName || "" }}</td>
                          </tr>
                          <tr>
                            <th>{{ $tt("ui.beammp.serverBrowser.server.description") }}</th>
                            <td class="desc-cell">{{ server.sdesc || "" }}</td>
                          </tr>
                          <tr>
                            <th>{{ $tt("ui.beammp.serverBrowser.server.tags") }}</th>
                            <td>
                              <span v-if="!server.tagsList.length">{{ $tt("ui.common.beammp.noTags") }}</span>
                              <div v-else class="tag-list-container">
                                <span v-for="tag in server.tagsList" :key="`${server.id}:${tag.raw}`" class="chip">{{
                                  tag.text }}</span>
                              </div>
                            </td>
                          </tr>
                        </table>
                      </section>

                      <section class="players-panel">
                        <h4 class="section-header">{{ $tt("ui.common.beammp.playerList") }}</h4>
                        <div v-if="!playerNames(server).length" class="muted">{{ $tt("ui.common.beammp.noPlayers") }}
                        </div>
                        <div v-else class="tag-list-container">
                          <span v-for="playerName in playerNames(server)" :key="`${server.id}:player:${playerName}`"
                            class="chip chip-player">
                            {{ playerName }}
                          </span>
                        </div>
                      </section>
                    </div>

                    <section class="mods mods-panel">
                      <h4 class="section-header">{{ $tt("ui.common.beammp.mods") }} ({{ modList(server.modlist).length
                        }})</h4>
                      <div v-if="modList(server.modlist).length === 0">{{ $tt("ui.common.beammp.vanilla") }}</div>
                      <div v-else class="tag-list-container">
                        <span v-for="mod in modList(server.modlist)" :key="`${server.id}:${mod}`" class="chip">{{ mod
                          }}</span>
                      </div>
                      <small>{{ $tt("ui.beammp.serverBrowser.server.modsTotalFilesize") }} {{
                        formatBytes(server.modstotalsize) }}</small>
                    </section>

                    <p v-if="!isJoinable(server)" class="incompatible-notice">
                      {{ $tt(`ui.beammp.serverBrowser.compatibility.${joinProblem(server)}`) }}
                      <small v-if="!launcherTooOld">{{ $tt("ui.beammp.serverBrowser.compatibility.versions") }}
                        {{ server.cversion || "?" }} / {{ protocolVersion }}</small>
                    </p>

                    <div class="actions">
                      <BngButton :disabled="!isJoinable(server)" @click.stop="join(server)">{{
                        $tt("ui.common.beammp.connect") }}</BngButton>
                      <BngButton v-if="!isFavorite(server)" accent="secondary" @click.stop="addFavorite(server)">{{
                        $tt("ui.beammp.serverBrowser.addFavorite") }}</BngButton>
                      <BngButton v-else accent="secondary" @click.stop="removeFavorite(server)">{{
                        $tt("ui.beammp.serverBrowser.removeFavorite") }}</BngButton>
                    </div>
                  </section>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <aside ref="filtersRail" class="filters-rail" :style="filtersRailStyle">
        <h2 class="rail-title">{{ $tt("ui.beammp.serverBrowser.filters.filterOptions") }}</h2>
        <BngButton class="reset-button" :accent="!filtered ? 'secondary' : 'attention'" @click="resetFilters">
          {{ $tt("ui.beammp.serverBrowser.filters.resetFilters") }}
        </BngButton>

        <section class="filter-group">
          <h3>{{ $tt("ui.beammp.serverBrowser.filters.playerCount") }}</h3>
          


          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.emptyOnly"
              @change="event => updatePlayerCountFilter('emptyOnly', event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.emptyOnly") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.emptyOnlyTooltip") }}</small>
            </span>

          </label>

          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.notEmpty"
              @change="event => updatePlayerCountFilter('notEmpty', event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.notEmpty") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.notEmptyTooltip") }}</small>
            </span>
          </label>

          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.notFull"
              @change="event => updatePlayerCountFilter('notFull', event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.notFull") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.notFullTooltip") }}</small>
            </span>
          </label>

          <br>

          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.advancedPlayerCount"
              @change="event => updatePlayerCountFilter('advancedPlayerCount', event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.advancedPlayerCount") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.advancedPlayerCountTooltip") }}</small>
            </span>
          </label>

          <label v-if="uiFilters.advancedPlayerCount" class="filter-field">
            <span>{{ $tt("ui.beammp.serverBrowser.filters.playerCountMin") }}</span>
            <input v-bng-text-input class="number-input" type="text" inputmode="numeric" pattern="[0-9]*"
              :aria-label="$tt('ui.beammp.serverBrowser.filters.playerCountMin')" :value="playerCountDrafts.min"
              @input="event => updatePlayerCountDraft('min', event)" @blur="commitPlayerCount('min')"
              @keydown.enter.prevent="event => event.currentTarget.blur()"
              @keydown.esc.prevent="restorePlayerCountDraft('min')" />
          </label>
          <label v-if="uiFilters.advancedPlayerCount" class="filter-field">
            <span>{{ $tt("ui.beammp.serverBrowser.filters.playerCountMax") }}</span>
            <input v-bng-text-input class="number-input" type="text" inputmode="numeric" pattern="[0-9]*"
              :aria-label="$tt('ui.beammp.serverBrowser.filters.playerCountMax')" :value="playerCountDrafts.max"
              @input="event => updatePlayerCountDraft('max', event)" @blur="commitPlayerCount('max')"
              @keydown.enter.prevent="event => event.currentTarget.blur()"
              @keydown.esc.prevent="restorePlayerCountDraft('max')" />
          </label>
        </section>

        <section class="filter-group">
          <h3>{{ $tt("ui.beammp.serverBrowser.filters.modSize") }}</h3>
          <div class="range-row">
            <input class="range-input" type="range" min="0" :max="100" :value="modSizeMaxConverted"
              @input="event => updateNumber('sliderMaxModSize', event.target.value)" />
            <span>{{ maxModSizeLabel === 'Max' ? $tt("ui.beammp.serverBrowser.filters.modSizeMax") : maxModSizeLabel }}</span>
          </div>
        </section>

        <section class="filter-group">
          <h3>{{ $tt("ui.beammp.serverBrowser.filters.matching") }}</h3>
          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.matchAll"
              @change="event => updateMatchAll(event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.matchAll") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.matchAllSubtext") }}</small>
            </span>
          </label>
        </section>

        <section class="filter-group">
          <h3>
            <span>{{ $tt("ui.common.beammp.tags") }}</span>
            <span class="filter-mode">
              <button
                class="filter-option filter-mode__option"
                :class="{ active: !uiFilters.excludeSelectedTags }"
                type="button"
                :aria-pressed="!uiFilters.excludeSelectedTags"
                @click="setSelectionFilterMode('excludeSelectedTags', false)">
                {{ $tt("ui.beammp.serverBrowser.filters.include") }}
              </button>
              <button
                class="filter-option filter-mode__option"
                :class="{ active: uiFilters.excludeSelectedTags }"
                type="button"
                :aria-pressed="uiFilters.excludeSelectedTags"
                @click="setSelectionFilterMode('excludeSelectedTags', true)">
                {{ $tt("ui.beammp.serverBrowser.filters.exclude") }}
              </button>
            </span>
          </h3>
          <div class="filter-options">
            <button v-for="tag in availableTags" :key="tag.raw" class="filter-option"
              :class="{ active: tagSelected(tag) }" @click="toggleTag(tag)">
              {{ tag.text }}
            </button>
          </div>
        </section>

        <section class="filter-group">
          <h3>{{ $tt("ui.beammp.serverBrowser.filters.compatibility") }}</h3>
          <label class="match-all">
            <input type="checkbox" :checked="uiFilters.showIncompatible"
              @change="event => updatePlayerCountFilter('showIncompatible', event.target.checked)" />
            <span class="checkmark" aria-hidden="true" />
            <span>
              <strong>{{ $tt("ui.beammp.serverBrowser.filters.showIncompatible") }}</strong>
              <small>{{ $tt("ui.beammp.serverBrowser.filters.showIncompatibleTooltip") }}</small>
            </span>
          </label>
        </section>

        <section class="filter-group">
          <h3>{{ $tt("ui.beammp.serverBrowser.filters.selectVersions") }}</h3>
          <div class="filter-options">
            <button v-for="version in availableVersions" :key="version" class="filter-option"
              :class="{ active: simpleFilterSelected('selectedServerVersions', version) }"
              @click="toggleSimpleFilter('selectedServerVersions', version)">
              {{ version }}
            </button>
          </div>
        </section>

        <section class="filter-group">
          <h3>
            <span>{{ $tt("ui.beammp.serverBrowser.filters.selectServerLocations") }}</span>
            <span class="filter-mode">
              <button
                class="filter-option filter-mode__option"
                :class="{ active: !uiFilters.excludeSelectedServerLocations }"
                type="button"
                :aria-pressed="!uiFilters.excludeSelectedServerLocations"
                @click="setSelectionFilterMode('excludeSelectedServerLocations', false)">
                {{ $tt("ui.beammp.serverBrowser.filters.include") }}
              </button>
              <button
                class="filter-option filter-mode__option"
                :class="{ active: uiFilters.excludeSelectedServerLocations }"
                type="button"
                :aria-pressed="uiFilters.excludeSelectedServerLocations"
                @click="setSelectionFilterMode('excludeSelectedServerLocations', true)">
                {{ $tt("ui.beammp.serverBrowser.filters.exclude") }}
              </button>
            </span>
          </h3>
          <div class="filter-options">
            <button v-for="location in availableLocations" :key="location" class="filter-option filter-option--location"
              :class="{ active: simpleFilterSelected('selectedServerLocations', location) }"
              @click="toggleSimpleFilter('selectedServerLocations', location)">
              <img :src="locationFlag(location)" alt="" @error="useFallbackFlag" />
              {{ location }}
            </button>
          </div>
        </section>

        <section class="filter-group">
          <h3>
            <span>{{ $tt("ui.common.beammp.maps") }}</span>
            <span class="filter-mode">
              <button
                class="filter-option filter-mode__option"
                :class="{ active: !uiFilters.excludeSelectedMaps }"
                type="button"
                :aria-pressed="!uiFilters.excludeSelectedMaps"
                @click="setSelectionFilterMode('excludeSelectedMaps', false)">
                {{ $tt("ui.beammp.serverBrowser.filters.include") }}
              </button>
              <button
                class="filter-option filter-mode__option"
                :class="{ active: uiFilters.excludeSelectedMaps }"
                type="button"
                :aria-pressed="uiFilters.excludeSelectedMaps"
                @click="setSelectionFilterMode('excludeSelectedMaps', true)">
                {{ $tt("ui.beammp.serverBrowser.filters.exclude") }}
              </button>
            </span>
          </h3>
          <div class="filter-options">
            <button v-for="map in availableMaps" :key="map" class="filter-option"
              :class="{ active: simpleFilterSelected('selectedMaps', map) }"
              @click="toggleSimpleFilter('selectedMaps', map)">
              <img v-if="officialMaps.includes(map)" class="filter-option-icon filter-option-icon--beamng" alt=""
                aria-hidden="true" />
              {{ map }}
            </button>
          </div>
        </section>
      </aside>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useRoute } from "vue-router"
import { BngButton } from "@/common/components/base"
import { vBngTextInput } from "@/common/directives"
import { useBeamMPState } from "../shared/beammpState.js"
import { icons as bngIcons } from "/ui/ui-vue/src/assets/fonts/bngIcons/bngIcons.js"
import { BEAMMP_TEXT_STYLE_MAP } from "../shared/constants.js"

const route = useRoute()
const filtersRail = ref(null)
const serversTbody = ref(null)
const filtersRailMaxHeight = ref("")
const uiFilters = ref({})

const playerCountDrafts = ref({
  min: "0",
  max: "64",
})
let filtersRailResizeObserver = null
let applyFiltersDebounceTimer = null
const FILTERS_DEBOUNCE_MS = 400
const INITIAL_RENDER_COUNT = 180
const RENDER_BATCH_COUNT = 140
const RENDER_SCROLL_THRESHOLD_PX = 360
const renderedServerCount = ref(INITIAL_RENDER_COUNT)
const {
  addFavorite,
  availableLocations,
  availableMaps,
  availableTags,
  availableVersions,
  protocolVersion,
  officialMaps,
  clearRecents,
  connectToServer,
  formatBytes,
  isFavorite,
  joinProblem,
  launcherTooOld,
  modList,
  onlyIncompatibleServers,
  removeFavorite,
  requestServerList,
  resetFilters,
  selectServer,
  setView,
  state,
  updateFilter,
  visibleServers,
  allServersCount,
  getBiggestModSize,
  getBiggestPlayerCount,
  DEFAULT_FILTERS,
} = useBeamMPState()


const maxModSizeLabel = computed(() => {
  if (uiFilters.value.sliderMaxModSize == getBiggestModSize()) return "Max"

  return formatBytes(
    Number(uiFilters.value.sliderMaxModSize) || 0,
  )
})

const maxPlayerCountMax = computed(() => {
  return getBiggestPlayerCount()
})

function sortServers(by) {
if (serverSort.value.by === by) {
    serverSort.value.direction = serverSort.value.direction === "asc" ? "desc" : "asc"
   return
  }
  serverSort.value.by = by
  serverSort.value.direction = "desc"
}

const serverSort = ref({
   by: null,
   direction: "desc",
 })

 const sortedServers = computed(() => {
   const servers = [...visibleServers.value]

   if (serverSort.value.by === "players") {
     const direction = serverSort.value.direction === "asc" ? 1 : -1

     servers.sort((a, b) => {
       const playerDiff = (Number(a.players) || 0) - (Number(b.players) || 0)

       if (playerDiff !== 0) return playerDiff * direction

       return String(b.strippedName || "").localeCompare(
         String(a.strippedName || ""),
         undefined,
         { sensitivity: "base" },
       )
     })
   } else if (serverSort.value.by === "title") {
      const direction = serverSort.value.direction === "asc" ? 1 : -1
  
      servers.sort((b, a) => {
        const titleA = String(a.strippedName || "")
        const titleB = String(b.strippedName || "")
  
        return titleA.localeCompare(titleB, undefined, { sensitivity: "base" }) * direction
      })
    } else if (serverSort.value.by === "mapName") {
      const direction = serverSort.value.direction === "asc" ? 1 : -1
  
      servers.sort((b, a) => {
        const mapA = String(a.mapName || "")
        const mapB = String(b.mapName || "")
  
        return mapA.localeCompare(mapB, undefined, { sensitivity: "base" }) * direction
      })
    } else if (serverSort.value.by === "location") {
      const direction = serverSort.value.direction === "asc" ? 1 : -1
  
      servers.sort((b, a) => {
        const locA = String(a.location || "")
        const locB = String(b.location || "")
  
        return locA.localeCompare(locB, undefined, { sensitivity: "base" }) * direction
      })
   }

   return servers
 })

 const renderedServers = computed(() => {
   return sortedServers.value.slice(0, renderedServerCount.value)
 })

const filtersRailStyle = computed(() => {
  if (!filtersRailMaxHeight.value) return null
  return {
    maxHeight: filtersRailMaxHeight.value,
  }
})

function updateFiltersRailMaxHeight() {
  const rail = filtersRail.value
  if (!rail) return

  const container = rail.closest(".content")
  if (!container) {
    filtersRailMaxHeight.value = ""
    return
  }

  const railRect = rail.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  const containerStyle = window.getComputedStyle(container)
  const containerPaddingBottom = Number.parseFloat(containerStyle.paddingBottom) || 0
  const topOffsetInContainer = railRect.top - containerRect.top
  const availableHeight = Math.floor(containerRect.height - containerPaddingBottom - topOffsetInContainer)

  filtersRailMaxHeight.value = availableHeight > 0 ? `${availableHeight}px` : ""
}

const k = 3

function updateNumber(key, value) {
  if (key === "sliderMaxModSize") {

    // (m/100^k) * x^k

    value = (getBiggestModSize() / Math.pow(100, k)) * Math.pow(value, k)
  }

  uiFilters.value = {
    ...uiFilters.value,
    [key]: Number(value || 0),
  }
  queueFilterUpdate()
}

const modSizeMaxConverted = computed(() => {
  // (100 * (x/m) ^ (1/k))

  return Math.round(100 * Math.pow((uiFilters.value.sliderMaxModSize || 0) / getBiggestModSize(), 1 / k))
})

function playerCountFilterKey(field) {
  return field === "min" ? "playerCountMin" : "playerCountMax"
}

function updatePlayerCountDraft(field, event) {
  const value = String(event?.target?.value ?? "").replace(/\D/g, "")
  if (event?.target) event.target.value = value
  playerCountDrafts.value = {
    ...playerCountDrafts.value,
    [field]: value,
  }
}

function restorePlayerCountDraft(field) {
  const key = playerCountFilterKey(field)
  playerCountDrafts.value = {
    ...playerCountDrafts.value,
    [field]: String(uiFilters.value[key] ?? 0),
  }
}

function commitPlayerCount(field) {
  const key = playerCountFilterKey(field)
  const draft = playerCountDrafts.value[field]

  if (draft === "") {
    restorePlayerCountDraft(field)
    return
  }

  const value = Math.max(0, Math.trunc(Number(draft)))
  uiFilters.value = {
    ...uiFilters.value,
    [key]: value,
  }
  playerCountDrafts.value = {
    ...playerCountDrafts.value,
    [field]: String(value),
  }
  applyFiltersNow()
}

function onSearch(value) {
  uiFilters.value = {
    ...uiFilters.value,
    searchText: value || "",
  }
  queueFilterUpdate()
}

function simpleFilterSelected(key, value) {
  return (uiFilters.value[key] || []).includes(value)
}

function toggleSimpleFilter(key, value) {
  const current = uiFilters.value[key] || []
  uiFilters.value = {
    ...uiFilters.value,
    [key]: current.includes(value)
      ? current.filter(item => item !== value)
      : [...current, value],
  }
  queueFilterUpdate()
}

function setSelectionFilterMode(key, exclude) {
  if (uiFilters.value[key] === exclude) return
  uiFilters.value = {
    ...uiFilters.value,
    [key]: exclude,
  }
  queueFilterUpdate()
}

function tagSelected(tag) {
  return (uiFilters.value.selectedTags || []).some(selected => String(selected.raw || selected) === tag.raw)
}

function toggleTag(tag) {
  const current = uiFilters.value.selectedTags || []
  uiFilters.value = {
    ...uiFilters.value,
    selectedTags: tagSelected(tag)
      ? current.filter(selected => String(selected.raw || selected) !== tag.raw)
      : [...current, tag.raw],
  }
  queueFilterUpdate()
}

function updateMatchAll(value) {
  uiFilters.value = {
    ...uiFilters.value,
    matchAll: Boolean(value),
  }
  queueFilterUpdate()
}

function updatePlayerCountFilter(key, value) {
  if (key == "notEmpty" && uiFilters.value.emptyOnly === true) {
    uiFilters.value.emptyOnly = false
  }

  if (key == "emptyOnly" && uiFilters.value.notEmpty === true) {
    uiFilters.value.notEmpty = false
  }

  if (key == "notFull" && uiFilters.value.emptyOnly === true) {
    uiFilters.value.emptyOnly = false
  }

  if (key == "advancedPlayerCount" && value === false) {
    uiFilters.value.playerCountMin = 0
    uiFilters.value.playerCountMax = getBiggestPlayerCount()
  }

  if (key == "advancedPlayerCount" && value === true) {
    uiFilters.value.playerCountMin = 0
    uiFilters.value.playerCountMax = getBiggestPlayerCount()
  }

  uiFilters.value = {
    ...uiFilters.value,
    [key]: value,
  }
  queueFilterUpdate()
}

function showIncompatibleServers() {
  uiFilters.value = {
    ...uiFilters.value,
    showIncompatible: true,
  }
  applyFiltersNow()
}

function normalizeFilters(filters = {}) {
  const source = filters || {}
  return {
    searchText: String(source.searchText || ""),
    playerCountMin: Number(source.playerCountMin || 0),
    playerCountMax: Number(source.playerCountMax || 0),
    sliderMaxModSize: Number(source.sliderMaxModSize || 0),
    selectedMaps: Array.isArray(source.selectedMaps) ? [...source.selectedMaps] : [],
    selectedServerVersions: Array.isArray(source.selectedServerVersions) ? [...source.selectedServerVersions] : [],
    selectedTags: Array.isArray(source.selectedTags)
      ? source.selectedTags
        .map(tag => (typeof tag === "string" ? tag : String(tag?.raw || "")))
        .filter(Boolean)
      : [],
    excludeSelectedTags: Boolean(source.excludeSelectedTags),
    selectedServerLocations: Array.isArray(source.selectedServerLocations) ? [...source.selectedServerLocations] : [],
    excludeSelectedServerLocations: Boolean(source.excludeSelectedServerLocations),
    excludeSelectedMaps: Boolean(source.excludeSelectedMaps),
    matchAll: Boolean(source.matchAll),
    emptyOnly: Boolean(source.emptyOnly),
    notFull: Boolean(source.notFull),
    notEmpty: Boolean(source.notEmpty),
    advancedPlayerCount: Boolean(source.advancedPlayerCount),
    showIncompatible: Boolean(source.showIncompatible),
  }
}

const filtered = computed(() => {
  const currentFilters = normalizeFilters(uiFilters.value)
  DEFAULT_FILTERS.sliderMaxModSize = getBiggestModSize()
  DEFAULT_FILTERS.playerCountMax = getBiggestPlayerCount()

  return JSON.stringify(currentFilters) !== JSON.stringify(DEFAULT_FILTERS)
})

function queueFilterUpdate() {
  if (applyFiltersDebounceTimer) {
    clearTimeout(applyFiltersDebounceTimer)
  }
  applyFiltersDebounceTimer = setTimeout(() => {
    applyFiltersDebounceTimer = null
    updateFilter(normalizeFilters(uiFilters.value))
  }, FILTERS_DEBOUNCE_MS)
}

function applyFiltersNow() {
  if (applyFiltersDebounceTimer) {
    clearTimeout(applyFiltersDebounceTimer)
    applyFiltersDebounceTimer = null
  }
  updateFilter(normalizeFilters(uiFilters.value))
}

function growRenderedServers(batchSize = RENDER_BATCH_COUNT) {
  const total = visibleServers.value.length
  if (renderedServerCount.value >= total) return false
  renderedServerCount.value = Math.min(total, renderedServerCount.value + batchSize)
  return true
}

function resetRenderedServers() {
  renderedServerCount.value = Math.min(INITIAL_RENDER_COUNT, visibleServers.value.length)
}

function ensureRenderedServersFillContainer(maxIterations = 8) {
  const tbody = serversTbody.value
  if (!tbody) return

  let iterations = 0
  while (iterations < maxIterations && tbody.scrollHeight <= tbody.clientHeight + 2) {
    const grew = growRenderedServers()
    if (!grew) break
    iterations += 1
  }
}

function onServersScroll(event) {
  const tbody = event?.target
  if (!tbody) return

  const nearBottom = tbody.scrollTop + tbody.clientHeight >= tbody.scrollHeight - RENDER_SCROLL_THRESHOLD_PX
  if (!nearBottom) return

  const grew = growRenderedServers()
  if (grew) {
    nextTick(() => ensureRenderedServersFillContainer(2))
  }
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function serverTitleMarkup(server) {
  const raw = String(server?.sname || server?.strippedName || "")
  if (!raw) return ""

  const tokens = raw.split(/(\^.)/g)
  let result = ""
  let currentText = ""
  const activeClasses = new Set()

  const flushText = () => {
    if (!currentText) return
    const classList = Array.from(activeClasses)
    const encoded = escapeHtml(currentText)
    result += classList.length
      ? `<span class="${classList.join(" ")}">${encoded}</span>`
      : encoded
    currentText = ""
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]
    const nextToken = (tokens[index + 1] || "").trim()

    if (/^\^.$/.test(token)) {
      flushText()

      if (token === "^r") {
        activeClasses.clear()
        continue
      }

      if (token === "^p") {
        result += "<br>"
        continue
      }

      if (token === "^*") {
        const icon = bngIcons?.[nextToken]
        if (icon?.fileSvg) {
          result += `<img class="server-title-icon" src="/ui/ui-vue/src/assets/fonts/bngIcons/${icon.fileSvg}" alt="" aria-hidden="true" />`
        }
        index += 1
        continue
      }

      const mappedClass = BEAMMP_TEXT_STYLE_MAP[token]
      if (mappedClass?.startsWith("color-")) {
        for (const className of [...activeClasses]) {
          if (className.startsWith("color-")) {
            activeClasses.delete(className)
          }
        }
        activeClasses.add(mappedClass)
      } else if (mappedClass) {
        activeClasses.add(mappedClass)
      }
      continue
    }

    currentText += token
  }

  flushText()
  return result
}

function playerNames(server) {
  const list = String(server?.playerslist || "")
    .replace(/^Current players:\s*/i, "")
    .trim()
  if (!list) return []
  return list
    .split(/[;,]/)
    .map(name => name.trim())
    .filter(Boolean)
}

function locationFlag(location) {
  const code = String(location || "--").trim().toLowerCase()
  const safeCode = /^[a-z]{2}(?:-[a-z]{3})?$/.test(code) ? code : "--"
  return `/ui/assets/BeamMP/flags/${safeCode}.png`
}

function useFallbackFlag(event) {
  const image = event.currentTarget
  image.onerror = null
  image.src = "/ui/assets/BeamMP/flags/--.png"
}

function scrollServerTitle(event) {
  const viewport = event.currentTarget
  if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return

  viewport.scrollTo({ left: 0, behavior: "auto" })
  window.clearTimeout(viewport._beammpScrollTimer)
  viewport._beammpScrollTimer = window.setTimeout(() => {
    viewport.scrollTo({ left: viewport.scrollWidth, behavior: "smooth" })
  }, 0)
}

function resetServerTitleScroll(event) {
  const viewport = event.currentTarget
  if (!viewport) return

  window.clearTimeout(viewport._beammpScrollTimer)
  viewport.scrollTo({ left: 0, behavior: "smooth" })
}

function serverCategoryClass(server) {
  if (server?.official) return "category-official"
  if (server?.featured) return "category-featured"
  if (server?.partner) return "category-partner"
  if (isFavorite(server)) return "category-favorite"
  return ""
}

// "unknown" (no version in the list) stays joinable: the launcher explains a refused join
function isJoinable(server) {
  return !joinProblem(server)
}

async function join(server) {
  if (!server) return
  await connectToServer(server.ip, server.port, server.sname)
}

function syncView() {
  const view = String(route.params.view || "servers")
  setView(view)
}

watch(() => route.params.view, syncView, { immediate: true })

watch(
  () => state.filters.value,
  filters => {
    uiFilters.value = normalizeFilters(filters)
    playerCountDrafts.value = {
      min: String(uiFilters.value.playerCountMin),
      max: String(uiFilters.value.playerCountMax),
    }
  },
  { deep: true, immediate: true },
)

watch(
  visibleServers,
  async () => {
    const tbody = serversTbody.value
    const savedScrollTop = tbody ? tbody.scrollTop : 0

    resetRenderedServers()
    await nextTick()

    if (tbody) {
      if (savedScrollTop === 0 && tbody.scrollTop === 0) {
        tbody.scrollTop = 0
      } else {
        tbody.scrollTop = savedScrollTop
      }
    }
    ensureRenderedServersFillContainer()
  },
  { immediate: true },
)

onMounted(async () => {
  await nextTick()
  updateFiltersRailMaxHeight()
  ensureRenderedServersFillContainer()

  const rail = filtersRail.value
  const container = rail?.closest(".content")
  if (container && "ResizeObserver" in window) {
    filtersRailResizeObserver = new ResizeObserver(() => updateFiltersRailMaxHeight())
    filtersRailResizeObserver.observe(container)
  }

  window.addEventListener("resize", updateFiltersRailMaxHeight)
})

onBeforeUnmount(() => {
  if (applyFiltersDebounceTimer) {
    clearTimeout(applyFiltersDebounceTimer)
    applyFiltersDebounceTimer = null
  }
  if (filtersRailResizeObserver) {
    filtersRailResizeObserver.disconnect()
    filtersRailResizeObserver = null
  }
  window.removeEventListener("resize", updateFiltersRailMaxHeight)
})
</script>

<style lang="scss">
@import url("/ui/assets/BeamMP/shared_styles/formatCodes.css");
</style>

<style scoped lang="scss">
.servers-wrap {
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
}

.browser-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(22rem, 25vw, 29rem);
  gap: 0.45rem;
  align-items: start;
  height: 100%;
  min-height: 0;
}

.server-pane {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

.toolbar {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.55rem;
  align-items: center;
  min-height: 3.5rem;
  padding: 0.6rem 0.7rem;
  margin-bottom: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--bng-corners-2);
  background:
    linear-gradient(180deg, rgba(60, 66, 75, 0.96), rgba(44, 49, 57, 0.96)),
    radial-gradient(circle at 12% 0%, rgba(var(--bng-orange-500-rgb), 0.15), transparent 38%);
}

.toolbar-main {
  display: flex;
  min-width: 0;
  gap: 0.65rem;
  align-items: center;
  flex-wrap: nowrap;
}

.search-field {
  position: relative;
  flex: 1 1 22rem;
  min-width: 12rem;
}

.search-icon {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 0.85rem;
  width: 1.15rem;
  height: 1.15rem;
  color: rgba(220, 226, 232, 0.58);
  pointer-events: none;
  transform: translateY(-50%);
  transition: color 150ms ease;
}

.search-field:focus-within .search-icon {
  color: var(--bng-orange-400);
}

.search-input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 2.55rem;
  padding-left: 2.55rem !important;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: var(--bng-corners-1);
  color: var(--bng-off-white);
  background: rgba(17, 21, 27, 0.76);
  text-align: left;
  transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease;
}

.search-input::placeholder {
  color: rgba(220, 226, 232, 0.56);
  text-align: left;
}

.search-input:focus {
  border-color: rgba(var(--bng-orange-500-rgb), 0.8);
  background: rgba(17, 21, 27, 0.94);
  box-shadow: 0 0 0 2px rgba(var(--bng-orange-500-rgb), 0.16);
}

.search-input::-webkit-search-cancel-button {
  cursor: pointer;
}

.clear-search-btn {
  display: inline-flex;
  width: 2.55rem;
  min-width: 2.55rem;
  min-height: 2.55rem;
  align-items: center;
  justify-content: center;
  padding: 0;
  --bng-bg-enabled: var(--bng-add-red-600);
  --bng-bg-hover: var(--bng-add-red-500);
  --bng-bg-active: var(--bng-add-red-700);
  --bng-bg-border-enabled: transparent;
  --bng-bg-border-hover: transparent;
  --bng-bg-border-active: transparent;
  --bng-text-enabled: white;
  --bng-text-hover: white;
  --bng-text-active: white;
  --bng-bg-enabled-opacity: 1;
  --bng-bg-hover-opacity: 1;
  color: white !important;
}

.clear-search-icon {
  width: 1rem;
  height: 1rem;
}

.refresh-btn {
  display: inline-flex;
  min-height: 2.55rem;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding-inline: 1rem;
  font-weight: 600;
  transition: filter 150ms ease, transform 150ms ease;
}

.refresh-btn:hover {
  filter: brightness(1.08);
}

.refresh-btn:active {
  transform: translateY(1px);
}

.refresh-icon {
  width: 1rem;
  height: 1rem;
}

.refresh-btn,
.clear-recents-btn {
  flex: 0 0 auto;
}

.server-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.55rem;
  padding: 0 1rem;
  border: 1px solid rgba(var(--bng-orange-500-rgb), 0.35);
  border-radius: var(--bng-corners-1);
  color: var(--bng-cool-gray-100);
  background: rgba(0, 0, 0, 0.28);
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
}

.filters-rail {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  box-sizing: border-box;
  min-height: 0;
  max-height: 100%;
  padding: 0.75rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--bng-corners-2);
  background: rgba(50, 57, 66, 0.94);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.rail-title {
  position: relative;
  margin: 0;
  padding: 0.05rem 0 0.1rem 1rem;
  color: var(--bng-off-white);
  font-size: 1.15rem;
  font-style: italic;

  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 0.38rem;
    background: var(--bng-orange-500);
    transform: skew(-12deg);
  }
}

.reset-button {
  width: 100%;
}

.filter-group {
  min-width: 0;
  padding-top: 0.2rem;

  h3 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    position: relative;
    margin: 0 0 0.45rem;
    padding-left: 0.8rem;
    color: var(--bng-off-white);
    font-size: 0.95rem;
    font-style: italic;

    &::before {
      content: "";
      position: absolute;
      left: 0;
      top: 0.05rem;
      bottom: 0.05rem;
      width: 0.28rem;
      background: var(--bng-orange-500);
      transform: skew(-12deg);
    }
  }
}

.filter-mode {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}

.filter-mode__option {
  padding: 0.16rem 0.32rem;
  font-size: 0.62rem;
  white-space: nowrap;
}

.filter-options {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 0.3rem;
}

.filter-option {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.42rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--bng-corners-1);
  color: var(--bng-cool-gray-200);
  background: rgba(22, 29, 36, 0.62);
  font: inherit;
  font-size: 0.7rem;
  cursor: pointer;

  &:hover {
    border-color: rgba(var(--bng-orange-500-rgb), 0.7);
  }

  &.active {
    border-color: rgba(255, 255, 255, 0.32);
    color: var(--bng-off-white);
    background: rgba(82, 94, 105, 0.88);

    &::after {
      content: "✓";
      margin-left: 0.15rem;
      font-weight: 700;
    }
  }
}

.filter-option--location img {
  width: auto;
  height: 0.8rem;
  max-width: 1.5rem;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin-bottom: 0.35rem;
  color: var(--bng-cool-gray-200);
  font-size: 0.76rem;
  font-weight: 600;
}

.number-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 2.35rem;
  padding: 0.4rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: var(--bng-corners-1);
  outline: 0;
  color: var(--bng-off-white);
  background: rgba(14, 18, 24, 0.88);
  font: inherit;

  &:hover {
    border-color: rgba(255, 255, 255, 0.4);
  }

  &:focus {
    border-color: var(--bng-orange-500);
    box-shadow: 0 0 0 0.12rem rgba(var(--bng-orange-500-rgb), 0.32);
  }
}

.range-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 4.5rem;
  gap: 0.6rem;
  align-items: center;
  color: var(--bng-cool-gray-100);
  font-size: 0.76rem;
  text-align: right;
}

.range-input {
  width: 100%;
  accent-color: var(--bng-orange-500);
}

.match-all {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.35rem;
  padding: 0.35rem 0.55rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--bng-corners-1);
  background: rgba(255, 255, 255, 0.04);
  cursor: pointer;

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  strong,
  small {
    display: block;
  }

  small {
    margin-top: 0.08rem;
    color: var(--bng-cool-gray-300);
    font-size: 0.72rem;
  }

  input:checked+.checkmark {
    border-color: var(--bng-orange-500);
    background: var(--bng-orange-500);

    &::after {
      opacity: 1;
    }
  }

  input:focus-visible+.checkmark {
    box-shadow: 0 0 0 0.12rem rgba(var(--bng-orange-500-rgb), 0.35);
  }
}

.checkmark {
  position: relative;
  flex: 0 0 1.15rem;
  width: 1.15rem;
  height: 1.15rem;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 0.2rem;
  background: rgba(0, 0, 0, 0.35);

  &::after {
    content: "";
    position: absolute;
    left: 0.32rem;
    top: 0.12rem;
    width: 0.3rem;
    height: 0.58rem;
    border: solid white;
    border-width: 0 0.13rem 0.13rem 0;
    transform: rotate(45deg);
    opacity: 0;
  }
}

.servers-table {
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  border-collapse: collapse;
  background: rgba(42, 47, 54, 0.42);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);

  thead,
  tbody {
    display: block;
  }

  tbody {
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
  }

  thead tr,
  tbody tr {
    display: table;
    width: 100%;
    table-layout: fixed;
  }

  thead th:nth-child(1),
  .server-row td:nth-child(1) {
    width: 0.1rem;
  }

  thead th:nth-child(2),
  .server-row td:nth-child(2) {
    width: 60%;
  }

  thead th:nth-child(3),
  .server-row td:nth-child(3) {
    width: 22%;
  }

  thead th:nth-child(4),
  .server-row td:nth-child(4) {
    width: 1rem;
  }

  th,
  td {
    padding: 0.26rem 0.42rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    text-align: left;
  }

  thead th {
    text-align: center;
  }
}

.recent-empty-row {
  display: flex !important;
  width: 100%;
  height: 100%;
  min-height: 20rem;
  table-layout: auto !important;
}

.recent-empty-row td {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  padding: 2rem !important;
  border: 0;
  text-align: center !important;
}

.recent-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.recent-empty-state img {
  display: block;
  width: min(9rem, 45vw);
  height: auto;
  object-fit: contain;
}

.recent-empty-state p {
  margin: 0;
  color: var(--bng-cool-gray-100);
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
}

.server-row {
  cursor: pointer;
  box-shadow: inset 0.22rem 0 transparent;
  transition: background-color 120ms ease, box-shadow 120ms ease;
  content-visibility: auto;
  contain-intrinsic-size: auto 2rem;
  font-size: 0.82rem;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  &.category-official {
    background: rgba(var(--bng-orange-500-rgb), 0.2);
    box-shadow: inset 0.22rem 0 rgba(var(--bng-orange-500-rgb), 0.95);
  }

  &.category-featured {
    background: rgba(var(--bng-add-green-550-rgb), 0.2);
    box-shadow: inset 0.22rem 0 rgba(var(--bng-add-green-550-rgb), 0.95);
  }

  &.category-partner {
    background: rgba(var(--bng-add-blue-500-rgb), 0.2);
    box-shadow: inset 0.22rem 0 rgba(var(--bng-add-blue-500-rgb), 0.95);
  }

  &.category-favorite {
    background: rgba(var(--bng-ter-yellow-500-rgb), 0.16);
    box-shadow: inset 0.22rem 0 rgba(var(--bng-ter-yellow-500-rgb), 0.95);
  }

  &.category-official:hover {
    background: rgba(var(--bng-orange-500-rgb), 0.3);
  }

  &.category-featured:hover {
    background: rgba(var(--bng-add-green-550-rgb), 0.3);
  }

  &.category-partner:hover {
    background: rgba(var(--bng-add-blue-500-rgb), 0.3);
  }
}

.location-cell {
  width: 1rem;
  text-align: center !important;
}

.title-cell {
  min-width: 18rem;
  overflow: hidden;
}

.server-title {
  display: block;
  min-width: 0;
  max-width: 100%;
  white-space: nowrap;
}

.server-title-viewport {
  overflow-x: hidden;
  overflow-y: hidden;
  text-overflow: clip;
  scrollbar-width: none;
  -ms-overflow-style: none;
  cursor: default;
}

.server-title-viewport::-webkit-scrollbar {
  display: none;
}

.server-title-content {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  line-height: 1.1;
  width: max-content;
  min-width: 100%;
}

.server-title-icon {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
  object-fit: contain;
}

.location-flag {
  display: block;
  width: auto;
  height: 1rem;
  max-width: 2rem;
  margin: 0 auto;
  object-fit: contain;
  border-radius: 0.1rem;
  box-shadow: 0 0.08rem 0.2rem rgba(0, 0, 0, 0.45);
}

.filter-option-icon--beamng {
  width: 1rem;
  height: 1rem;
  display: inline-block;
  flex: 0 0 1rem;
  background-color: var(--bng-orange-400);
  -webkit-mask: url("/ui/ui-vue/src/assets/fonts/bngIcons/svg/beamNG.svg") center / contain no-repeat;
  mask: url("/ui/ui-vue/src/assets/fonts/bngIcons/svg/beamNG.svg") center / contain no-repeat;
}

.selected {
  background: rgba(var(--bng-orange-500-rgb), 0.25);
}

.details {
  margin: 0;
  padding: 0.8rem;
  border-radius: 0;
  background: rgba(17, 17, 17, 0.7);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.details-row td {
  padding: 0 !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.details-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 0.75rem;
}

.info-panel,
.players-panel,
.mods-panel {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: var(--bng-corners-1);
  padding: 0.65rem;
}

.server-title {
  margin: 0;
  font-size: 1.05rem;
}

.server-title--detail {
  gap: 0.4rem;
  font-size: 1.1rem;
}

.section-header {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  color: var(--bng-cool-gray-100);
}

.description-table {
  width: 100%;
  border-collapse: collapse;

  th,
  td {
    padding: 0.22rem 0;
    border: 0;
    vertical-align: top;
  }

  th {
    width: 8rem;
    color: var(--bng-cool-gray-200);
    font-weight: 600;
  }
}

.desc-cell {
  white-space: pre-wrap;
  word-break: break-word;
}

.tag-list-container {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.chip {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 999px;
  padding: 0.2rem 0.5rem;
  font-size: 0.82rem;
}

.chip-player {
  background: rgba(var(--bng-orange-500-rgb), 0.2);
  border-color: rgba(var(--bng-orange-500-rgb), 0.45);
}

.muted {
  color: var(--bng-cool-gray-300);
}

// servers this launcher can't join (older or newer network protocol)
.server-row.incompatible td {
  opacity: 0.45;
}

.incompatible-notice {
  margin: 0.5rem 0;
  padding: 0.5rem 0.75rem;
  border-left: 0.22rem solid rgba(var(--bng-orange-500-rgb), 0.95);
  background: rgba(var(--bng-orange-500-rgb), 0.12);

  small {
    display: block;
    color: var(--bng-cool-gray-300);
  }
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 1180px) {
  .toolbar {
    grid-template-columns: 1fr;
  }

  .toolbar-main {
    flex-wrap: wrap;
  }

  .server-count {
    justify-self: end;
  }

  .browser-layout {
    grid-template-columns: minmax(0, 1fr) 20rem;
  }
}

@media (max-width: 900px) {
  .browser-layout {
    grid-template-columns: 1fr;
  }

  .filters-rail {
    position: static;
    max-height: none;
  }

  .details-grid {
    grid-template-columns: 1fr;
  }
}
</style>
