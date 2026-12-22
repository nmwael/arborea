export interface TitleController {
  show(): void;
  hide(): void;
  onPlay(handler: () => void): void;
  onLoad(handler: () => void): void;
}

export function createTitle(): TitleController {
  const TITLE_SELECTOR = "#title-screen";
  const PLAY_SELECTOR = "#title-play";
  const LOAD_SELECTOR = "#title-load";

  function requireElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`Title element not found: ${selector}`);
    return element;
  }

  const screen = requireElement<HTMLElement>(TITLE_SELECTOR);
  const playBtn = requireElement<HTMLElement>(PLAY_SELECTOR);
  const loadBtn = requireElement<HTMLElement>(LOAD_SELECTOR);

  // Internal handlers called by the returned callbacks
  let onPlayHandler = () => {};
  let onLoadHandler = () => {};

  // Play button click — delegate to the director-registered handler
  playBtn.addEventListener("click", () => onPlayHandler());

  // Load button click — delegate to the director-registered handler
  loadBtn.addEventListener("click", () => onLoadHandler());

  // Keyboard navigation (Enter activates the focused button)
  screen.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      if (document.activeElement === playBtn) onPlayHandler();
      if (document.activeElement === loadBtn) onLoadHandler();
    }
    if (event.key === "ArrowDown") {
      if (document.activeElement !== loadBtn) loadBtn.focus();
    }
    if (event.key === "ArrowUp") {
      if (document.activeElement !== playBtn) playBtn.focus();
    }
  });

  return {
    show() {
      screen.hidden = false;
      playBtn.focus();
    },
    hide() {
      screen.hidden = true;
    },
    onPlay(handler: () => void) {
      onPlayHandler = handler;
    },
    onLoad(handler: () => void) {
      onLoadHandler = handler;
    },
  };
}