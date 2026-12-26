export const SANDBOX_TEMPLATE = "yosaad1000/vibe-nextjs-test3";
export const SANDBOX_PROJECT_ROOT = "/home/user";
export const SANDBOX_PORT = 3000;

export const SANDBOX_TIMEOUT = 60_000 * 10 * 3; // 30 minutes in ms
export const SANDBOX_EXTENSION_STEP_MS = 60_000 * 15; // 15 minutes per active extension
export const SANDBOX_IDLE_THRESHOLD_MS = 60_000 * 15; // stop after 15 minutes of inactivity
export const SANDBOX_RENEW_WINDOW_MS = 60_000 * 10; // only extend when < 10 minutes remain
export const SANDBOX_MAX_EXTENSIONS = 4; // max 4 extensions per sandbox session
export const SANDBOX_MAX_LIFETIME_MS = 60_000 * 90; // 90-minute hard cap per sandbox instance
export const SANDBOX_KEEPALIVE_INTERVAL_MS = 60_000 * 5; // client sends heartbeat at most every 5 min
export const SANDBOX_ACTIVE_WINDOW_MS = 60_000 * 5; // client counts user as active if input within 5 min
export const SANDBOX_RESTORE_LOCK_STALE_MS = 60_000 * 2; // treat RESTORING lock older than 2 min as stale
export const SANDBOX_READY_TIMEOUT_MS = 25_000; // wait up to 25s for Next.js dev server on restore