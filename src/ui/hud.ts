import { isWallCell } from "../gameplay/cells";
import type { SpriteFrameRect } from "../render/spriteAtlas";
import type { PackItem } from "../content/slice";

export type EffectKind = "none" | "damage" | "heal" | "fallen";

export type HudCommand = "interact" | "attack" | "ranged" | "first-aid" | "map" | "pack";
export type OverlayKind = "map" | "pack" | "resonance";

export interface SoundState {
  muted: boolean;
  supported: boolean;
}

export interface PartyMemberView {
  slot: number;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  effect: EffectKind;
}

export interface EnemyView {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  x: number;
  y: number;
}

export interface HudController {
  setArea(name: string): void;
  setTime(label: string): void;
  setSound(state: SoundState): void;
  onSoundToggle(handler: () => void): void;
  setPortrait(spriteId: string, frame: SpriteFrameRect, atlasUrl: string): void;
  setPortraitImage(spriteId: string, imageUrl: string, slot?: number): void;
  setGlyph(command: HudCommand, frame: SpriteFrameRect, atlasUrl: string): void;
  setFacing(dir: number): void;
  setMessage(text: string): void;
  setPartyMember(view: PartyMemberView): void;
  setPortraitEffect(slot: number, kind: EffectKind, damageAmount?: number): void;
  setEnemy(view: EnemyView): void;
  setPackItems(items: readonly PackItem[]): void;
  setMap(
    map: readonly string[],
    playerX: number,
    playerY: number,
    discovered: ReadonlySet<string>,
  ): void;
  setResonanceProgress(progress: number): void;
  setCastable(slot: number, canCast: boolean): void;
  showOverlay(kind: OverlayKind | null): void;
  activeOverlay(): OverlayKind | null;
  onCommand(handler: (command: HudCommand) => void): void;
  onPackItemUse(handler: (id: string) => void): void;
}

const COMPASS_POINTS = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"] as const;
const COMMANDS: readonly HudCommand[] = ["interact", "attack", "ranged", "first-aid", "map", "pack"];

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`HUD element not found: ${selector}`);
  return element;
}

export function createHud(): HudController {
  const hudEl = requireElement<HTMLElement>("#hud");

  // One-time DOM restructuring for the CSS grid HUD: the top bar and the
  // status message live inside the command rail so the grid cells stay
  // viewport (empty/transparent) | command-rail / bottom-panel. Moved once
  // at init — no per-frame DOM work.
  const hudTop = requireElement<HTMLElement>(".hud-top");
  const messageEl = requireElement<HTMLElement>("#hud-message");
  const commandRail = requireElement<HTMLElement>(".command-rail");
  commandRail.prepend(hudTop);
  hudTop.after(messageEl);

  // URL-driven visual look: ?look=f | g | h | i. Anything else (including
  // absent) defaults to look i (Pine Forest & Clearing + full right panel),
  // so no-param and ?look=i are pixel-identical. Look f is the full-height
  // right-side panel without frame styling; looks g/h/i layer their own frame
  // styling on top of that same panel. Everything is CSS-driven through
  // data-look on #hud; there is no per-frame JS.
  const look = new URLSearchParams(location.search).get("look");
  type HudLook = "f" | "g" | "h" | "i";
  const hudLook: HudLook =
    look === "f" || look === "g" || look === "h" || look === "i" ? look : "i";
  hudEl.dataset.look = hudLook;

  const areaName = requireElement<HTMLElement>("#area-name");
  const compassReading = requireElement<HTMLElement>("#compass-reading");
  const timeLabel = requireElement<HTMLElement>("#time-label");
  const soundToggle = requireElement<HTMLButtonElement>("#sound-toggle");
  const soundState = requireElement<HTMLElement>("#sound-state");
  const messageElement = requireElement<HTMLElement>("#hud-message");
  const mapOverlay = requireElement<HTMLElement>("#map-overlay");
  const packOverlay = requireElement<HTMLElement>("#pack-overlay");
  const mapGrid = requireElement<HTMLElement>("#map-grid");
  const packList = requireElement<HTMLElement>("#pack-list");
  const resonanceOverlay = requireElement<HTMLElement>("#resonance-overlay");
  const resonanceFill = requireElement<HTMLElement>("#resonance-fill");
  const portrait = requireElement<HTMLElement>(".portrait[data-portrait]");

  const partySlots = new Map<number, HTMLElement>();
  const damageNumbers = new Map<number, HTMLElement>();
  for (let slot = 0; slot < 5; slot++) {
    const slotEl = requireElement<HTMLElement>(`.party-slot[data-slot="${slot}"]`);
    partySlots.set(slot, slotEl);

    // One damage-number element per slot that carries a portrait, created once
    // at init and reused for every hit. Kept hidden (opacity 0) until shown.
    const portraitEl = slotEl.querySelector<HTMLElement>(".portrait");
    if (portraitEl) {
      const number = document.createElement("span");
      number.className = "damage-number";
      number.setAttribute("aria-hidden", "true");
      portraitEl.appendChild(number);
      damageNumbers.set(slot, number);
    }
  }

  const glyphs = new Map<HudCommand, HTMLElement>();
  for (const command of COMMANDS) {
    glyphs.set(command, requireElement<HTMLElement>(`.command-glyph[data-glyph="${command}"]`));
  }
  const commandButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".command"));

  let currentOverlay: OverlayKind | null = null;
  let lastFacing = "";
  let lastMessage: string | null = null;
  let packItems: readonly PackItem[] = [];
  let mapState: {
    map: readonly string[];
    playerX: number;
    playerY: number;
    discovered: ReadonlySet<string>;
  } | null = null;
  const effectTimers = new Map<number, ReturnType<typeof setTimeout>>();
  let packItemUseHandler: ((id: string) => void) | null = null;
  const castableBySlot = new Map<number, boolean>();

  function renderPack() {
    packList.replaceChildren();
    if (packItems.length === 0) {
      const empty = document.createElement("p");
      empty.className = "pack-empty";
      empty.textContent = "Pack is empty";
      packList.append(empty);
      return;
    }
    for (const item of packItems) {
      const entry = document.createElement("div");
      entry.className = "pack-item";
      entry.dataset.itemId = item.id;
      entry.textContent = item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name;
      if (packItemUseHandler) {
        const useHandler = packItemUseHandler;
        entry.addEventListener("click", () => useHandler(item.id));
      }
      packList.append(entry);
    }
  }

  function renderMap() {
    if (!mapState) return;
    const { map, playerX, playerY, discovered } = mapState;
    const columns = map[0]?.length ?? 0;
    mapGrid.style.gridTemplateColumns = `repeat(${columns}, 24px)`;
    const fragment = document.createDocumentFragment();
    const playerTileX = Math.floor(playerX);
    const playerTileY = Math.floor(playerY);
    for (let y = 0; y < map.length; y++) {
      const row = map[y];
      for (let x = 0; x < row.length; x++) {
        const cell = document.createElement("div");
        cell.className = "map-cell";
        const isDiscovered = discovered.has(`${x},${y}`);
        const isWall = isWallCell(row[x]);
        if (isDiscovered) {
          cell.classList.add("is-discovered");
          cell.classList.add(isWall ? "is-wall" : "is-floor");
          if (row[x] === "w" || row[x] === "W" || row[x] === "o") cell.classList.add("is-water");
        }
        if (x === playerTileX && y === playerTileY) {
          cell.classList.add("is-player");
          cell.setAttribute("aria-label", "You are here");
        }
        fragment.append(cell);
      }
    }
    mapGrid.replaceChildren(fragment);
  }

  function renderResonance() {
    // Resonance magic system: no visible progress rendering in this slice.
    // Called when resonance progress updates while the resonance overlay is open.
  }

  function showDamageNumber(slot: number, amount: number) {
    const number = damageNumbers.get(slot);
    if (!number) return;
    number.textContent = `-${amount}`;
    // Restart the float + fade animation on every hit, even when one is
    // already playing, so rapid successive hits each show a number.
    number.classList.remove("float");
    void number.getBoundingClientRect();
    number.classList.add("float");
    // The animation ends at opacity 0 (forwards fill), so the number hides
    // itself after ~1 second with no per-frame JS.
  }

  return {
    setArea(name) {
      areaName.textContent = name;
    },
    setTime(label) {
      timeLabel.textContent = label;
    },
    setSound(state) {
      soundToggle.dataset.muted = String(state.muted);
      soundState.textContent = !state.supported ? "unavailable" : state.muted ? "off" : "on";
      soundToggle.setAttribute(
        "aria-label",
        !state.supported
          ? "Sound unavailable"
          : state.muted
            ? "Sound off. Press N to turn sound on."
            : "Sound on. Press N to mute.",
      );
    },
    onSoundToggle(handler) {
      soundToggle.addEventListener("click", handler);
    },
    setPortrait(_spriteId, frame, atlasUrl) {
      portrait.style.backgroundImage = `url("${atlasUrl}")`;
      portrait.style.backgroundPosition = `-${frame.x}px -${frame.y}px`;
      portrait.style.width = `${frame.w}px`;
      portrait.style.height = `${frame.h}px`;
    },
    setPortraitImage(_spriteId, imageUrl, slot = 0) {
      if (slot === 0) {
        portrait.style.backgroundImage = `url("${imageUrl}")`;
        portrait.style.backgroundPosition = "center";
        portrait.style.backgroundSize = "cover";
        portrait.style.backgroundRepeat = "no-repeat";
        return;
      }

      const slotEl = partySlots.get(slot);
      if (!slotEl) return;
      let portraitEl = slotEl.querySelector<HTMLElement>(".portrait");
      if (!portraitEl) {
        portraitEl = document.createElement("span");
        portraitEl.className = "portrait";
        slotEl.insertBefore(portraitEl, slotEl.firstChild);
      }

      portraitEl.style.backgroundImage = `url("${imageUrl}")`;
      portraitEl.style.backgroundPosition = "center";
      portraitEl.style.backgroundSize = "cover";
      portraitEl.style.backgroundRepeat = "no-repeat";
    },
    setGlyph(command, frame, atlasUrl) {
      const glyph = glyphs.get(command);
      if (!glyph) return;
      glyph.style.backgroundImage = `url("${atlasUrl}")`;
      glyph.style.backgroundPosition = `-${frame.x}px -${frame.y}px`;
      glyph.style.width = `${frame.w}px`;
      glyph.style.height = `${frame.h}px`;
    },
    setFacing(dir) {
      const degrees = (((dir * 180) / Math.PI) % 360 + 360) % 360;
      const point = COMPASS_POINTS[Math.round(degrees / 45) % 8];
      if (point === lastFacing) return;
      lastFacing = point;
      compassReading.textContent = point;
    },
    setMessage(text) {
      if (text === lastMessage) return;
      lastMessage = text;
      messageElement.textContent = text;
    },
    setPartyMember({ slot, name, hp, maxHp, alive, effect }) {
      const slotEl = partySlots.get(slot);
      if (!slotEl) return;
      const portraitEl = slotEl.querySelector<HTMLElement>(".portrait");
      const nameEl = slotEl.querySelector<HTMLElement>(".party-name");
      const fillEl = slotEl.querySelector<HTMLElement>(".hp-fill");
      const textEl = slotEl.querySelector<HTMLElement>(".hp-text");

      slotEl.dataset.alive = String(alive);
      slotEl.classList.toggle("is-active", slot === 0);
      slotEl.classList.toggle("is-empty", !name);
      slotEl.classList.toggle("is-fallen", effect === "fallen" || !alive);

      if (portraitEl) {
        if (effect === "fallen") portraitEl.classList.add("is-fallen");
        else portraitEl.classList.remove("is-fallen");
      }
      if (nameEl) {
        if (!alive) nameEl.textContent = "Fallen";
        else if (name) nameEl.textContent = name;
        else nameEl.textContent = "Empty";
      }
      if (fillEl && maxHp > 0) {
        fillEl.style.width = `${Math.round((hp / maxHp) * 100)}%`;
      }
      if (textEl) {
        textEl.textContent = name ? `${hp} / ${maxHp}` : "";
      }
      slotEl.setAttribute(
        "aria-label",
        name
          ? `${name}, ${hp} of ${maxHp} health${alive ? "" : ", fallen"}`
          : "Empty party slot",
      );
    },

    setPortraitEffect(slot, kind, damageAmount?: number) {
      const slotEl = partySlots.get(slot);
      if (!slotEl) return;
      const portraitEl = slotEl.querySelector<HTMLElement>(".portrait");
      if (!portraitEl) return;

      // Clear any scheduled flash cleanup for this slot.
      const previous = effectTimers.get(slot);
      if (previous) clearTimeout(previous);
      effectTimers.delete(slot);

      portraitEl.classList.remove("damage-flash");

      if (kind === "damage") {
        // The wound mark persists until the next effect change (heal / fallen),
        // so it can be observed reliably — like a wound state on the portrait.
        portraitEl.classList.add("damage-flash");
        // Floating damage number, backward compatible: when no amount is
        // provided the flash alone is shown.
        if (damageAmount !== undefined) {
          showDamageNumber(slot, damageAmount);
        }
      }
      if (kind === "heal") {
        // Brief heal flash, then clear.
        portraitEl.classList.add("damage-flash");
        effectTimers.set(
          slot,
          setTimeout(() => {
            portraitEl.classList.remove("damage-flash");
            effectTimers.delete(slot);
          }, 600),
        );
      }
      // "fallen" and "none": leave damage-flash removed; setPartyMember owns
      // the is-fallen visual.
    },
    setEnemy(_view) {
      // Enemy presence and HP are observed through the snapshot; the HUD does
      // not render an enemy status bar in this slice. Kept for interface
      // symmetry and future overlay use.
      void _view;
    },
    setPackItems(items) {
      packItems = [...items];
      if (currentOverlay === "pack") renderPack();
    },
    setMap(map, playerX, playerY, discovered) {
      mapState = { map, playerX, playerY, discovered };
      if (currentOverlay === "map") renderMap();
    },
    setResonanceProgress(progress: number) {
      const percent = Math.round(progress * 100);
      resonanceFill.style.width = `${percent}%`;
      resonanceFill.setAttribute("aria-valuenow", String(percent));
      if (currentOverlay === "resonance") renderResonance();
    },
    setCastable(slot, canCast) {
      castableBySlot.set(slot, canCast);
    },
    showOverlay(kind) {
      currentOverlay = kind;
      mapOverlay.hidden = kind !== "map";
      packOverlay.hidden = kind !== "pack";
      resonanceOverlay.hidden = kind !== "resonance";
      if (kind === "map") renderMap();
      if (kind === "pack") renderPack();
      if (kind === "resonance") renderResonance();
    },
    activeOverlay() {
      return currentOverlay;
    },
    onCommand(handler) {
      for (const button of commandButtons) {
        button.addEventListener("click", () => {
          const command = button.dataset.command as HudCommand | undefined;
          if (command) handler(command);
        });
      }
    },
    onPackItemUse(handler) {
      packItemUseHandler = handler;
    },
  };
}
