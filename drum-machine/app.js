const TRACKS = [
  { id: "kick", name: "KICK", description: "Deep & grounded", color: "#c7f36a", icon: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>' },
  { id: "snare", name: "SNARE", description: "The backbeat", color: "#f6a86b", icon: '<path d="M4 8.5h16v7H4z"/><path d="m7 8.5 2 7m2-7 2 7m2-7 2 7"/>' },
  { id: "hat", name: "CLOSED HAT", description: "Keep it ticking", color: "#78c9e8", icon: '<path d="m7 7 10 10m0-10L7 17"/><path d="M4 12h16"/>' },
  { id: "clap", name: "CLAP", description: "A little extra", color: "#d89cf4", icon: '<path d="M8 5v6m4-8v8m4-6v6m4-3v4a7 7 0 0 1-14 0V7a1.5 1.5 0 0 1 3 0"/>' },
];
const STEPS = 16;
const patterns = {
  kick:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  hat:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
  clap:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

const sequencer = document.querySelector("#sequencer");
const stepNumbers = document.querySelector("#stepNumbers");
const playButton = document.querySelector("#playButton");
const playLabel = document.querySelector("#playLabel");
const tempoInput = document.querySelector("#tempo");
const swingInput = document.querySelector("#swing");
const tempoValue = document.querySelector("#tempoValue");
const swingValue = document.querySelector("#swingValue");
const stepReadout = document.querySelector("#stepReadout");
let audioContext;
let isPlaying = false;
let currentStep = -1;
let scheduledStep = 0;
let nextStepTime = 0;
let schedulerTimer;
let uiTimers = [];

for (let step = 0; step < STEPS; step += 1) {
  const number = document.createElement("span");
  number.textContent = String(step + 1).padStart(2, "0");
  stepNumbers.append(number);
}

TRACKS.forEach((track) => {
  const row = document.createElement("div");
  row.className = "track-row";
  row.style.setProperty("--track-color", track.color);

  const info = document.createElement("div");
  info.className = "track-info";
  info.innerHTML = `<span class="instrument-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${track.icon}</svg></span>
    <span><span class="track-name">${track.name}</span><span class="track-description">${track.description}</span></span>`;

  const steps = document.createElement("div");
  steps.className = "steps";
  steps.setAttribute("role", "group");
  steps.setAttribute("aria-label", `${track.name} steps`);
  patterns[track.id].forEach((active, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `step-button${active ? " is-active" : ""}`;
    button.setAttribute("aria-label", `${track.name}, step ${index + 1}`);
    button.setAttribute("aria-pressed", String(Boolean(active)));
    button.addEventListener("click", () => {
      patterns[track.id][index] = patterns[track.id][index] ? 0 : 1;
      button.classList.toggle("is-active", Boolean(patterns[track.id][index]));
      button.setAttribute("aria-pressed", String(Boolean(patterns[track.id][index])));
      if (patterns[track.id][index]) {
        ensureAudio();
        playSound(track.id, audioContext.currentTime);
      }
    });
    steps.append(button);
  });
  row.append(info, steps);
  sequencer.append(row);
});

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("This browser does not support Web Audio.");
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function playSound(id, time) {
  if (!audioContext) return;
  const output = audioContext.createGain();
  output.connect(audioContext.destination);
  const now = Math.max(time, audioContext.currentTime);

  if (id === "kick") {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(150, now);
    oscillator.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    envelope.gain.setValueAtTime(0.9, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    oscillator.connect(envelope).connect(output);
    oscillator.start(now);
    oscillator.stop(now + 0.4);
  } else if (id === "snare" || id === "clap") {
    const duration = id === "snare" ? 0.2 : 0.12;
    const noise = audioContext.createBufferSource();
    const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    const filter = audioContext.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = id === "snare" ? 1200 : 900;
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(id === "snare" ? 0.4 : 0.45, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(envelope).connect(output);
    noise.start(now);
    noise.stop(now + duration);
    if (id === "snare") {
      const tone = audioContext.createOscillator();
      const toneEnvelope = audioContext.createGain();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(180, now);
      toneEnvelope.gain.setValueAtTime(0.25, now);
      toneEnvelope.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      tone.connect(toneEnvelope).connect(output);
      tone.start(now);
      tone.stop(now + 0.1);
    }
  } else if (id === "hat") {
    const duration = 0.055;
    const noise = audioContext.createBufferSource();
    const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    const filter = audioContext.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.22, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(envelope).connect(output);
    noise.start(now);
    noise.stop(now + duration);
  }

  output.gain.setValueAtTime(0.75, now);
  output.gain.setValueAtTime(0.75, now + 0.01);
  output.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  output.gain.setValueAtTime(0, now + 0.51);
}

function paintPlayhead(step) {
  const rows = sequencer.querySelectorAll(".track-row");
  rows.forEach((row) => {
    row.querySelectorAll(".step-button").forEach((button, index) => {
      button.classList.toggle("is-playing", index === step);
    });
  });
  currentStep = step;
  stepReadout.textContent = String(step + 1).padStart(2, "0");
}

function scheduleStep(step, time) {
  TRACKS.forEach((track) => {
    if (patterns[track.id][step]) playSound(track.id, time);
  });
  const timer = window.setTimeout(() => {
    uiTimers = uiTimers.filter((scheduledTimer) => scheduledTimer !== timer);
    if (isPlaying) paintPlayhead(step);
  }, Math.max(0, (time - audioContext.currentTime) * 1000));
  uiTimers.push(timer);
}

function scheduler() {
  const lookahead = 0.12;
  while (nextStepTime < audioContext.currentTime + lookahead) {
    const step = scheduledStep;
    scheduleStep(step, nextStepTime);
    const baseDuration = 60 / Number(tempoInput.value) / 4;
    const swing = Number(swingInput.value) / 100;
    nextStepTime += baseDuration * (step % 2 === 0 ? 1 + swing : 1 - swing);
    scheduledStep = (step + 1) % STEPS;
  }
}

function stopPlayback(resetStep = true) {
  isPlaying = false;
  window.clearInterval(schedulerTimer);
  uiTimers.forEach(window.clearTimeout);
  uiTimers = [];
  playButton.classList.remove("is-playing");
  playButton.setAttribute("aria-label", "Play pattern");
  playLabel.textContent = "PLAY";
  if (resetStep) {
    currentStep = -1;
    stepReadout.textContent = "—";
    sequencer.querySelectorAll(".step-button").forEach((button) => button.classList.remove("is-playing"));
  }
}

function startPlayback() {
  ensureAudio();
  isPlaying = true;
  playButton.classList.add("is-playing");
  playButton.setAttribute("aria-label", "Pause pattern");
  playLabel.textContent = "PAUSE";
  currentStep = -1;
  scheduledStep = 0;
  nextStepTime = audioContext.currentTime + 0.05;
  scheduler();
  schedulerTimer = window.setInterval(scheduler, 25);
}

playButton.addEventListener("click", () => {
  if (isPlaying) stopPlayback(false);
  else startPlayback();
});
document.querySelector("#stopButton").addEventListener("click", () => stopPlayback(true));

tempoInput.addEventListener("input", () => {
  tempoValue.value = tempoInput.value;
});
swingInput.addEventListener("input", () => {
  swingValue.value = swingInput.value;
});

document.querySelector("#clearButton").addEventListener("click", () => {
  TRACKS.forEach((track, trackIndex) => {
    patterns[track.id].fill(0);
    sequencer.children[trackIndex].querySelectorAll(".step-button").forEach((button) => {
      button.classList.remove("is-active");
      button.setAttribute("aria-pressed", "false");
    });
  });
});

document.querySelector("#randomButton").addEventListener("click", () => {
  const probabilities = { kick: 0.22, snare: 0.17, hat: 0.48, clap: 0.1 };
  TRACKS.forEach((track, trackIndex) => {
    patterns[track.id] = Array.from({ length: STEPS }, (_, step) => {
      if (track.id === "kick" && step % 4 === 0) return Math.random() < 0.8 ? 1 : 0;
      if (track.id === "snare" && (step === 4 || step === 12)) return Math.random() < 0.82 ? 1 : 0;
      return Math.random() < probabilities[track.id] ? 1 : 0;
    });
    sequencer.children[trackIndex].querySelectorAll(".step-button").forEach((button, step) => {
      const active = Boolean(patterns[track.id][step]);
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  });
});

document.addEventListener("keydown", (event) => {
  if (event.code === "Space" && !event.repeat && !["BUTTON", "INPUT"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    if (isPlaying) stopPlayback(false);
    else startPlayback();
  }
  if (event.code === "Escape" && isPlaying) stopPlayback(true);
});
