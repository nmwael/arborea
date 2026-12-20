import "./styles/hud.css";
import { createAudioEngine } from "./audio/engine";
import type { IslandScoreName, ScoreName } from "./audio/scores";
import {
  AREA_NAME,
  PARTY,
  PICKUP,
  PLAYER_SPEED,
  PLAYER_START,
  SLICE_MAP,
  SLICE_SPRITES,
  TIME_LABEL,
} from "./content/slice";
import { isWallAt, stepPlayer, type PlayerPose } from "./gameplay/movement";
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

const player: PlayerPose = { ...PLAYER_START };
const pressed = new Set<string>();
const sprites: SpriteInstance[] = [...SLICE_SPRITES];
const pack: string[] = [];
const discovered = new Set<string>();
const member = PARTY[0];
const hp = member.hp;
const maxHp = member.maxHp;

let atlas: SpriteAtlas | null = null;
let atlasReady = false;
let overlay: OverlayKind | null = null;
let message = "";
let elapsedSeconds = 0;

const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
const STEP_LENGTH = 0.9;
let stepDistance = 0;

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
  if (kind === "pack") hud.setPack(pack);
  hud.showOverlay(kind);
}

function runCommand(command: HudCommand) {
  if (command === "interact") {
    const index = sprites.findIndex(
      (sprite) =>
        sprite.id === PICKUP.spriteId &&
        Math.hypot(sprite.x - player.x, sprite.y - player.y) <= PICKUP.reach,
    );
    if (index >= 0) {
      sprites.splice(index, 1);
      pack.push(PICKUP.itemName);
      hud.setPack(pack);
      audio.play("pickup:saltglass");
      say(`Picked up ${PICKUP.itemName}.`);
    } else {
      audio.play("interact:empty");
      say("Nothing within reach.");
    }
    return;
  }
  if (command === "first-aid") {
    audio.play(hp < maxHp ? "ui:confirm" : "ui:deny");
    say(hp < maxHp ? "Wounds bound." : "Nothing to treat.");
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

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const isMovement = movementKeys.has(key);
  if (isMovement || key === " " || key === "tab" || key === "enter") event.preventDefault();
  if (isMovement) pressed.add(key);
  if (event.repeat && !isMovement) return;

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
  if (key === " " || key === "enter") {
    runCommand("interact");
  } else if (key === "f") {
    runCommand("first-aid");
  } else if (key === "tab" || key === "1") {
    say("");
  } else if (key === "2" || key === "3" || key === "4" || key === "5") {
    say("No companion in that slot yet.");
  }
});

window.addEventListener("keyup", (event) => pressed.delete(event.key.toLowerCase()));
window.addEventListener("resize", resize);

function update(deltaSeconds: number) {
  if (overlay !== null) return;
  const forward =
    (pressed.has("w") || pressed.has("arrowup") ? 1 : 0) -
    (pressed.has("s") || pressed.has("arrowdown") ? 1 : 0);
  const strafe = (pressed.has("d") ? 1 : 0) - (pressed.has("a") ? 1 : 0);
  const turn = (pressed.has("arrowright") ? 1 : 0) - (pressed.has("arrowleft") ? 1 : 0);
  if (forward !== 0 || strafe !== 0 || turn !== 0) {
    const previousX = player.x;
    const previousY = player.y;
    const next = stepPlayer(SLICE_MAP, player, { forward, strafe, turn }, PLAYER_SPEED, deltaSeconds);
    player.x = next.x;
    player.y = next.y;
    player.dir = next.dir;
    discoverAround(player.x, player.y);
    const moved = Math.hypot(player.x - previousX, player.y - previousY);
    if (moved > 0) {
      stepDistance += moved;
      if (stepDistance >= STEP_LENGTH) {
        stepDistance -= STEP_LENGTH;
        audio.play("footstep:stone");
      }
    }
  }
  hud.setFacing(player.dir);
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
      map: SLICE_MAP,
      time: elapsedSeconds,
      sprites,
    },
    { atlas, stats },
  );
}

let lastFrame = performance.now();

function loop(now: number) {
  const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  elapsedSeconds += deltaSeconds;
  update(deltaSeconds);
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
  pack: string[];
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
      pack: [...pack],
      overlay,
      discovered: discovered.size,
      message,
      hp,
      maxHp,
      audio: audio.snapshot(),
    };
  },
};

hud.setArea(AREA_NAME);
hud.setTime(TIME_LABEL);
hud.setFacing(player.dir);
hud.onSoundToggle(toggleSound);
window.addEventListener("keydown", unlockAudio);
window.addEventListener("pointerdown", unlockAudio);
syncSoundHud();
discoverAround(player.x, player.y);
resize();
requestAnimationFrame(loop);

loadSpriteAtlas(assetUrl("sprites/"))
  .then(async (loaded) => {
    atlas = loaded;
    const atlasUrl = assetUrl("sprites/atlas.png");
    const portraitFrame = resolveFrame(loaded, member.portraitSpriteId, "idle", 0);
    if (portraitFrame) hud.setPortrait(member.portraitSpriteId, portraitFrame, atlasUrl);
    const commands: readonly HudCommand[] = ["interact", "first-aid", "map", "pack"];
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
