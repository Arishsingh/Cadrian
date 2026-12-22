/** Plays public/click.wav: one small tick at a time, with as little delay as possible. */
const FILE = "/click.wav";
const MIN_GAP_MS = 100; // One press can never make two ticks.

// Main player: the sound is already decoded in memory, so it starts at once.
let context: AudioContext | undefined;
let buffer: AudioBuffer | undefined;
let current: AudioBufferSourceNode | undefined;
// Backup player, for the very first press while the main one is still waking up.
let backup: HTMLAudioElement | undefined;
let lastPlayed = -Infinity;

/** Loads the sound early, so the first press is not late. */
export function prepareSound() {
  if (backup) return;
  backup = new Audio(FILE);
  backup.preload = "auto";
  fetch(FILE)
    .then((response) => response.arrayBuffer())
    // An offline context can decode before the first press; a normal one is not allowed to start yet.
    .then((data) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
    .then((decoded) => (buffer = decoded))
    .catch(() => {}); // The backup player still works.
}

/** Call this from a press. Browsers, Safari above all, allow sound only after one. */
export function unlockSound() {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext({ latencyHint: "interactive" });
  // Safari also pauses it when the tab has been in the background.
  if (context.state !== "running") context.resume().catch(() => {});
}

export function playClick() {
  const now = performance.now();
  if (now - lastPlayed < MIN_GAP_MS) return;

  if (context?.state === "running" && buffer) {
    lastPlayed = now;
    current?.stop(); // Never two ticks on top of each other.
    current = context.createBufferSource();
    current.buffer = buffer;
    current.connect(context.destination);
    current.start();
    return;
  }
  if (!context || !backup) return; // No press yet, so every browser would refuse.
  lastPlayed = now;
  backup.currentTime = 0;
  backup.play().catch((error: unknown) => {
    console.warn(`Click sound was refused: ${error instanceof Error ? error.name : "unknown"}`);
  });
}
