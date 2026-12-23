import "./styles/hud.css";
import { createAudioEngine } from "./audio/engine";
import type { IslandScoreName, ScoreName } from "./audio/scores";
import { createTitle } from "./ui/title";
import {
  AREA_NAME,
  ENEMIES,
  PARTY,
  PARTY_SLOTS,
  PICKUP,
  PLAYER_START,
  SLICE_MAP,
  getSliceMap,
  SLICE_SPRITES,
  TIME_LABEL,
  type PackItem,
  type PartyMember,
  type EffectKind,
  portraitUrl,
} from "./content/slice";
import { isWallAt, type PlayerPose, GRID_TILE, stepForward, stepBackward, stepStrafeLeft, stepStrafeRight, turnLeft, turnRight } from "./gameplay/movement";
import { createRaycasterRenderer } from "./render/raycaster";
import { loadSpriteAtlas, resolveFrame, type SpriteAtlas } from "./render/spriteAtlas";
import type { SpriteInstance, SpriteRenderStats } from "./render/sprites";
import { assetUrl } from "./systems/assets";
import { createHud, type HudCommand, type OverlayKind } from "./ui/hud";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

const renderer = createRaycasterRenderer();
const hud = createHud();
const audio = createAudioEngine();
const stats: SpriteRenderStats = { visibleSprites: [] };

let player: PlayerPose = { ...PLAYER_START };
const sprites: SpriteInstance[] = [...SLICE_SPRITES];

// Mutable party state (slot 0 filled; the rest empty until companions join).
const party: PartyMember[] = [...PARTY];

// Enemy combatants tracked for realtime damage, movement, and player attacks.
const enemies: {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  // Distance at which the enemy can damage the player (melee reach).
  meleeReach: number;
  // Distance at which the player can melee-attack the enemy.
  playerMeleeReach: number;
  // Distance at which the player can ranged-attack the enemy.
  playerRangedReach: number;
  damage: number;
  damageIntervalSeconds: number;
  // How often the enemy moves one tile toward the player (seconds).
  moveIntervalSeconds: number;
  // Current position, synced with the sprite.
  x: number;
  y: number;
  // nextDamageAt is in seconds since page load; 0 means "strike on the next
  // update" so an enemy already in reach opens hostilities promptly.
  nextDamageAt: number;
  // nextMoveAt is in seconds since page load; 0 means "move on the next
  // update".
  nextMoveAt: number;
}[] = ENEMIES.map((def) => {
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

const pack: PackItem[] = [];
const discovered = new Set<string>();

let elapsedSeconds = 0;
let enemyDamageCount = 0;

let atlas: SpriteAtlas | null = null;
let atlasReady = false;
let wallTextureImage: HTMLImageElement | null = null;
let floorTextureImage: HTMLImageElement | null = null;
let skyTextureImage: HTMLImageElement | null = null;

// Gran Canaria slice map variant selected via ?look= (g/h/i); defaults to SLICE_MAP.
const look = new URLSearchParams(location.search).get("look");
const sliceMap = getSliceMap(look);

let overlay: OverlayKind | null = null;
let message = "";

const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function discoverAround(x: number, y: number) {
  const tileX = Math.floor(x);
  const tileY = Math.floor(y);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = tileX + dx;
      const cy = tileY + dy;
      if (SLICE_MAP[cy]?.[cx] === undefined) continue;
      discovered.add(`${cx},${cy}`);
    }
  }
}

function say(text: string) {
  message = text;
  hud.setMessage(text);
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
    window.removeEventListener("keydown", unlockAudio);
    window.removeEventListener("pointerdown", unlockAudio);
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
  if (kind === "map") hud.setMap(SLICE_MAP, player.x, player.y, discovered);
  if (kind === "pack") hud.setPackItems(pack);
  hud.showOverlay(kind);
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
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const isMovement = movementKeys.has(key);
  if (isMovement || key === " " || key === "tab" || key === "enter") event.preventDefault();

  // Non-movement commands ignore key repeats; the first press still fires.
  if (!isMovement && event.repeat) return;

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
  if (overlay !== null) {
    if (key === " " || key === "enter") setOverlay(null);
    return;
  }

  // Grid movement: one press moves one tile or turns one compass point.
  // Key repeats are ignored so holding a key does not keep stepping.
  if (isMovement) {
    if (event.repeat) return;
    const previousX = player.x;
    const previousY = player.y;
    // Alive enemies are solid obstacles the player cannot pass through.
    const entities = sprites
      .filter((sprite) =>
        enemies.some((enemy) => enemy.id === sprite.id && enemy.alive),
      )
      .map((sprite) => ({ x: sprite.x, y: sprite.y }));
    let didMove = false;
    let didTurn = false;
    if (key === "w" || key === "arrowup") {
      const next = stepForward(SLICE_MAP, player, entities);
      player.x = next.x;
      player.y = next.y;
      didMove = true;
    } else if (key === "s" || key === "arrowdown") {
      const next = stepBackward(SLICE_MAP, player, entities);
      player.x = next.x;
      player.y = next.y;
      didMove = true;
    } else if (key === "a") {
      const next = stepStrafeLeft(SLICE_MAP, player, entities);
      player.x = next.x;
      player.y = next.y;
      didMove = true;
    } else if (key === "d") {
      const next = stepStrafeRight(SLICE_MAP, player, entities);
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
  }
});
window.addEventListener("resize", resize);

function update() {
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
        !isWallAt(SLICE_MAP, Math.floor(nextX), Math.floor(nextY)) &&
        !isWallAt(SLICE_MAP, Math.floor(nextX), Math.floor(enemy.y)) &&
        !isWallAt(SLICE_MAP, Math.floor(enemy.x), Math.floor(nextY))
      ) {
        enemy.x = nextX;
        enemy.y = nextY;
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

function render() {
  renderer.render(
    ctx,
    {
      width: window.innerWidth,
      height: window.innerHeight,
      playerX: player.x,
      playerY: player.y,
      dir: player.dir,
      map: sliceMap,
      time: elapsedSeconds,
      sprites,
    },
    {
      atlas,
      stats,
      wallTexture: wallTextureImage,
      floorTexture: floorTextureImage,
      skyTexture: skyTextureImage,
    },
  );
}

/** Load the Saltwatch sky texture and decode it before rendering.
 *
 * Follows the loadTextures() pattern: load the asset, decode, assign on
 * success, degrade gracefully to a solid-color sky fallback on failure.
 */
function loadSkyTexture(): Promise<void> {
  const img = new Image();
  img.src = assetUrl("textures/saltwatch-sky.png");
  return img.decode().then(() => {
    skyTextureImage = img;
  }).catch((error: unknown) => {
    console.warn("Saltwatch sky texture unavailable; continuing with solid-color sky.", error);
    say("Sky texture unavailable — using solid-color sky.");
  });
}

/** Load the Saltwatch wall/floor textures and decode them before rendering.
 *
 * Follows the loadSpriteAtlas pattern: load assets, decode, set ready flags,
 * and degrade gracefully to solid-color fallback if either image fails.
 */
function loadTextures(): Promise<void> {
  const wallUrl = assetUrl("textures/saltwatch-wall.png");
  const floorUrl = assetUrl("textures/saltwatch-floor.png");

  const loadOne = (url: string): Promise<HTMLImageElement> => {
    const img = new Image();
    img.src = url;
    return img.decode().then(() => img);
  };

  return Promise.all([loadOne(wallUrl), loadOne(floorUrl)]).then(([wall, floor]) => {
    wallTextureImage = wall;
    floorTextureImage = floor;
  }).catch((error: unknown) => {
    console.warn("Saltwatch textures unavailable; continuing with solid-color fallback.", error);
    say("Textures unavailable — using solid-color view.");
  });
}

let lastFrame = performance.now();

function loop(now: number) {
  const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  elapsedSeconds += deltaSeconds;
  update();
  render();
  requestAnimationFrame(loop);
}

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
  audio: {
    supported: boolean;
    unlocked: boolean;
    muted: boolean;
    ambience: boolean;
    score: ScoreName | IslandScoreName | null;
  };
}

declare global {
  interface Window {
    __arborea?: { snapshot(): ArboreaSnapshot };
  }
}

window.__arborea = {
  snapshot() {
    return {
      atlasReady,
      x: player.x,
      y: player.y,
      dir: player.dir,
      standingOnFloor: !isWallAt(SLICE_MAP, Math.floor(player.x), Math.floor(player.y)),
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
  },
};

hud.setArea(AREA_NAME);
hud.setTime(TIME_LABEL);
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
window.addEventListener("keydown", unlockAudio);
window.addEventListener("pointerdown", unlockAudio);
syncSoundHud();
discoverAround(player.x, player.y);
resize();
const title = createTitle();
title.show();

  title.onPlay(() => {
    title.hide();
    // Re‑run the atlas load so the game starts fresh
    loadTextures();
    loadSkyTexture();
    loadSpriteAtlas(assetUrl("sprites/"))
      .then(async (loaded) => {
        atlas = loaded;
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
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        atlasReady = true;
        // Eagerly attempt to unlock audio when Play is pressed.
        // If the browser permits autoplay, the context will become running
        // and the intro score can start immediately.
        audio.unlock();
        if (audio.snapshot().unlocked) {
          audio.playScore("intro"); // chains into exploration loop
        }
      })
      .catch((error: unknown) => {
        console.warn("Sprite atlas unavailable; continuing without sprites.", error);
        say("Sprite atlas unavailable — using fallback view.");
      });
  });

  title.onLoad(() => {
    title.hide();
    // Re‑run the atlas load for a loaded save
    loadTextures();
    loadSkyTexture();
    loadSpriteAtlas(assetUrl("sprites/"))
      .then(async (loaded) => {
        atlas = loaded;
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
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        atlasReady = true;
        // Eagerly attempt to unlock audio
        audio.unlock();
        if (audio.snapshot().unlocked) {
          audio.playScore("intro");
        }
      })
      .catch((error: unknown) => {
        console.warn("Sprite atlas unavailable; continuing without sprites.", error);
        say("Sprite atlas unavailable — using fallback view.");
      });
  });

  requestAnimationFrame(loop);

loadTextures();
loadSkyTexture();
loadSpriteAtlas(assetUrl("sprites/"))
  .then(async (loaded) => {
    atlas = loaded;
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
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    atlasReady = true;
  })
  .catch((error: unknown) => {
    console.warn("Sprite atlas unavailable; continuing without sprites.", error);
    say("Sprite atlas unavailable — using fallback view.");
  });
