const GOOGLE_CLIENT_ID = "724422617291-j4req87o5hn7bckbpom1fnpflqumbl2q.apps.googleusercontent.com";
const API_BASE = "https://pjsekai-player-api.a0983439343.workers.dev";
const ACCOUNT_SCOPE_KEY = "pjskCloudAccountSub";
const ID_TOKEN_SESSION_KEY = "pjskGoogleIdToken";
const ID_TOKEN_EXPIRES_AT_KEY = "pjskGoogleIdTokenExpiresAt";
const SYNC_KEYS = [
  "sekaiTheme", "sekaiGlassOpacity", "pjskAnniversaryCover", "pjskInterfaceLanguage",
  "pjskSongFavorites", "pjskSongRecords", "pjskSongPlaylists", "pjskSongPlayHistoryV1",
  "pjskSongRegion", "pjskSongViewV1", "pjskUiStateV1",
  "pjskLastPlayerLookup", "pjskSavedPlayersV2", "pjskPlayerHistoryV1",
  "pjskGameToolsV2", "pjskDojoSettingsV1", "pjskApOffsetV1", "pjskNextStaminaRecoveryV1",
  "pjskCommunityNickname"
];

let idToken = "";
let applyingCloud = false;
let syncRunning = false;
let syncQueued = false;
let lastCloudUpdatedAt = null;
let cloudPollTimer = 0;

const button = document.getElementById("googleAccountButton");
const status = document.getElementById("googleAccountStatus");
const signOutButton = document.getElementById("googleAccountSignOut");

function showStatus(message) {
  if (status) status.textContent = message;
}

function tokenExpiry(token) {
  try {
    const value = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(value + "=".repeat((4 - value.length % 4) % 4)));
    return Number(payload.exp) * 1000;
  } catch {
    return 0;
  }
}

function snapshot() {
  const data = {};
  for (const key of SYNC_KEYS) {
    const value = localStorage.getItem(key);
    if (value === null) continue;
    if (key === "pjskUiStateV1") {
      try {
        const state = JSON.parse(value);
        if (state && typeof state === "object" && !Array.isArray(state)) {
          const { activePage, scrollY, ...sharedState } = state;
          data[key] = JSON.stringify(sharedState);
        }
      } catch {}
      continue;
    }
    data[key] = value;
  }
  return data;
}

function applySnapshot(data) {
  applyingCloud = true;
  try {
    for (const key of SYNC_KEYS) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        if (key === "pjskUiStateV1") {
          let localState = {};
          let incomingState = {};
          try {
            localState = JSON.parse(localStorage.getItem(key) || "{}") || {};
            incomingState = JSON.parse(String(data[key]) || "{}") || {};
          } catch {}
          const mergedState = {
            ...incomingState,
            activePage: localState.activePage || "home",
            scrollY: Number(localState.scrollY) || 0,
            savedAt: localState.savedAt || incomingState.savedAt || Date.now()
          };
          localStorage.setItem(key, JSON.stringify(mergedState));
        } else {
          localStorage.setItem(key, String(data[key]));
        }
      } else if (key !== "pjskUiStateV1") {
        localStorage.removeItem(key);
      }
    }
  } finally {
    applyingCloud = false;
  }

  window.PJSEKAI?.applyCloudSettings?.();
  window.PJSEKAI?.applyCloudUiState?.();
  window.PJSEKAI?.refreshCloudSongData?.();
  window.dispatchEvent(new Event("pjsk:cloud-data-applied"));
}

function clearGoogleSession(message = "Google 登入已逾期，請重新登入") {
  idToken = "";
  window.dispatchEvent(new Event("pjsk:account-session"));
  sessionStorage.removeItem(ID_TOKEN_SESSION_KEY);
  sessionStorage.removeItem(ID_TOKEN_EXPIRES_AT_KEY);
  sessionStorage.removeItem("pjskGoogleAccessToken");
  sessionStorage.removeItem("pjskGoogleAccessTokenExpiresAt");
  clearInterval(cloudPollTimer);
  cloudPollTimer = 0;
  syncQueued = false;
  if (signOutButton) signOutButton.hidden = true;
  if (button) {
    button.textContent = "使用 Google 登入";
    button.disabled = false;
  }
  showStatus(message);
}

async function api(method, body) {
  const response = await fetch(API_BASE + "/api/account/data", {
    method,
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + idToken,
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    // The Google script only loads on sign-in, so recovery may be impossible after a reload.
    clearGoogleSession(window.google?.accounts?.id
      ? "Google 登入憑證需要更新，正在嘗試自動恢復登入…"
      : "Google 登入已逾期，請重新登入");
    window.setTimeout(() => {
      if (!idToken && window.google?.accounts?.id) promptForGoogleAccount();
    }, 250);
    const error = new Error("GOOGLE_AUTH_EXPIRED");
    error.status = 401;
    throw error;
  }
  if (!response.ok) throw new Error(payload.error || "SYNC_FAILED");
  return payload;
}

async function syncNow() {
  if (!idToken || applyingCloud) return;
  if (syncRunning) {
    syncQueued = true;
    return;
  }

  syncRunning = true;
  try {
    do {
      syncQueued = false;
      const result = await api("PUT", { data: snapshot() });
      lastCloudUpdatedAt = result.updatedAt || lastCloudUpdatedAt;
    } while (syncQueued && idToken);
    showStatus("已即時同步至 Google 帳號");
  } catch (error) {
    // For an expired token api() has already signed out and explained what happens next.
    if (error.message !== "GOOGLE_AUTH_EXPIRED") showStatus("同步失敗：" + error.message);
  } finally {
    syncRunning = false;
  }
}

function scheduleSync() {
  if (!idToken || applyingCloud) return;
  syncQueued = true;
  syncNow();
}

async function pullCloudChanges() {
  if (!idToken || applyingCloud || syncRunning || syncQueued) return;
  try {
    const cloud = await api("GET");
    if (!idToken || syncQueued || syncRunning) return;
    if (cloud.accountSub !== localStorage.getItem(ACCOUNT_SCOPE_KEY)) return;
    if (cloud.updatedAt && cloud.updatedAt !== lastCloudUpdatedAt) {
      lastCloudUpdatedAt = cloud.updatedAt;
      applySnapshot(cloud.data || {});
      showStatus("已接收其他裝置的最新變更");
    }
  } catch {}
}

const originalSetItem = Storage.prototype.setItem;
const originalRemoveItem = Storage.prototype.removeItem;
Storage.prototype.setItem = function(key, value) {
  const oldValue = this.getItem(String(key));
  originalSetItem.call(this, key, value);
  if (this === localStorage && SYNC_KEYS.includes(String(key)) &&
      oldValue !== String(value)) scheduleSync();
};
Storage.prototype.removeItem = function(key) {
  const oldValue = this.getItem(String(key));
  originalRemoveItem.call(this, key);
  if (this === localStorage && SYNC_KEYS.includes(String(key)) &&
      oldValue !== null) scheduleSync();
};

const ACCOUNT_BACKUP_PREFIX = "pjskCloudBackup:";

function readAccountBackup(subject) {
  try {
    const saved = localStorage.getItem(ACCOUNT_BACKUP_PREFIX + subject);
    const data = saved ? JSON.parse(saved) : {};
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

async function finishAccountConnection(cloud) {
  const subject = String(cloud.accountSub || "");
  if (!subject) throw new Error("GOOGLE_IDENTITY_INVALID");

  const previousSubject = localStorage.getItem(ACCOUNT_SCOPE_KEY);
  const localData = snapshot();
  let accountLocalData = localData;

  if (previousSubject && previousSubject !== subject) {
    try {
      localStorage.setItem(ACCOUNT_BACKUP_PREFIX + previousSubject, JSON.stringify(localData));
    } catch {}
    accountLocalData = readAccountBackup(subject);
    showStatus("正在切換 Google 帳號並載入該帳號的資料…");
  }

  lastCloudUpdatedAt = cloud.updatedAt || null;
  const cloudData = cloud.data || {};
  const mergedData = { ...accountLocalData, ...cloudData };
  const missingCloudKeys = Object.keys(mergedData).some(
    (key) => !Object.prototype.hasOwnProperty.call(cloudData, key)
  );

  if (Object.keys(cloudData).length) {
    if (missingCloudKeys) await api("PUT", { data: mergedData });
    applySnapshot(mergedData);
  } else {
    await api("PUT", { data: mergedData });
    applySnapshot(mergedData);
    showStatus("已將這台裝置的資料首次備份至雲端");
  }

  localStorage.setItem(ACCOUNT_SCOPE_KEY, subject);
  if (button) {
    button.textContent = "已連結 Google 帳號";
    button.disabled = false;
  }
  if (signOutButton) signOutButton.hidden = false;
  if (!cloudPollTimer) cloudPollTimer = window.setInterval(pullCloudChanges, 15000);
  window.dispatchEvent(new Event("pjsk:account-session"));
}

async function onGoogleCredential(response) {
  idToken = response.credential || "";
  if (!idToken) {
    if (button) button.disabled = false;
    showStatus("Google 沒有回傳有效的登入憑證");
    return;
  }

  const expiresAt = tokenExpiry(idToken);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() + 30000) {
    if (button) button.disabled = false;
    showStatus("Google 登入憑證已逾期，請重新登入");
    return;
  }
  sessionStorage.setItem(ID_TOKEN_SESSION_KEY, idToken);
  sessionStorage.setItem(ID_TOKEN_EXPIRES_AT_KEY, String(expiresAt));
  sessionStorage.removeItem("pjskGoogleAccessToken");
  sessionStorage.removeItem("pjskGoogleAccessTokenExpiresAt");
  if (button) button.disabled = true;
  showStatus("正在載入雲端資料…");
  try {
    await finishAccountConnection(await api("GET"));
    window.PJSEKAI?.toast("Google 帳號已連結");
  } catch (error) {
    clearGoogleSession(error.status === 401
      ? "Google 授權無效，請重新登入"
      : "登入成功，但資料同步失敗：" + error.message);
    if (button) button.disabled = false;
  }
}

window.addEventListener("storage", (event) => {
  if (SYNC_KEYS.includes(event.key)) scheduleSync();
});
window.addEventListener("focus", () => {
  if (idToken) pullCloudChanges();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && idToken) pullCloudChanges();
});

function promptForGoogleAccount() {
  if (!window.google?.accounts?.id) return;
  // FedCM does not support One Tap display-moment status notifications.
  // Call prompt without a moment listener; credential delivery remains in onGoogleCredential.
  window.google.accounts.id.prompt();
}

let googleSignInPromise = null;

async function initializeGoogleSignIn() {
  if (!button) return;
  if (!googleSignInPromise) {
    googleSignInPromise = (async () => {
      if (!window.google?.accounts?.id) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://accounts.google.com/gsi/client";
          script.async = true;
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
      }
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: onGoogleCredential,
        auto_select: true,
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: false
      });
    })().catch((error) => {
      googleSignInPromise = null;
      throw error;
    });
  }
  try {
    await googleSignInPromise;
    promptForGoogleAccount();
  } catch {
    showStatus("Google 登入元件載入失敗，請檢查網路後重試");
  }
}

button?.addEventListener("click", () => {
  if (button.disabled) return;
  showStatus("正在載入 Google 登入元件…");
  initializeGoogleSignIn();
});

async function restoreSession() {
  const savedToken = sessionStorage.getItem(ID_TOKEN_SESSION_KEY);
  if (!savedToken) return;

  const expiresAt = Number(sessionStorage.getItem(ID_TOKEN_EXPIRES_AT_KEY));
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() + 30000 || tokenExpiry(savedToken) <= Date.now() + 30000) {
    clearGoogleSession();
    return;
  }

  idToken = savedToken;
  if (button) button.disabled = true;
  showStatus("正在確認 Google 登入狀態…");
  try {
    await finishAccountConnection(await api("GET"));
    showStatus("Google 帳號已連結，雲端設定與資料已同步");
    if (!cloudPollTimer) cloudPollTimer = window.setInterval(pullCloudChanges, 15000);
  } catch (error) {
    if (error.message !== "GOOGLE_AUTH_EXPIRED") clearGoogleSession();
  }
}

function signOut() {
  window.google?.accounts?.id?.disableAutoSelect?.();
  clearGoogleSession("尚未登入");
}

signOutButton?.addEventListener("click", () => {
  if (!idToken) return;
  if (!window.confirm("確定要登出 Google 帳號嗎？登出後將停止雲端同步。")) return;
  signOut();
});
restoreSession();
