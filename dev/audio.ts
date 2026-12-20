import { createAudioEngine, type AudioBus } from "../src/audio/engine";
import { AUDIO_EVENTS, EVENT_SPECS, type AudioEventName, type AudioEventSpec } from "../src/audio/specs";
import {
  SCORE_NAMES,
  SCORE_SPECS,
  scoreDurationSeconds,
  type IslandScoreName,
  type ScoreName,
} from "../src/audio/scores";
import { ISLAND_SCENARIOS } from "../src/content/lore/islandScenarios";

const EVENT_DESCRIPTIONS: Record<AudioEventName, string> = {
  "ui:confirm": "Soft brass tick when opening or closing map and pack.",
  "ui:deny": "Dull wooden thud when an action has no effect.",
  "pickup:saltglass": "Glassy chime when collecting Saltglass.",
  "interact:empty": "Quiet stone tap when nothing is within reach.",
  "footstep:stone": "Muffled step while walking the dungeon floor.",
  "bell:toll": "Distant signal bell for scene cues (not wired yet).",
  "combat:swing": "Generic weapon whoosh for any attack.",
  "combat:hit": "Generic impact thud for a landed blow.",
  "combat:block": "Generic parry or shield clank.",
  "combat:fall": "Generic collapse for a defeated combatant.",
};

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Audio workbench element not found: ${selector}`);
  return element;
}

function describeSpec(spec: AudioEventSpec): string {
  const parts: string[] = [];
  for (const tone of spec.tones) {
    const glide =
      tone.endFrequency !== undefined && tone.endFrequency !== tone.frequency
        ? `${tone.frequency}→${tone.endFrequency} Hz`
        : `${tone.frequency} Hz`;
    parts.push(`${tone.wave} ${glide} · ${tone.duration} s · gain ${tone.gain}`);
  }
  if (spec.noise) {
    parts.push(
      `${spec.noise.filter.type} noise ${spec.noise.filter.frequency} Hz · ${spec.noise.duration} s · gain ${spec.noise.gain}`,
    );
  }
  if (spec.randomPitch) parts.push(`±${Math.round(spec.randomPitch * 100)}% pitch`);
  return parts.join(" + ");
}

const audio = createAudioEngine();
const statusElement = requireElement<HTMLElement>("#status");
const enableButton = requireElement<HTMLButtonElement>("#enable");
const muteButton = requireElement<HTMLButtonElement>("#mute");
const ambienceButton = requireElement<HTMLButtonElement>("#ambience");
const stopScoreButton = requireElement<HTMLButtonElement>("#stop-score");
const eventsGrid = requireElement<HTMLElement>("#events");
const scoresGrid = requireElement<HTMLElement>("#scores");
const scoreCards = new Map<ScoreName, HTMLElement>();

function syncStatus() {
  const state = audio.snapshot();
  const support = state.supported ? "Web Audio supported" : "Web Audio unavailable";
  const lock = state.unlocked ? "unlocked" : "locked";
  const sound = state.muted ? "muted" : "sound on";
  const ambience = state.ambience ? "ambience playing" : "ambience off";
  const score = state.score ? `score: ${state.score}` : "score: none";
  statusElement.textContent = `${support} · ${lock} · ${sound} · ${ambience} · ${score}`;

  enableButton.disabled = state.unlocked;
  enableButton.textContent = state.unlocked ? "Audio enabled" : "Enable audio";

  muteButton.textContent = state.muted ? "Unmute" : "Mute";
  muteButton.setAttribute("aria-pressed", String(state.muted));

  ambienceButton.disabled = !state.unlocked || state.muted;
  ambienceButton.textContent = state.ambience ? "Stop ambience" : "Start ambience";
  ambienceButton.setAttribute("aria-pressed", String(state.ambience));

  stopScoreButton.disabled = state.score === null;
  for (const [name, card] of scoreCards) {
    card.classList.toggle("is-current", state.score === name);
  }
}

function enableAudio() {
  audio.unlock();
  if (audio.snapshot().unlocked) audio.startAmbience();
  syncStatus();
}

enableButton.addEventListener("click", enableAudio);

muteButton.addEventListener("click", () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  syncStatus();
});

ambienceButton.addEventListener("click", () => {
  if (!audio.snapshot().unlocked) audio.unlock();
  if (audio.snapshot().ambience) audio.stopAmbience();
  else audio.startAmbience();
  syncStatus();
});

function bindVolume(
  inputId: string,
  outputId: string,
  bus: AudioBus,
) {
  const input = requireElement<HTMLInputElement>(`#${inputId}`);
  const output = requireElement<HTMLOutputElement>(`#${outputId}`);
  const apply = () => {
    const percent = Number(input.value);
    audio.setVolume(bus, percent / 100);
    output.textContent = String(percent);
  };
  input.addEventListener("input", apply);
  apply();
}

bindVolume("master-volume", "master-output", "master");
bindVolume("sfx-volume", "sfx-output", "sfx");
bindVolume("ambience-volume", "ambience-output", "ambience");
bindVolume("music-volume", "music-output", "music");

stopScoreButton.addEventListener("click", () => {
  audio.stopScore();
  syncStatus();
});

function describeScore(name: ScoreName): string {
  const score = SCORE_SPECS[name];
  const role = score.loop ? "loop" : score.next ? `then ${score.next}` : "one-shot";
  return `${score.bpm} BPM · ${score.bars} bars · ${scoreDurationSeconds(score).toFixed(1)} s · ${role}`;
}

for (const name of SCORE_NAMES) {
  const score = SCORE_SPECS[name];
  const card = document.createElement("article");
  card.className = "card";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = score.title;

  const id = document.createElement("p");
  id.className = "card-spec";
  id.textContent = `${name} · ${describeScore(name)}`;

  const description = document.createElement("p");
  description.className = "card-description";
  description.textContent = score.description;

  const playButton = document.createElement("button");
  playButton.type = "button";
  playButton.className = "btn btn-play";
  playButton.textContent = "Play";
  playButton.setAttribute("aria-label", `Play ${score.title}`);
  playButton.addEventListener("click", () => {
    enableAudio();
    audio.playScore(name);
    syncStatus();
    pulse(card);
  });

  card.append(title, id, description, playButton);
  scoresGrid.append(card);
  scoreCards.set(name, card);
}

// Island scores section
const islandScoreNames = ["saltwatch", "thornhollow", "emberfall", "stillmere", "bonegate", "glassharbor", "mournhaven", "briarwick", "highmarch", "lumenfall"] as const;

for (const name of islandScoreNames) {
  const card = document.createElement("article");
  card.className = "card is-island";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = name.replace(/[A-Z]/g, " $&").trim();

  const id = document.createElement("p");
  id.className = "card-spec";
  id.textContent = `${name} · Island transition cue`;

  const description = document.createElement("p");
  description.className = "card-description";
  const islandDef = ISLAND_SCENARIOS.find((s) => s.id === name);
  description.textContent = islandDef ? islandDef.scenario : "Island transition music cue";

  const playButton = document.createElement("button");
  playButton.type = "button";
  playButton.className = "btn btn-play";
  playButton.textContent = "Play";
  playButton.setAttribute("aria-label", `Play ${name} island score`);
  playButton.addEventListener("click", () => {
    enableAudio();
    audio.playIslandScore(name as IslandScoreName);
    syncStatus();
    pulse(card);
  });

  card.append(title, id, description, playButton);
  scoresGrid.append(card);
}

function pulse(card: HTMLElement) {
  card.classList.remove("is-playing");
  // Restart the highlight animation for repeated clicks.
  void card.offsetWidth;
  card.classList.add("is-playing");
}

for (const eventName of AUDIO_EVENTS) {
  const card = document.createElement("article");
  card.className = "card";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = eventName;

  const description = document.createElement("p");
  description.className = "card-description";
  description.textContent = EVENT_DESCRIPTIONS[eventName];

  const spec = document.createElement("p");
  spec.className = "card-spec";
  spec.textContent = describeSpec(EVENT_SPECS[eventName]);

  const playButton = document.createElement("button");
  playButton.type = "button";
  playButton.className = "btn btn-play";
  playButton.textContent = "Play";
  playButton.setAttribute("aria-label", `Play ${eventName}`);
  playButton.addEventListener("click", () => {
    enableAudio();
    audio.play(eventName);
    pulse(card);
  });

  card.append(title, description, spec, playButton);
  eventsGrid.append(card);
}

syncStatus();
