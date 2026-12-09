const KEY_MUTED = "wawaji:muted";
const KEY_PRIZES = "wawaji:prizes";
const KEY_ATTEMPTS = "wawaji:attempts";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage can be unavailable in private mode — play on */
  }
}

export const storage = {
  loadMuted() {
    return read(KEY_MUTED, false) === true;
  },
  saveMuted(muted) {
    write(KEY_MUTED, muted === true);
  },
  loadPrizes() {
    const value = read(KEY_PRIZES, []);
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  },
  savePrizes(prizes) {
    write(KEY_PRIZES, prizes.slice(-200));
  },
  loadAttempts() {
    const n = Number(read(KEY_ATTEMPTS, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  },
  saveAttempts(attempts) {
    write(KEY_ATTEMPTS, attempts);
  },
  clearStats() {
    try {
      localStorage.removeItem(KEY_PRIZES);
      localStorage.removeItem(KEY_ATTEMPTS);
    } catch {
      /* ignore */
    }
  },
};
