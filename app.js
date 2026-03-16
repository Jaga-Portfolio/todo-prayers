const STORAGE_KEY = "missionPrayerState";

const TROPHY_MILESTONES = [7, 30, 60, 90, 120, 150, 180];
const LEVELS = [
  { name: "Seed", min: 0 },
  { name: "Faithful Intercessor", min: 7 },
  { name: "Mission Partner", min: 30 },
  { name: "Steadfast Watchman", min: 60 },
  { name: "Global Encourager", min: 90 },
  { name: "Feet of Good News", min: 120 },
];

const MISSIONARY_FOCUS = [
  "Pray for church planters serving in areas with conflict and instability.",
  "Pray for Bible translators laboring to bring Scripture into heart languages.",
  "Pray for missionary families raising children far from home and support.",
  "Pray for local believers facing pressure for sharing the Gospel publicly.",
  "Pray for open doors in universities and cities closed to Christian workers.",
  "Pray for strength and protection for workers among refugees and displaced people.",
];

const els = {
  notificationBar: document.getElementById("notificationBar"),
  yesBtn: document.getElementById("yesBtn"),
  laterBtn: document.getElementById("laterBtn"),
  streakCount: document.getElementById("streakCount"),
  streakProgress: document.getElementById("streakProgress"),
  nextTrophyHint: document.getElementById("nextTrophyHint"),
  levelValue: document.getElementById("levelValue"),
  graceStatus: document.getElementById("graceStatus"),
  reminderTime: document.getElementById("reminderTime"),
  leadMinutes: document.getElementById("leadMinutes"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  missionaryFocus: document.getElementById("missionaryFocus"),
  trophiesGrid: document.getElementById("trophiesGrid"),
};

const getTodayKey = (date = new Date()) =>
  date.toLocaleDateString("en-CA", { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });

const defaultState = {
  streak: 0,
  lastPrayerDate: null,
  graceUsed: false,
  reminderTime: "19:00",
  leadMinutes: 10,
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : { ...defaultState };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function daysBetween(start, end) {
  const startDate = new Date(start + "T00:00:00");
  const endDate = new Date(end + "T00:00:00");
  const ms = endDate - startDate;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function reconcileStreak() {
  if (!state.lastPrayerDate) return;
  const today = getTodayKey();
  const diff = daysBetween(state.lastPrayerDate, today);

  if (diff <= 1) return;

  if (diff === 2 && !state.graceUsed) {
    state.graceUsed = true;
  } else {
    state.streak = 0;
    state.graceUsed = false;
  }
}

function getCurrentLevelName(streak) {
  return LEVELS.filter((level) => streak >= level.min).at(-1).name;
}

function getNextMilestone(streak) {
  const next = TROPHY_MILESTONES.find((m) => m > streak);
  if (next) return next;
  const extra = Math.ceil((streak + 1) / 30) * 30;
  return extra;
}

function renderMissionaryFocus() {
  const today = new Date();
  const index = today.getDate() % MISSIONARY_FOCUS.length;
  els.missionaryFocus.textContent = MISSIONARY_FOCUS[index];
}

function renderTrophies() {
  const dynamicMilestones = [
    ...TROPHY_MILESTONES,
    ...Array.from({ length: 4 }, (_, i) => 210 + i * 30),
  ];

  els.trophiesGrid.innerHTML = "";
  dynamicMilestones.forEach((milestone) => {
    const card = document.createElement("article");
    const unlocked = state.streak >= milestone;
    card.className = `trophy ${unlocked ? "unlocked" : ""}`;
    card.innerHTML = `
      <p>${unlocked ? "🏆" : "🔒"}</p>
      <strong>${milestone} Days</strong>
      <p class="muted">${unlocked ? "Unlocked" : "Keep praying"}</p>
    `;
    els.trophiesGrid.appendChild(card);
  });
}

function render() {
  reconcileStreak();
  saveState();

  const next = getNextMilestone(state.streak);
  const prev = Math.max(...[0, ...TROPHY_MILESTONES.filter((m) => m <= state.streak)]);
  const ratio = ((state.streak - prev) / (next - prev || 1)) * 100;

  els.streakCount.textContent = state.streak;
  els.streakProgress.style.width = `${Math.max(0, Math.min(100, ratio))}%`;
  els.nextTrophyHint.textContent = `${next - state.streak} more day(s) to ${next}-day trophy.`;
  els.levelValue.textContent = getCurrentLevelName(state.streak);
  els.graceStatus.textContent = state.graceUsed
    ? "Grace day already used for this streak."
    : "One grace day available if you miss one day.";

  els.reminderTime.value = state.reminderTime;
  els.leadMinutes.value = String(state.leadMinutes);

  renderMissionaryFocus();
  renderTrophies();
}

function markPrayerDone() {
  const today = getTodayKey();
  if (state.lastPrayerDate === today) {
    hideNotification();
    return;
  }

  if (!state.lastPrayerDate) {
    state.streak = 1;
  } else {
    const diff = daysBetween(state.lastPrayerDate, today);
    if (diff === 1) {
      state.streak += 1;
    } else if (diff === 2 && !state.graceUsed) {
      state.graceUsed = true;
      state.streak += 1;
    } else if (diff > 2) {
      state.streak = 1;
      state.graceUsed = false;
    }
  }

  state.lastPrayerDate = today;
  saveState();
  render();
  hideNotification();
}

function showNotification() {
  els.notificationBar.classList.remove("hidden");
}

function hideNotification() {
  els.notificationBar.classList.add("hidden");
}

function parseReminderDate(now = new Date()) {
  const [hour, minute] = state.reminderTime.split(":").map(Number);
  const remindAt = new Date(now);
  remindAt.setHours(hour, minute - Number(state.leadMinutes), 0, 0);
  return remindAt;
}

function evaluateReminder(now = new Date()) {
  const remindAt = parseReminderDate(now);
  const today = getTodayKey(now);

  if (now >= remindAt && state.lastPrayerDate !== today) {
    showNotification();
  }
}

els.saveSettingsBtn.addEventListener("click", () => {
  state.reminderTime = els.reminderTime.value || "19:00";
  state.leadMinutes = Number(els.leadMinutes.value || 0);
  saveState();
  evaluateReminder();
});

els.yesBtn.addEventListener("click", markPrayerDone);
els.laterBtn.addEventListener("click", hideNotification);

render();
evaluateReminder();
setInterval(() => evaluateReminder(new Date()), 30 * 1000);
