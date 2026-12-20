import type { SpriteFrameRect } from "../render/spriteAtlas";

export type HudCommand = "interact" | "first-aid" | "map" | "pack";
export type OverlayKind = "map" | "pack";

export interface SoundState {
  muted: boolean;
  supported: boolean;
}

export interface HudController {
  setArea(name: string): void;
  setTime(label: string): void;
  setSound(state: SoundState): void;
  onSoundToggle(handler: () => void): void;
  setPortrait(spriteId: string, frame: SpriteFrameRect, atlasUrl: string): void;
  setGlyph(command: HudCommand, frame: SpriteFrameRect, atlasUrl: string): void;
  setFacing(dir: number): void;
  setMessage(text: string): void;
  setPack(items: readonly string[]): void;
  setMap(
    map: readonly string[],
    playerX: number,
    playerY: number,
    discovered: ReadonlySet<string>,
  ): void;
  showOverlay(kind: OverlayKind | null): void;
  activeOverlay(): OverlayKind | null;
  onCommand(handler: (command: HudCommand) => void): void;
}

const COMPASS_POINTS = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"] as const;
const COMMANDS: readonly HudCommand[] = ["interact", "first-aid", "map", "pack"];

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`HUD element not found: ${selector}`);
  return element;
}

export function createHud(): HudController {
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
  const portrait = requireElement<HTMLElement>(".portrait[data-portrait]");

  const glyphs = new Map<HudCommand, HTMLElement>();
  for (const command of COMMANDS) {
    glyphs.set(command, requireElement<HTMLElement>(`.command-glyph[data-glyph="${command}"]`));
  }
  const commandButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".command"));

  let currentOverlay: OverlayKind | null = null;
  let lastFacing = "";
  let lastMessage: string | null = null;
  let packItems: readonly string[] = [];
  let mapState: {
    map: readonly string[];
    playerX: number;
    playerY: number;
    discovered: ReadonlySet<string>;
  } | null = null;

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
      entry.textContent = item;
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
        const isWall = row[x] === "1";
        if (isDiscovered) {
          cell.classList.add("is-discovered");
          cell.classList.add(isWall ? "is-wall" : "is-floor");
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
    setPack(items) {
      packItems = [...items];
      if (currentOverlay === "pack") renderPack();
    },
    setMap(map, playerX, playerY, discovered) {
      mapState = { map, playerX, playerY, discovered };
      if (currentOverlay === "map") renderMap();
    },
    showOverlay(kind) {
      currentOverlay = kind;
      mapOverlay.hidden = kind !== "map";
      packOverlay.hidden = kind !== "pack";
      if (kind === "map") renderMap();
      if (kind === "pack") renderPack();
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
  };
}
