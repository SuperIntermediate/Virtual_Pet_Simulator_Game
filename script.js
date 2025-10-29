// Virtual Pet Simulator - Logic with customization

const clamp = (val, min = 0, max = 100) => Math.min(max, Math.max(min, val));

const el = {
  pet: document.getElementById('pet'),
  petImg: document.getElementById('petImg'),
  hungerBar: document.getElementById('bar-hunger'),
  happinessBar: document.getElementById('bar-happiness'),
  energyBar: document.getElementById('bar-energy'),
  hungerVal: document.getElementById('value-hunger'),
  happinessVal: document.getElementById('value-happiness'),
  energyVal: document.getElementById('value-energy'),
  feedBtn: document.getElementById('feedBtn'),
  playBtn: document.getElementById('playBtn'),
  sleepBtn: document.getElementById('sleepBtn'),
  petType: document.getElementById('petType'),
  petImage: document.getElementById('petImage'),
  achievements: document.getElementById('achievements'),
  resetBtn: document.getElementById('resetBtn'),
  dayNight: document.getElementById('dayNight'),
  statusToast: document.getElementById('statusToast'),
};

const initial = {
  type: 'cat',
  hunger: 40,
  happiness: 60,
  energy: 60,
  sleeping: false,
  ticks: 0,
  dayNightPhase: 'day',
  hasImage: false,
};

let state = { ...initial };
let achievementSet = new Set();
let loopId = null;
// Achievement counters
let counters = {
  lowHungerTicks: 0,
  highHappinessTicks: 0,
  nightAwakeHappyTicks: 0,
  feedCount: 0,
  playCount: 0,
  sleepCount: 0,
};

// Balancing config and thresholds
const CONFIG = {
  baseRates: {
    awake: { hunger: 0.6, energy: -0.5, happinessWhenHungry: -0.4, happinessWhenFine: 0.1 },
    sleep: { energy: 1.2, hunger: 0.2 },
  },
  // Per-type adjustments (additive to base)
  perType: {
    cat: {
      awake: { hunger: 0.0, energy: 0.0, happinessWhenHungry: 0.0, happinessWhenFine: 0.0 },
      sleep: { energy: 0.0, hunger: 0.0 },
      interact: { feedHunger: -25, feedHappy: +6, playHappy: +18, playEnergy: -12, playHunger: +8 },
    },
    dog: {
      awake: { hunger: 0.1, energy: 0.1, happinessWhenHungry: -0.1, happinessWhenFine: +0.0 },
      sleep: { energy: +0.1, hunger: +0.0 },
      interact: { feedHunger: -22, feedHappy: +8, playHappy: +16, playEnergy: -10, playHunger: +10 },
    },
    dragon: {
      awake: { hunger: 0.2, energy: -0.1, happinessWhenHungry: -0.2, happinessWhenFine: +0.1 },
      sleep: { energy: +0.2, hunger: +0.1 },
      interact: { feedHunger: -28, feedHappy: +4, playHappy: +22, playEnergy: -16, playHunger: +12 },
    },
  },
  // Day-night modifiers (multipliers)
  timeMods: {
    day: { awakeEnergy: 1.0, awakeHunger: 1.0, sleepEnergy: 1.0, sleepHunger: 1.0 },
    night: { awakeEnergy: 1.2, awakeHunger: 0.9, sleepEnergy: 1.2, sleepHunger: 0.9 },
  },
  thresholds: {
    happyMin: 60,           // happiness above this contributes to happy mood
    hungerHappyMax: 60,     // hunger below this contributes to happy mood
    autoSleepEnergy: 5,     // auto sleep when energy dangerously low
    wakeEnergyMax: 100,     // auto wake at full energy
    achievementLowHunger: 60,    // seconds with hunger <= 30
    achievementHighHappy: 60,    // seconds with happiness >= 80
    achievementNightOwl: 45,     // seconds awake at night with happiness >= 70
  },
};

// Simple inline SVG images per pet type and state
const PET_IMAGES = {
  cat: {
    happy: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#ffd5a6"/>\
      <polygon points="24,24 48,8 48,40" fill="#ffd5a6"/>\
      <polygon points="136,24 112,8 112,40" fill="#ffd5a6"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <path d="M40 74 H60" stroke="#1f1f1f" stroke-width="3"/>\
      <path d="M100 74 H120" stroke="#1f1f1f" stroke-width="3"/>\
      <path d="M56 88 C80 104 104 88 104 88" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sad: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#ffd5a6"/>\
      <polygon points="24,24 48,8 48,40" fill="#ffd5a6"/>\
      <polygon points="136,24 112,8 112,40" fill="#ffd5a6"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <path d="M56 96 C80 80 104 96 104 96" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sleep: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#ffd5a6"/>\
      <path d="M40 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <path d="M96 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <text x="120" y="28" font-size="16">Z</text><text x="132" y="18" font-size="14">Z</text>\
      </svg>'
    )}`,
  },
  dog: {
    happy: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#d7c2a5"/>\
      <ellipse cx="32" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <ellipse cx="128" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="80" cy="68" r="10" fill="#1f1f1f"/>\
      <rect x="76" y="80" width="8" height="6" fill="#ff6b6b"/>\
      <path d="M56 88 C80 104 104 88 104 88" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sad: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#d7c2a5"/>\
      <ellipse cx="32" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <ellipse cx="128" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="80" cy="68" r="10" fill="#1f1f1f"/>\
      <path d="M56 96 C80 80 104 96 104 96" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sleep: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#d7c2a5"/>\
      <ellipse cx="32" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <ellipse cx="128" cy="36" rx="20" ry="14" fill="#d7c2a5"/>\
      <path d="M40 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <path d="M96 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <text x="120" y="28" font-size="16">Z</text><text x="132" y="18" font-size="14">Z</text>\
      </svg>'
    )}`,
  },
  dragon: {
    happy: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#a4f5b4"/>\
      <polygon points="24,16 40,6 48,28" fill="#7bd591"/>\
      <polygon points="136,16 120,6 112,28" fill="#7bd591"/>\
      <polygon points="80,8 92,22 68,22" fill="#7bd591"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <path d="M56 88 C80 104 104 88 104 88" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sad: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#a4f5b4"/>\
      <polygon points="24,16 40,6 48,28" fill="#7bd591"/>\
      <polygon points="136,16 120,6 112,28" fill="#7bd591"/>\
      <polygon points="80,8 92,22 68,22" fill="#7bd591"/>\
      <circle cx="56" cy="54" r="8" fill="#1f1f1f"/>\
      <circle cx="104" cy="54" r="8" fill="#1f1f1f"/>\
      <path d="M56 96 C80 80 104 96 104 96" stroke="#1f1f1f" stroke-width="4" fill="none"/>\
      </svg>'
    )}`,
    sleep: `data:image/svg+xml;utf8,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 128">\
      <rect width="160" height="128" rx="24" fill="#a4f5b4"/>\
      <polygon points="24,16 40,6 48,28" fill="#7bd591"/>\
      <polygon points="136,16 120,6 112,28" fill="#7bd591"/>\
      <polygon points="80,8 92,22 68,22" fill="#7bd591"/>\
      <path d="M40 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <path d="M96 54 h24" stroke="#1f1f1f" stroke-width="6"/>\
      <text x="120" y="28" font-size="16">Z</text><text x="132" y="18" font-size="14">Z</text>\
      </svg>'
    )}`,
  },
};

function setPetType(type) {
  state.type = type;
  el.pet.classList.remove('pet-cat', 'pet-dog', 'pet-dragon');
  el.pet.classList.add(`pet-${type}`);
  // Immediately refresh default image if no custom image is set
  if (!state.hasImage) updatePetVisual();
  // Update accessibility label
  el.pet.setAttribute('aria-label', `Your virtual pet (${type})`);
}


function setCustomImage(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  el.petImg.src = url;
  el.pet.classList.add('has-image');
  state.hasImage = true;
}

function clearCustomImage() {
  if (el.petImg.src) URL.revokeObjectURL(el.petImg.src);
  el.petImg.removeAttribute('src');
  el.pet.classList.remove('has-image');
  state.hasImage = false;
}

function updateBars() {
  const setBar = (barEl, valueEl, value) => {
    const v = clamp(value);
    barEl.querySelector('.fill').style.width = `${v}%`;
    valueEl.textContent = Math.round(v);
    barEl.setAttribute('aria-valuenow', Math.round(v));
    // Apply visual level classes
    const fill = barEl.querySelector('.fill');
    fill.classList.remove('ok', 'warn', 'bad');
    const id = barEl.id;
    let level = 'ok';
    if (id === 'bar-hunger') {
      // For hunger, lower is better
      if (v <= 30) level = 'ok';
      else if (v <= 70) level = 'warn';
      else level = 'bad';
    } else {
      // For happiness and energy, higher is better
      if (v >= 60) level = 'ok';
      else if (v >= 30) level = 'warn';
      else level = 'bad';
    }
    fill.classList.add(level);
  };
  setBar(el.hungerBar, el.hungerVal, state.hunger);
  setBar(el.happinessBar, el.happinessVal, state.happiness);
  setBar(el.energyBar, el.energyVal, state.energy);
}

function updatePetVisual() {
  // Use images with mood-based animation classes
  el.pet.classList.remove('state-happy', 'state-sad', 'state-sleep');
  const key = computeMood();
  if (!state.hasImage) {
    el.petImg.src = PET_IMAGES[state.type][key];
    el.pet.classList.add('has-image');
  }

  if (key === 'sleep') {
    el.pet.classList.add('state-sleep');
  } else if (key === 'happy') {
    el.pet.classList.add('state-happy');
  } else {
    el.pet.classList.add('state-sad');
  }
}

function computeMood() {
  if (state.sleeping) return 'sleep';
  const { happyMin, hungerHappyMax } = CONFIG.thresholds;
  if (state.happiness > happyMin && state.hunger < hungerHappyMax) return 'happy';
  return 'sad';
}

function updateControls() {
  el.feedBtn.disabled = state.sleeping;
  el.playBtn.disabled = state.sleeping;
  el.sleepBtn.textContent = state.sleeping ? 'Wake Up' : 'Sleep';
}

function toggleDayNight(force) {
  if (force) state.dayNightPhase = force;
  const body = document.body;
  if (state.dayNightPhase === 'night') {
    body.classList.add('is-night');
    el.dayNight.style.opacity = '0.15';
  } else {
    body.classList.remove('is-night');
    el.dayNight.style.opacity = '0.5';
  }
}

function tick() {
  state.ticks += 1;
  // Day-night toggle every 60 seconds
  if (state.ticks % 60 === 0) {
    state.dayNightPhase = state.dayNightPhase === 'day' ? 'night' : 'day';
    toggleDayNight();
  }

  const typeCfg = CONFIG.perType[state.type];
  const timeMod = CONFIG.timeMods[state.dayNightPhase];
  if (state.sleeping) {
    const sleepEnergy = (CONFIG.baseRates.sleep.energy + typeCfg.sleep.energy) * timeMod.sleepEnergy;
    const sleepHunger = (CONFIG.baseRates.sleep.hunger + typeCfg.sleep.hunger) * timeMod.sleepHunger;
    state.energy = clamp(state.energy + sleepEnergy);
    state.hunger = clamp(state.hunger + sleepHunger);
    if (state.energy >= CONFIG.thresholds.wakeEnergyMax) setSleeping(false);
  } else {
    const awakeHunger = (CONFIG.baseRates.awake.hunger + typeCfg.awake.hunger) * timeMod.awakeHunger;
    const awakeEnergy = (CONFIG.baseRates.awake.energy + typeCfg.awake.energy) * timeMod.awakeEnergy;
    state.hunger = clamp(state.hunger + awakeHunger);
    state.energy = clamp(state.energy + awakeEnergy);
    if (state.hunger > CONFIG.thresholds.hungerHappyMax) {
      state.happiness = clamp(state.happiness + (CONFIG.baseRates.awake.happinessWhenHungry + typeCfg.awake.happinessWhenHungry));
    } else {
      state.happiness = clamp(state.happiness + (CONFIG.baseRates.awake.happinessWhenFine + typeCfg.awake.happinessWhenFine));
    }
    if (state.energy <= CONFIG.thresholds.autoSleepEnergy) {
      setSleeping(true);
      showToast('Your pet is exhausted and fell asleep.');
    }
  }

  updateBars();
  updatePetVisual();
  updateControls();
  updateCounters();
  checkAchievements();
}

function checkAchievements() {
  // Instant thresholds
  if (state.happiness >= 95) award('Super Happy! 🏆', 'super-happy');
  if (state.hunger <= 10) award('Well Fed! 🍽️', 'well-fed');
  if (state.energy >= 95) award('Fully Rested! 😴', 'rested');

  // Counters-based achievements
  if (counters.lowHungerTicks >= CONFIG.thresholds.achievementLowHunger) award('Caretaker: Low Hunger 1m ⭐', 'caretaker-lowhunger-60');
  if (counters.highHappinessTicks >= CONFIG.thresholds.achievementHighHappy) award('Mood Master: Happy 1m ⭐', 'moodmaster-happy-60');
  if (counters.nightAwakeHappyTicks >= CONFIG.thresholds.achievementNightOwl) award('Night Owl: Happy at Night 🌙', 'night-owl');

  // Interaction milestones
  if (counters.feedCount >= 1) award('First Meal 🍽️', 'first-feed');
  if (counters.playCount >= 1) award('First Play 🎉', 'first-play');
  if (counters.sleepCount >= 1) award('First Nap 💤', 'first-sleep');
  if (counters.feedCount >= 10) award('Chef: 10 Feeds 👨‍🍳', 'chef-10');
  if (counters.playCount >= 10) award('Play Pal: 10 Plays 🤝', 'play-pal-10');
}
function award(text, key) {
  if (achievementSet.has(key)) return;
  achievementSet.add(key);
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = text;
  el.achievements.prepend(badge);
  showToast(`Achievement unlocked: ${text}`);
}

// Interactions
function onFeed() {
  if (state.sleeping) return;
  const it = CONFIG.perType[state.type].interact;
  state.hunger = clamp(state.hunger + it.feedHunger);
  state.happiness = clamp(state.happiness + it.feedHappy);
  wobble();
  updateBars();
  updatePetVisual();
  showToast('You fed your pet. Hunger decreased, happiness increased.');
  counters.feedCount += 1;
}
function onPlay() {
  if (state.sleeping) return;
  const it = CONFIG.perType[state.type].interact;
  state.happiness = clamp(state.happiness + it.playHappy);
  state.energy = clamp(state.energy + it.playEnergy);
  state.hunger = clamp(state.hunger + it.playHunger);
  bounce();
  updateBars();
  updatePetVisual();
  showToast('You played with your pet. Happiness up, energy down.');
  counters.playCount += 1;
}
function onSleepToggle() {
  if (!state.sleeping && state.energy >= 95) return; // already rested
  setSleeping(!state.sleeping);
  showToast(state.sleeping ? 'Your pet fell asleep.' : 'Your pet woke up!');
  counters.sleepCount += 1;
}

function wobble() {
  el.pet.animate([
    { transform: 'translateX(-50%) rotate(0deg)' },
    { transform: 'translateX(-50%) rotate(2deg)' },
    { transform: 'translateX(-50%) rotate(-2deg)' },
    { transform: 'translateX(-50%) rotate(0deg)' },
  ], { duration: 300, easing: 'ease-out' });
}
function bounce() {
  el.pet.animate([
    { transform: 'translateX(-50%) translateY(0)' },
    { transform: 'translateX(-50%) translateY(-12px)' },
    { transform: 'translateX(-50%) translateY(0)' },
  ], { duration: 300, easing: 'ease-out' });
}

function buildDefaultFace() {
  const eyeLeft = document.createElement('div');
  eyeLeft.className = 'eye left';
  const shineL = document.createElement('div');
  shineL.className = 'shine';
  eyeLeft.appendChild(shineL);

  const eyeRight = document.createElement('div');
  eyeRight.className = 'eye right';
  const shineR = document.createElement('div');
  shineR.className = 'shine';
  eyeRight.appendChild(shineR);

  const mouth = document.createElement('div');
  mouth.className = 'mouth';

  el.pet.appendChild(eyeLeft);
  el.pet.appendChild(eyeRight);
  el.pet.appendChild(mouth);
}

function bindEvents() {
  el.feedBtn.addEventListener('click', onFeed);
  el.playBtn.addEventListener('click', onPlay);
  el.sleepBtn.addEventListener('click', onSleepToggle);
  el.petType.addEventListener('change', (e) => setPetType(e.target.value));
  el.petImage.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) setCustomImage(file);
  });
  el.resetBtn.addEventListener('click', reset);
}

function reset() {
  state = { ...initial };
  achievementSet.clear();
  counters = { lowHungerTicks: 0, highHappinessTicks: 0, nightAwakeHappyTicks: 0, feedCount: 0, playCount: 0, sleepCount: 0 };
  el.achievements.innerHTML = '';
  clearCustomImage();
  setPetType(state.type);
  updateBars();
  updatePetVisual();
  toggleDayNight('day');
  updateControls();
}

function start() {
  buildDefaultFace();
  bindEvents();
  setPetType(state.type);
  updateBars();
  updatePetVisual();
  toggleDayNight('day');
  updateControls();
  loopId = setInterval(tick, 1000);
}

document.addEventListener('DOMContentLoaded', start);

// Toast helper
let toastTimer = null;
function showToast(msg) {
  if (!el.statusToast) return;
  el.statusToast.textContent = msg;
  el.statusToast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.statusToast.classList.remove('show');
    el.statusToast.textContent = '';
  }, 1500);
}

// Transition helper
function setSleeping(val) {
  state.sleeping = !!val;
  updatePetVisual();
  updateControls();
}

// Update achievement counters once per tick
function updateCounters() {
  if (state.hunger <= 30) counters.lowHungerTicks += 1; else counters.lowHungerTicks = 0;
  if (state.happiness >= 80) counters.highHappinessTicks += 1; else counters.highHappinessTicks = 0;
  if (state.dayNightPhase === 'night' && !state.sleeping && state.happiness >= 70) counters.nightAwakeHappyTicks += 1; else counters.nightAwakeHappyTicks = 0;
}