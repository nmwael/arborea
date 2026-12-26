import { Application, Assets, Texture, SCALE_MODES } from "pixi.js";
import { createAudioEngine } from "./audio/engine";
import type { IslandScoreName, ScoreName } from "./audio/scores";
import { createTitle } from "./ui/title";
import {
  AREA_NAME,
  AREA_NAME_EMBERFALL,
  AREA_NAME_THORNHOLLOW,
  ENEMIES,
  PARTY,
  PARTY_SLOTS,
  PLAYER_START,
  SLICE_SPRITES,
  SLICE_SPRITES_EMBERFALL,
  SLICE_SPRITES_G,
  SLICE_SPRITES_H,
  SLICE_SPRITES_I,
  SLICE_SPRITES_THORNHOLLOW,
  getEmberfallMap,
  getSliceMap,
  getThornhollowMap,
  type PackItem,
  type PartyMember,
  type EffectKind,
  portraitUrl,
} from "./content/slice";
import { isBlockedCell } from "./gameplay/cells";
import { isWallAt, type PlayerPose, GRID_TILE, stepForward, stepBackward, stepStrafeLeft, stepStrafeRight, turnLeft, turnRight } from "./gameplay/movement";
import { recruitCompanion, nextAvailableCompanion, companionPortraitUrl } from "./gameplay/recruitment";
import { createResonance } from "./gameplay/resonance";
import { clockOptions, formatClock, hourAt, lightAt, lightChanged, type LightState } from "./game/timeOfDay";
import { createRaycasterRenderer } from "./render/raycaster";
import { loadSpriteAtlas, resolveFrame, type SpriteAtlas } from "./render/spriteAtlas";
import type { SpriteInstance, SpriteRenderStats } from "./render/sprites";
import { assetUrl } from "./systems/assets";
import { createHud, type HudCommand, type OverlayKind } from "./ui/hud";

export interface ArboreaSnapshot {
  atlasReady: boolean;
  x: number;
  y: number;
  dir: number;
  standingOnFloor: boolean;
  sprites: string[];
  visibleSprites: string[];
  pack: PackItem[];
  party: PartyMember[];
  enemies: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    alive: boolean;
    x: number;
    y: number;
    meleeReach: number;
    playerMeleeReach: number;
    playerRangedReach: number;
    nextDamageAt: number;
    nextMoveAt: number;
  }[];
  overlay: OverlayKind | null;
  discovered: number;
  message: string;
  hp: number;
  maxHp: number;
  enemyDamageCount: number;
  elapsedSeconds: number;
  audio: {
    supported: boolean;
    unlocked: boolean;
    muted: boolean;
    ambience: boolean;
    score: ScoreName | IslandScoreName | null;
  };
}

export interface PerfSnapshot {
  frameMs: number;
  avgFrameMs: number;
  fps: number;
  budgetMs: number;
  budgetMiss: boolean;
  longFrames: number;
  updateMs: number;
  renderMs: number;
  drawImageCalls: number;
}

declare global {
  interface Window {
    __arborea?: { snapshot(): ArboreaSnapshot; metrics(): PerfSnapshot; advance(seconds: number): void };
  }
}

export interface GameAPI {
  start(): Promise<void>;
  dispose(): void;
  snapshot(): ArboreaSnapshot;
  metrics(): PerfSnapshot;
  keydown(key: string): void;
  setElapsed(seconds: number): void;
  tick(deltaSeconds?: number): void;
  render(): void;
}

export function createGame(container: HTMLElement): GameAPI {
  const doc = container.ownerDocument;
  const view = doc.defaultView!;

  const canvas = doc.querySelector<HTMLCanvasElement>("#game")!;

  const renderer = createRaycasterRenderer();
  const hud = createHud();
  const audio = createAudioEngine();
  const stats: SpriteRenderStats = { visibleSprites: [], drawImageCalls: 0 };

  let player: PlayerPose = { ...PLAYER_START };

  // Island selection via ?island=thornhollow or ?island=emberfall; default (null) is Saltwatch.
  const island = new URLSearchParams(view.location.search ?? "").get("island");
  const look = new URLSearchParams(view.location.search ?? "").get("look");
  const sliceMap =
    island === "emberfall" ? getEmberfallMap() : island === "thornhollow" ? getThornhollowMap() : getSliceMap(look);
  // Debug/screenshot aid: ?at=<x>,<y>[,<degrees>] starts the player there (only onto a floor cell).
  {
    const at = new URLSearchParams(view.location.search ?? "").get("at")?.split(",").map(Number);
    if (at && at.length >= 2 && at.every(Number.isFinite)) {
      const row = sliceMap[Math.floor(at[1]!)];
      if (row && !isBlockedCell(row[Math.floor(at[0]!)])) {
        player = { x: at[0]!, y: at[1]!, dir: ((at[2] ?? 0) * Math.PI) / 180 };
      }
    }
  }
  const areaName =
    island === "emberfall" ? AREA_NAME_EMBERFALL : island === "thornhollow" ? AREA_NAME_THORNHOLLOW : AREA_NAME;
  // Day and night: the clock runs with play time; ?time=<hour> freezes it, and automated browsers (the BDD suite)
  // default to a frozen noon (see game/timeOfDay.ts).
  const clock = clockOptions(
    view.location.search ?? "",
    typeof navigator !== "undefined" && navigator.webdriver === true,
  );

  const sprites: SpriteInstance[] =
    island === "emberfall"
      ? [...SLICE_SPRITES_EMBERFALL]
      : island === "thornhollow"
        ? [...SLICE_SPRITES_THORNHOLLOW]
        : look === "g"
          ? [...SLICE_SPRITES_G]
          : look === "h"
            ? [...SLICE_SPRITES_H]
            : look === "i"
              ? [...SLICE_SPRITES_I]
              : [...SLICE_SPRITES];

  // Mutable party state (slot 0 filled; the rest empty until companions join).
  const party: PartyMember[] = [...PARTY];

  // Enemy combatants tracked for realtime damage, movement, and player attacks.
  // Saltwatch uses saltwatch.* sprites; Thornhollow uses thornhollow.* sprites;
  // Emberfall uses emberfall.* sprites.
  const islandEnemies =
    island === "emberfall"
      ? ENEMIES.filter((e) => e.spriteId.startsWith("emberfall."))
      : island === "thornhollow"
        ? ENEMIES.filter((e) => e.spriteId.startsWith("thornhollow."))
        : ENEMIES.filter((e) => e.spriteId.startsWith("saltwatch."));
  const enemies: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    alive: boolean;
    meleeReach: number;
    playerMeleeReach: number;
    playerRangedReach: number;
    damage: number;
    damageIntervalSeconds: number;
    moveIntervalSeconds: number;
    x: number;
    y: number;
    nextDamageAt: number;
    nextMoveAt: number;
  }[] = islandEnemies.map((def) => {
    const sprite = sprites.find((s) => s.id === def.spriteId);
    return {
      id: def.id,
      name: def.name,
      hp: def.hp,
      maxHp: def.maxHp,
      alive: true,
      meleeReach: def.meleeReach,
      playerMeleeReach: def.playerMeleeReach,
      playerRangedReach: def.playerRangedReach,
      damage: def.damage,
      damageIntervalSeconds: def.damageIntervalSeconds,
      moveIntervalSeconds: def.moveIntervalSeconds,
      x: sprite?.x ?? 0,
      y: sprite?.y ?? 0,
      nextDamageAt: 0,
      nextMoveAt: 0,
    };
  });

  // Per-island pickup reagent (Saltwatch saltglass vs Thornhollow briar resin vs Emberfall cinder salt).
  const PICKUP: PackItem =
    island === "emberfall"
      ? { id: "reagent.cinder-salt", name: "Cinder Salt", quantity: 1 }
      : island === "thornhollow"
        ? { id: "reagent.briar-resin", name: "Briar Resin", quantity: 1 }
        : { id: "reagent.saltglass", name: "Saltglass", quantity: 1 };

  const pack: PackItem[] = [];
  const discovered = new Set<string>();

  let elapsedSeconds = 0;
  let enemyDamageCount = 0;

  let atlas: SpriteAtlas | null = null;
  let atlasReady = false;
  let wallTextureImage: Texture | null = null;
  let floorTextureImage: Texture | null = null;
  let floorGrassImage: Texture | null = null;
  let floorDirtImage: Texture | null = null;
  let floorStoneImage: Texture | null = null;
  let wallHorizonImage: Texture | null = null;
  let floorSandImage: Texture | null = null;
  let floorShallowImage: Texture | null = null;
  let floorDeepImage: Texture | null = null;
  let floorShoreSandImage: Texture | null = null;
  let floorShoreWaterImage: Texture | null = null;
  let skyTextureImage: Texture | null = null;
  let ceilingTextureImage: Texture | null = null;
  let wallTextureVariants: Texture[] = [];
  let wallCliffImage: Texture | null = null;
  let wallForestImage: Texture | null = null;
  let floorTextureVariants: Texture[] = [];
  let floorWetTextureVariants: Texture[] = [];
  let app: Application | null = null;
  let renderFailed = false;

  let rafId: number | null = null;
  let lastFrame = 0;

  // When true the next render() paints; reset to false once the paint lands.
  // Movement is discrete (one tile per keypress) so most frames redraw an
  // identical scene; this flag stops the loop from repainting every frame
  // while idle. update() still runs every frame for time-based enemy damage.
  // Initialised true so the first frame paints.
  let dirty = true;
  let lastLight: LightState | null = null;
  let lastClockText = "";

  // Frame-loop performance metrics recording (gated behind ?perf URL param).
  const perfEnabled = new URLSearchParams(view.location.search ?? "").has("perf");
  const FRAME_BUDGET_MS = 16.67;
  const RING_SIZE = 60;
  const frameRing = new Float64Array(RING_SIZE);
  let ringIndex = 0;
  let ringCount = 0;
  let longFrames = 0;
  let lastUpdateMs = 0;
  let lastRenderMs = 0;
  let lastFrameMs = 0;
  let perfObserver: PerformanceObserver | null = null;

  if (perfEnabled && typeof PerformanceObserver !== "undefined") {
    try {
      perfObserver = new PerformanceObserver((list) => {
        longFrames += list.getEntries().length;
      });
      perfObserver.observe({ entryTypes: ["long-animation-frame"], buffered: true });
    } catch {
      // long-animation-frame unsupported; fall back to long-task.
      try {
        perfObserver = new PerformanceObserver((list) => {
          longFrames += list.getEntries().length;
        });
        perfObserver.observe({ entryTypes: ["long-task"], buffered: true });
      } catch {
        perfObserver = null;
      }
    }
  }
  let overlay: OverlayKind | null = null;
  let message = "";

  const resonance = createResonance();
  let resonanceProgress = 0;
  // Active resonance visual effects. The cast effect sticks to the player
  // while the cast bar is open; the hit effect appears at the target and
  // decays over a short display window.
  let resonanceCastEffect: SpriteInstance | null = null;
  let resonanceHitEffect: { id: string; x: number; y: number; ttl: number } | null = null;

  const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

  const titleScreen = doc.getElementById("title-screen")!;
  const title = createTitle();

  // Optional internal render scale (?renderScale=0.5). The raycaster cost is
  // per ray and per pixel, so tests use a smaller backing canvas; the canvas
  // keeps its full CSS size. Default 1 leaves normal play unchanged.
  const renderScale = (() => {
    const raw = Number(new URLSearchParams(window.location.search).get("renderScale"));
    return Number.isFinite(raw) && raw >= 0.1 && raw < 1 ? raw : 1;
  })();
  const logicalWidth = () => Math.max(1, Math.floor(window.innerWidth * renderScale));
  const logicalHeight = () => Math.max(1, Math.floor(window.innerHeight * renderScale));

  // PixiJS v8: the Application constructor no longer creates a renderer;
  // `app.init(options)` (async) does. Assign `app` synchronously so
  // createGame() stays synchronous, then initialise fire-and-forget so the
  // renderer lands on the next microtask.
  app = new Application();
  const initOptions = {
    canvas: canvas,
    width: logicalWidth(),
    height: logicalHeight(),
    resizeTo: window,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    antialias: false,
    autoDensity: true,
    webgl: {
      preserveDrawingBuffer: true,
    },
  };
  void app.init(initOptions).catch(() => {
    if (!app) return;
    void app.init({ ...initOptions, preference: "canvas" }).catch((error: unknown) => {
      console.warn("PixiJS canvas renderer unavailable; rendering disabled.", error);
    });
  });

  function resize() {
    if (!app?.renderer) return;
    app!.renderer.resize(logicalWidth(), logicalHeight());
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    dirty = true;
  }

  function discoverAround(x: number, y: number) {
    const tileX = Math.floor(x);
    const tileY = Math.floor(y);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = tileX + dx;
        const cy = tileY + dy;
        if (sliceMap[cy]?.[cx] === undefined) continue;
        discovered.add(`${cx},${cy}`);
      }
    }
  }

  function say(text: string) {
    message = text;
    hud.setMessage(text);
    dirty = true;
  }

  function syncSoundHud() {
    const state = audio.snapshot();
    hud.setSound({ muted: state.muted, supported: state.supported });
  }

  function unlockAudio() {
    audio.unlock();
    if (audio.snapshot().unlocked) {
      audio.startAmbience();
      audio.playScore("intro");
      view.removeEventListener("keydown", unlockAudio);
      view.removeEventListener("pointerdown", unlockAudio);
    }
    syncSoundHud();
  }

  function toggleSound() {
    if (!audio.snapshot().supported) {
      say("Sound unavailable.");
      return;
    }
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    syncSoundHud();
    say(audio.isMuted() ? "Sound off." : "Sound on.");
  }

  function setOverlay(kind: OverlayKind | null) {
    overlay = kind;
    if (kind === "map") hud.setMap(sliceMap, player.x, player.y, discovered);
    if (kind === "pack") hud.setPackItems(pack);
    hud.showOverlay(kind);
    dirty = true;
  }

  function runCommand(command: HudCommand) {
    if (command === "interact") {
      const index = sprites.findIndex(
        (sprite) =>
          sprite.id === PICKUP.id &&
          Math.hypot(sprite.x - player.x, sprite.y - player.y) <= PICKUP.quantity * 0.5 + 1,
      );
      if (index >= 0) {
        sprites.splice(index, 1);
        const existing = pack.find((item) => item.id === PICKUP.id);
        if (existing) existing.quantity += PICKUP.quantity;
        else pack.push({ ...PICKUP });
        hud.setPackItems(pack);
        dirty = true;
        audio.play("pickup:saltglass");
        say(`Picked up ${PICKUP.name}.`);
      } else {
        audio.play("interact:empty");
        say("Nothing within reach.");
      }
      return;
    }
    if (command === "attack") {
      const enemy = enemies.find((e) => e.alive);
      if (enemy) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        const inReach = dist <= enemy.playerMeleeReach;
        if (inReach) {
          const damage = 10;
          enemy.hp = Math.max(0, enemy.hp - damage);
          audio.play("combat:hit");
          say(`You strike the ${enemy.name} for ${damage}.`);
          hud.setEnemy({
            id: enemy.id,
            name: enemy.name,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            alive: enemy.alive,
            x: enemy.x,
            y: enemy.y,
          });
          if (enemy.hp <= 0) {
            enemy.alive = false;
            const index = sprites.findIndex((s) => s.id === enemy.id);
            if (index >= 0) sprites.splice(index, 1);
            dirty = true;
            say(`The ${enemy.name} falls.`);
          }
        } else {
          audio.play("combat:swing");
          say("Nothing in reach to attack.");
        }
      } else {
        audio.play("combat:swing");
        say("Nothing in reach to attack.");
      }
      return;
    }
    if (command === "ranged") {
      const enemy = enemies.find((e) => e.alive);
      if (enemy) {
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        const inReach = dist <= enemy.playerRangedReach;
        if (inReach) {
          const damage = 6;
          enemy.hp = Math.max(0, enemy.hp - damage);
          audio.play("combat:swing");
          say(`You shoot the ${enemy.name} for ${damage}.`);
          hud.setEnemy({
            id: enemy.id,
            name: enemy.name,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            alive: enemy.alive,
            x: enemy.x,
            y: enemy.y,
          });
          if (enemy.hp <= 0) {
            enemy.alive = false;
            const index = sprites.findIndex((s) => s.id === enemy.id);
            if (index >= 0) sprites.splice(index, 1);
            dirty = true;
            say(`The ${enemy.name} falls.`);
          }
        } else {
          audio.play("combat:swing");
          say("Too far away to shoot.");
        }
      } else {
        audio.play("combat:swing");
        say("Too far away to shoot.");
      }
      return;
    }
    if (command === "first-aid") {
      const member = party[0];
      if (member.hp < member.maxHp) {
        member.hp = Math.min(member.maxHp, member.hp + 25);
        audio.play("ui:confirm");
        say("Wounds bound.");
      } else {
        audio.play("ui:deny");
        say("Nothing to treat.");
      }
      hud.setPartyMember({ slot: 0, ...member });
      return;
    }
    if (command === "map") {
      audio.play("ui:confirm");
      setOverlay(overlay === "map" ? null : "map");
      return;
    }
    audio.play("ui:confirm");
    setOverlay(overlay === "pack" ? null : "pack");
  }

  hud.onCommand(runCommand);

  hud.onPackItemUse((id) => {
    const index = pack.findIndex((p) => p.id === id);
    if (index < 0) return;
    const item = pack[index];
    const member = party[0];
    if (id === PICKUP.id) {
      member.hp = Math.min(member.maxHp, member.hp + 25);
      audio.play("ui:confirm");
      say(`Used ${item.name}. Health restored.`);
      hud.setPartyMember({ slot: 0, ...member });
      hud.setPortraitEffect(0, "heal");
    }
    item.quantity -= 1;
    if (item.quantity <= 0) pack.splice(index, 1);
    hud.setPackItems(pack);
    dirty = true;
  });

  function applyAtlasSetup(loaded: SpriteAtlas) {
    const atlasUrl = assetUrl("sprites/atlas.png");
    const portraitFrame = resolveFrame(loaded, party[0].portraitSpriteId, "idle", 0);
    if (portraitFrame) hud.setPortrait(party[0].portraitSpriteId, portraitFrame, atlasUrl);
    // Override procedural portraits with AI-generated ones from the registry,
    // one per occupied party slot. Unknown character IDs fall back to the atlas.
    for (let slot = 0; slot < PARTY_SLOTS; slot++) {
      const member = party[slot];
      const url = member.characterId ? portraitUrl(member.characterId) : undefined;
      if (url && member.portraitSpriteId) {
        hud.setPortraitImage(member.portraitSpriteId, url, slot);
      }
    }
    for (let slot = 0; slot < PARTY_SLOTS; slot++) {
      hud.setPartyMember({ slot, ...party[slot] });
    }
    for (const enemy of enemies) {
      hud.setEnemy({
        id: enemy.id,
        name: enemy.name,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        alive: enemy.alive,
        x: enemy.x,
        y: enemy.y,
      });
    }
    const commands: readonly HudCommand[] = ["interact", "attack", "ranged", "first-aid", "map", "pack"];
    for (const command of commands) {
      const glyphFrame = resolveFrame(loaded, `ui.glyph.${command}`, "idle", 0);
      if (glyphFrame) hud.setGlyph(command, glyphFrame, atlasUrl);
    }
  }

  /** Load the Saltwatch wall/floor/sky textures via PixiJS Assets. */
  async function loadTextures(): Promise<void> {
    const wallUrl = assetUrl("textures/saltwatch-wall.png");
    const floorUrl = assetUrl("textures/saltwatch-floor.png");
    const skyUrl = assetUrl("textures/saltwatch-sky.png");

    const loadOne = async (url: string): Promise<Texture> =>
      Assets.load<Texture>(url);

    // Loads a set of variant URLs, keeping whichever textures load. A single
    // variant failure never aborts the set; rendering continues with what loaded.
    const loadVariantSet = async (urls: string[]): Promise<Texture[]> => {
      const results = await Promise.allSettled(urls.map(loadOne));
      return results
        .filter((result): result is PromiseFulfilledResult<Texture> => result.status === "fulfilled")
        .map((result) => result.value);
    };

    // Every texture load is independent: one failure never aborts the others.
    await Promise.allSettled([
      loadOne(wallUrl).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        wallTextureImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch wall texture unavailable; continuing with solid-color fallback.", error);
      }),
      loadOne(floorUrl).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorTextureImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch floor texture unavailable; continuing with solid-color fallback.", error);
      }),
      loadOne(skyUrl).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        skyTextureImage = tex;
        ceilingTextureImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch sky texture unavailable; continuing with solid-color sky.", error);
        say("Sky texture unavailable — using solid-color sky.");
      }),
      loadOne(assetUrl("textures/saltwatch-ground-grass.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorGrassImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch grass texture unavailable; continuing with solid-color fallback.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-dirt.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorDirtImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch dirt texture unavailable; continuing with solid-color fallback.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-wall-cliff.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        wallCliffImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch cliff texture unavailable; cliffs use the brick wall.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-wall-forest.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        wallForestImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch forest texture unavailable; forest walls use the brick wall.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-stone.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorStoneImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch stone texture unavailable; continuing with solid-color fallback.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-wall-horizon.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        wallHorizonImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch horizon texture unavailable; the sea edge uses the brick wall.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-ground-sand.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorSandImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch sand texture unavailable; continuing with the default floor.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-shore-sand.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorShoreSandImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch wet-sand texture unavailable; continuing with the default floor.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-shore-water.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorShoreWaterImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch foam texture unavailable; continuing with the default floor.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-shallow.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorShallowImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch shallow-water texture unavailable; continuing with the default floor.", error);
      }),
      loadOne(assetUrl("textures/saltwatch-deep.png")).then((tex) => {
        tex.source.scaleMode = SCALE_MODES.LINEAR;
        floorDeepImage = tex;
      }).catch((error: unknown) => {
        console.warn("Saltwatch deep-water texture unavailable; continuing with the default floor.", error);
      }),
      loadVariantSet([
        assetUrl("textures/saltwatch-wall-0.png"),
        assetUrl("textures/saltwatch-wall-1.png"),
        assetUrl("textures/saltwatch-wall-2.png"),
        assetUrl("textures/saltwatch-wall-3.png"),
      ]).then((variants) => {
        wallTextureVariants = variants.map((tex) => {
          tex.source.scaleMode = SCALE_MODES.LINEAR;
          return tex;
        });
      }),
      loadVariantSet([
        assetUrl("textures/saltwatch-floor-0.png"),
        assetUrl("textures/saltwatch-floor-1.png"),
        assetUrl("textures/saltwatch-floor-2.png"),
        assetUrl("textures/saltwatch-floor-3.png"),
      ]).then((variants) => {
        floorTextureVariants = variants.map((tex) => {
          tex.source.scaleMode = SCALE_MODES.LINEAR;
          return tex;
        });
      }),
      loadVariantSet([
        assetUrl("textures/saltwatch-floor-wet-0.png"),
        assetUrl("textures/saltwatch-floor-wet-1.png"),
        assetUrl("textures/saltwatch-floor-wet-2.png"),
        assetUrl("textures/saltwatch-floor-wet-3.png"),
      ]).then((variants) => {
        floorWetTextureVariants = variants;
        // Retained for wet-floor variant selection (weather-driven floor swaps);
        // the raycaster does not consume floor-wet variants yet.
        void floorWetTextureVariants;
      }),
    ]);
    // Texture load completion may change the visible view (sky, walls, floor);
    // repaint once the loaded set is known.
    dirty = true;
  }

  function loop(now: number) {
    const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    elapsedSeconds += deltaSeconds;

    if (perfEnabled) {
      performance.mark("arborea.frame.update.start");
    }
    update(deltaSeconds);
    if (perfEnabled) {
      performance.mark("arborea.frame.update.end");
    }
    if (perfEnabled) {
      performance.mark("arborea.frame.render.start");
    }
    render(deltaSeconds);
    if (perfEnabled) {
      performance.mark("arborea.frame.render.end");
      performance.measure(
        "arborea.frame.update",
        "arborea.frame.update.start",
        "arborea.frame.update.end",
      );
      performance.measure(
        "arborea.frame.render",
        "arborea.frame.render.start",
        "arborea.frame.render.end",
      );
      const uEntry = performance.getEntriesByName("arborea.frame.update")[0];
      const rEntry = performance.getEntriesByName("arborea.frame.render")[0];
      lastUpdateMs = uEntry?.duration ?? 0;
      lastRenderMs = rEntry?.duration ?? 0;
      lastFrameMs = lastUpdateMs + lastRenderMs;

      // Fixed-size ring buffer of frame times (allocation-free after init).
      frameRing[ringIndex] = lastFrameMs;
      ringIndex = (ringIndex + 1) % RING_SIZE;
      if (ringCount < RING_SIZE) ringCount += 1;

      let ringSum = 0;
      for (let i = 0; i < ringCount; i++) ringSum += frameRing[i];

      // Clear per-frame marks/measures so they do not accumulate.
      performance.clearMarks("arborea.frame.update.start");
      performance.clearMarks("arborea.frame.update.end");
      performance.clearMarks("arborea.frame.render.start");
      performance.clearMarks("arborea.frame.render.end");
      performance.clearMeasures("arborea.frame.update");
      performance.clearMeasures("arborea.frame.render");
    }

    rafId = requestAnimationFrame(loop);
  }

  function update(deltaSeconds: number) {
    // Resonance casts progress even while an overlay is open, so the cast
    // update runs before the overlay early-return.
    const result = resonance.update(deltaSeconds);
    // Resonance damage only applies when the party leader can cast resonance
    // magic; otherwise the complete cast fails silently (no cast bar, no
    // damage). The rest of update() (overlay check, enemy AI) still runs.
    if (result?.state === "complete" && party[0].canCastResonance === true) {
      let nearest: (typeof enemies)[number] | undefined;
      let nearestDist = Infinity;
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
        if (dist <= result.spell.range && dist < nearestDist) {
          nearest = enemy;
          nearestDist = dist;
        }
      }
      if (nearest) {
        const damage = result.spell.damage;
        nearest.hp = Math.max(0, nearest.hp - damage);
        audio.play("resonance:hit");
        resonanceHitEffect = { id: "effect.hit", x: nearest.x, y: nearest.y, ttl: 0.3 };
        dirty = true;
        say(`You strike the ${nearest.name} for ${damage}.`);
        hud.setEnemy({
          id: nearest.id,
          name: nearest.name,
          hp: nearest.hp,
          maxHp: nearest.maxHp,
          alive: nearest.alive,
          x: nearest.x,
          y: nearest.y,
        });
        dirty = true;
        if (nearest.hp <= 0) {
          nearest.alive = false;
          const enemyIndex = enemies.indexOf(nearest);
          if (enemyIndex >= 0) enemies.splice(enemyIndex, 1);
          const spriteIndex = sprites.findIndex((s) => s.id === nearest.id);
          if (spriteIndex >= 0) sprites.splice(spriteIndex, 1);
          dirty = true;
          say(`The ${nearest.name} falls.`);
        }
      }
    }

    // Decay the resonance hit effect (flashes at the target for a short window).
    if (resonanceHitEffect) {
      resonanceHitEffect.ttl -= deltaSeconds;
      if (resonanceHitEffect.ttl <= 0) resonanceHitEffect = null;
      dirty = true;
    }

    if (overlay !== null) return;
    // Movement is now discrete and driven by keydown presses (one tile or one
    // turn per press). The frame loop only drives the realtime enemy damage
    // tick and HUD facing updates.
    hud.setFacing(player.dir);

    // Realtime enemy AI: move toward the player on the move interval, then deal
    // damage only when in melee reach. Uses the frame-clock (elapsedSeconds) so
    // the timer is deterministic under test.
    const now = elapsedSeconds;
    const member = party[0];
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy);

      // Move one tile toward the player on the movement interval.
      if (enemy.nextMoveAt === 0) enemy.nextMoveAt = now + enemy.moveIntervalSeconds;
      if (now >= enemy.nextMoveAt && dist > enemy.meleeReach) {
        enemy.nextMoveAt = now + enemy.moveIntervalSeconds;
        const stepX = (dx / dist) * GRID_TILE;
        const stepY = (dy / dist) * GRID_TILE;
        const nextX = enemy.x + stepX;
        const nextY = enemy.y + stepY;
        // Don't move through walls.
        if (
          !isWallAt(sliceMap, Math.floor(nextX), Math.floor(nextY)) &&
          !isWallAt(sliceMap, Math.floor(nextX), Math.floor(enemy.y)) &&
          !isWallAt(sliceMap, Math.floor(enemy.x), Math.floor(nextY))
        ) {
          enemy.x = nextX;
          enemy.y = nextY;
          dirty = true;
          const sprite = sprites.find((s) => s.id === enemy.id);
          if (sprite) {
            sprite.x = enemy.x;
            sprite.y = enemy.y;
          }
        }
      }

      // Deal damage only when in melee reach.
      if (dist <= enemy.meleeReach) {
        if (enemy.nextDamageAt === 0) enemy.nextDamageAt = now + enemy.damageIntervalSeconds;
        if (now >= enemy.nextDamageAt) {
          enemy.nextDamageAt = now + enemy.damageIntervalSeconds;
          member.hp = Math.max(0, member.hp - enemy.damage);
          enemyDamageCount += 1;
          dirty = true;
          const effect: EffectKind = member.hp <= 0 ? "fallen" : "damage";
          member.effect = effect;
          audio.play("combat:hit");
          say(`The ${enemy.name} strikes you for ${enemy.damage}.`);
          hud.setPortraitEffect(0, effect, enemy.damage);
          hud.setPartyMember({ slot: 0, ...member });
          if (member.hp <= 0) {
            member.alive = false;
            member.effect = "fallen";
            hud.setPartyMember({ slot: 0, ...member });
            say("You have fallen.");
          }
        }
        break;
      }
    }
  }

  function render(deltaSeconds: number = 0) {
    // Abort until the PixiJS Application/renderer is initialised
    // (Application.init() resolves on a later microtask; test environments
    // may never initialise it).
    if (!app?.renderer) return;

    // Resonance cast bar: ticks every frame while casting so the progress
    // overlay animates even on frames where nothing else changed. Resets to
    // 0 when not casting.
    if (resonance.state === "casting") {
      resonanceProgress = Math.min(1, resonanceProgress + deltaSeconds / 1.0);
      hud.setResonanceProgress(resonanceProgress);
    } else {
      resonanceProgress = 0;
    }

    // The light follows the clock: repaint when it has moved enough to see, and keep the HUD clock in step.
    const hour = hourAt(elapsedSeconds, clock);
    const light = lightAt(hour);
    if (lightChanged(lastLight, light)) {
      lastLight = light;
      dirty = true;
    }
    const clockText = formatClock(hour);
    if (clockText !== lastClockText) {
      lastClockText = clockText;
      hud.setTime(clockText);
    }

    // Skip redundant repaints while nothing changed since the last paint.
    // The dirty flag is set by every state-change site (movement, turns,
    // enemy damage, overlays, pack/sprite changes, messages, asset loads,
    // resizes) and consumed here.
    if (!dirty) return;
    dirty = false;

    // Active resonance effects are painted as billboards alongside the map
    // sprites: the cast effect sticks to the player, the hit effect flashes
    // at the target until its TTL expires.
    const effectSprites: SpriteInstance[] = [];
    if (resonanceCastEffect) effectSprites.push(resonanceCastEffect);
    if (resonanceHitEffect) effectSprites.push(resonanceHitEffect);
    const renderSprites =
      effectSprites.length === 0 ? sprites : [...sprites, ...effectSprites];

    const container = renderer.render(
      {
        width: logicalWidth(),
        height: logicalHeight(),
        playerX: player.x,
        playerY: player.y,
        dir: player.dir,
        map: sliceMap,
        time: elapsedSeconds,
        sprites: renderSprites,
      },
      {
        atlas,
        stats,
        wallTexture: wallTextureImage,
        floorTexture: floorTextureImage,
        skyTexture: skyTextureImage,
        ceilingTexture: ceilingTextureImage,
        wallTextureVariants,
        floorTextureVariants,
        floorTextures: { g: floorGrassImage, d: floorDirtImage, s: floorStoneImage, a: floorSandImage, b: floorShoreSandImage, w: floorShallowImage, W: floorShoreWaterImage, o: floorDeepImage, h: floorDeepImage },
        wallTextures: { c: wallCliffImage, f: wallForestImage, h: wallHorizonImage },
        light: lastLight,
      },
    );
    // Each frame replaces the stage contents with the raycaster's fresh
    // PixiJS Container. The previous frame's container is dropped and
    // garbage-collected.
    app!.stage.removeChildren();
    app!.stage.addChild(container);
    // Draw the stage to #game; without this the canvas stays blank.
    try {
      app.render();
    } catch (error) {
      // happy-dom / limited canvas 2d contexts cannot execute the render
      // pass (e.g. no clearRect). Keep game logic running; real browsers
      // are unaffected.
      if (!renderFailed) {
        renderFailed = true;
        console.warn("PixiJS render pass failed; continuing without painting.", error);
      }
    }
  }

  // ---- public game surface -------------------------------------------------

  function start(): Promise<void> {
    title.show();
    return loadTextures()
      .then(() => loadSpriteAtlas(assetUrl("sprites/")))
      .then((loaded) => {
        atlas = loaded;
        applyAtlasSetup(loaded);
        atlasReady = true;
        dirty = true;
      })
      .catch((error: unknown) => {
        console.warn("Sprite atlas unavailable; continuing without sprites.", error);
        say("Sprite atlas unavailable — using fallback view.");
      });
  }

  function beginRun() {
    title.hide();
    dirty = true;
    audio.unlock();
    if (audio.snapshot().unlocked) {
      audio.playScore("intro"); // chains into exploration loop
    }
    lastFrame = performance.now();
    if (rafId === null) {
      rafId = requestAnimationFrame(loop);
    }
  }

  title.onPlay(beginRun);
  title.onLoad(beginRun);

  hud.setArea(areaName);
  hud.setTime(formatClock(hourAt(elapsedSeconds, clock)));
  hud.setFacing(player.dir);
  hud.onSoundToggle(toggleSound);
  for (let slot = 0; slot < PARTY_SLOTS; slot++) {
    hud.setPartyMember({ slot, ...party[slot] });
  }
  for (const enemy of enemies) {
    hud.setEnemy({
      id: enemy.id,
      name: enemy.name,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      alive: enemy.alive,
      x: enemy.x,
      y: enemy.y,
    });
  }
  hud.setPackItems(pack);
  view.addEventListener("keydown", unlockAudio);
  view.addEventListener("pointerdown", unlockAudio);
  syncSoundHud();
  discoverAround(player.x, player.y);
  resize();

  const domKeydown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    const isMovement = movementKeys.has(key);
    if (isMovement || key === " " || key === "tab" || key === "enter") event.preventDefault();

    // Non-movement commands ignore key repeats; the first press still fires.
    if (!isMovement && event.repeat) return;

    handleKeydown(key, event.repeat);
  };
  view.addEventListener("keydown", domKeydown);
  view.addEventListener("resize", resize);

  function handleKeydown(key: string, repeat: boolean) {
    // Key repeats are ignored so holding a key does not keep stepping.
    if (repeat) return;

    const isMovement = movementKeys.has(key);

    // While the title screen is showing, Enter still starts the run, but
    // movement and other input are not blocked — the frame loop is already
    // driving, so keypresses reach the game immediately.
    if (!titleScreen.hidden && key === "enter") {
      beginRun();
      return;
    }

    if (key === "escape") {
      if (overlay !== null) setOverlay(null);
      return;
    }
    if (key === "m") {
      runCommand("map");
      return;
    }
    if (key === "i") {
      runCommand("pack");
      return;
    }
    if (key === "n") {
      toggleSound();
      return;
    }
    if (key === "q") {
      if (resonance.state === "idle") {
        const canCast = party[0].canCastResonance === true;
        if (!canCast) return; // silent fail: no overlay, no cast bar, no message
        resonance.startCast("bolt");
        audio.play("resonance:cast");
        resonanceCastEffect = { id: "effect.cast", x: player.x, y: player.y };
        dirty = true;
        hud.setCastable(0, canCast);
        hud.showOverlay("resonance");
      } else if (resonance.state === "casting") {
        resonance.cancel();
        hud.showOverlay(null);
      }
      return;
    }
    if (overlay !== null) {
      if (key === " " || key === "enter") setOverlay(null);
      return;
    }

    // Grid movement: one press moves one tile or turns one compass point.
    if (isMovement) {
      const previousX = player.x;
      const previousY = player.y;
      const previousDir = player.dir;
      // Alive enemies are solid obstacles the player cannot pass through.
      const entities = sprites
        .filter((sprite) =>
          enemies.some((enemy) => enemy.id === sprite.id && enemy.alive),
        )
        .map((sprite) => ({ x: sprite.x, y: sprite.y }));
      let didMove = false;
      let didTurn = false;
      if (key === "w" || key === "arrowup") {
        const next = stepForward(sliceMap, player, entities);
        player.x = next.x;
        player.y = next.y;
        didMove = true;
      } else if (key === "s" || key === "arrowdown") {
        const next = stepBackward(sliceMap, player, entities);
        player.x = next.x;
        player.y = next.y;
        didMove = true;
      } else if (key === "a") {
        const next = stepStrafeLeft(sliceMap, player, entities);
        player.x = next.x;
        player.y = next.y;
        didMove = true;
      } else if (key === "d") {
        const next = stepStrafeRight(sliceMap, player, entities);
        player.x = next.x;
        player.y = next.y;
        didMove = true;
      } else if (key === "arrowleft") {
        player = turnLeft(player);
        didTurn = true;
      } else if (key === "arrowright") {
        player = turnRight(player);
        didTurn = true;
      }
      if (didMove) {
        discoverAround(player.x, player.y);
        if (player.x !== previousX || player.y !== previousY) {
          audio.play("footstep:stone");
        }
      }
      if (didMove || didTurn) {
        hud.setFacing(player.dir);
      }
      // Repaint only when the pose actually changed; a press blocked by a
      // wall or entity redraws nothing new.
      if (player.x !== previousX || player.y !== previousY || player.dir !== previousDir) {
        dirty = true;
      }
      return;
    }

    if (key === " " || key === "space") {
      runCommand("interact");
    } else if (key === "enter") {
      runCommand("attack");
    } else if (key === "r") {
      runCommand("ranged");
    } else if (key === "f") {
      runCommand("first-aid");
    } else if (key === "tab" || key === "1") {
      say("");
      hud.setPartyMember({ slot: 0, ...party[0] });
    } else if (key === "2" || key === "3" || key === "4" || key === "5") {
      const slot = Number(key) - 1;
      say("No companion in that slot yet.");
      hud.setPartyMember({ slot, ...party[slot] });
    } else if (key === "j") {
      const characterId = nextAvailableCompanion(party);
      if (!characterId) {
        say("No companions available to recruit.");
        audio.play("ui:deny");
        return;
      }
      const result = recruitCompanion(characterId, party);
      if (result) {
        const { slot, member } = result;
        hud.setPartyMember({ slot, ...member });
        const url = companionPortraitUrl(member.characterId);
        if (url) {
          hud.setPortraitImage(member.portraitSpriteId, url, slot);
        }
        audio.play("ui:confirm");
        say(`${member.name} joins the party.`);
      } else {
        say("No room in the party.");
        audio.play("ui:deny");
      }
      return;
    }
  }

  function snapshot(): ArboreaSnapshot {
    return {
      atlasReady,
      x: player.x,
      y: player.y,
      dir: player.dir,
      standingOnFloor: !isWallAt(sliceMap, Math.floor(player.x), Math.floor(player.y)),
      sprites: sprites.map((sprite) => sprite.id),
      visibleSprites: [...stats.visibleSprites],
      pack,
      party,
      enemies: enemies.map((e) => ({ id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, alive: e.alive, x: e.x, y: e.y, meleeReach: e.meleeReach, playerMeleeReach: e.playerMeleeReach, playerRangedReach: e.playerRangedReach, nextDamageAt: e.nextDamageAt, nextMoveAt: e.nextMoveAt })),
      overlay,
      discovered: discovered.size,
      message,
      hp: party[0].hp,
      maxHp: party[0].maxHp,
      enemyDamageCount,
      elapsedSeconds,
      audio: audio.snapshot(),
    };
  }

  function keydown(key: string) {
    // First key press unlocks audio, mirroring the browser's window keydown
    // listener that gates the Web Audio context on a user gesture.
    unlockAudio();
    handleKeydown(key, false);
  }

  function setElapsed(seconds: number) {
    elapsedSeconds = seconds;
  }

  function tick(deltaSeconds: number = 1 / 60) {
    elapsedSeconds += deltaSeconds;
    update(deltaSeconds);
    render(deltaSeconds);
  }

  function metrics(): PerfSnapshot {
    const avgFrameMs =
      ringCount > 0
        ? (() => {
            let sum = 0;
            for (let i = 0; i < ringCount; i++) sum += frameRing[i];
            return sum / ringCount;
          })()
        : 0;
    const fps = avgFrameMs > 0 ? 1000 / avgFrameMs : 0;
    return {
      frameMs: lastFrameMs,
      avgFrameMs,
      fps,
      budgetMs: FRAME_BUDGET_MS,
      budgetMiss: lastFrameMs > FRAME_BUDGET_MS,
      longFrames,
      updateMs: lastUpdateMs,
      renderMs: lastRenderMs,
      drawImageCalls: stats.drawImageCalls,
    };
  }

  // Backward-compatible debug API for existing Playwright BDD tests.
  // Fast-forward game logic in 50 ms steps (the loop's own delta cap) and
  // render once at the end; rendering every step is slow in headless Chrome.
  function advance(seconds: number) {
    for (let t = 0; t < seconds - 1e-9; t += 0.05) {
      elapsedSeconds += 0.05;
      update(0.05);
    }
    render(0.05);
  }

  window.__arborea = { snapshot, metrics, advance };

  // Drive the frame loop automatically so the game is in-running after
  // createGame() + start() (or on load) without requiring the player to press
  // Enter first. beginRun() (title Enter/Load) also owns this loop and won't
  // double-start it.
  lastFrame = performance.now();
  rafId = requestAnimationFrame(loop);

  return { start, dispose, snapshot, metrics, keydown, setElapsed, tick, render };

  function dispose(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (app) {
      try {
        app.destroy();
      } catch {
        // happy-dom / test environment: PixiJS Application.destroy() can throw
        // when the renderer/plugins were not fully initialised (deprecated
        // `new Application()` constructor). Swallow so teardown still releases
        // `app`; real browsers are unaffected.
      }
      app = null;
    }
    if (perfObserver !== null) {
      perfObserver.disconnect();
      perfObserver = null;
    }
    view.removeEventListener("keydown", domKeydown);
    view.removeEventListener("resize", resize);
    view.removeEventListener("keydown", unlockAudio);
    view.removeEventListener("pointerdown", unlockAudio);
    audio.dispose();
  }
}
