const API_BASE = "https://pjsekai-player-api.a0983439343.workers.dev";
const TOKEN_KEY = "pjskGoogleIdToken";
const NICKNAME_KEY = "pjskCommunityNickname";
const $ = (selector) => document.querySelector(selector);
const feedRoot = $("#communityFeed");
const statusNode = $("#communityComposeStatus");
const categoryLabels = { general: "一般交流", song: "歌曲與成績", team: "隊伍配置", help: "問題求助", showcase: "成果分享" };
let nextCursor = null;
let currentQuery = "";
let loading = false;

function token() {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

function setStatus(message) {
  if (statusNode) statusNode.textContent = message;
}

function makeNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

async function api(path, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(token() ? { Authorization: "Bearer " + token() } : {}), ...(options.headers || {}) };
  const response = await fetch(API_BASE + path, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "REQUEST_FAILED");
    error.status = response.status;
    throw error;
  }
  return payload;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "時間未知" : date.toLocaleString();
}

function setAuthState() {
  const signedIn = Boolean(token());
  $("#communityAuthStatus").textContent = signedIn ? "已登入，可發布與留言" : "請先在頁面上方使用 Google 登入";
  $("#communityPublishButton").disabled = !signedIn;
  $("#communityNickname").disabled = !signedIn;
  $("#communityCategory").disabled = !signedIn;
  $("#communityContent").disabled = !signedIn;
}

function buildComment(comment) {
  const row = makeNode("article", "community-comment");
  const head = makeNode("div", "community-comment-head");
  head.append(makeNode("strong", "", comment.nickname), makeNode("time", "", formatDate(comment.created_at)));
  row.append(head, makeNode("p", "", comment.content));
  const actions = makeNode("div", "community-comment-actions");
  if (token()) {
    const report = makeNode("button", "community-text-button", "檢舉留言");
    report.type = "button";
    report.addEventListener("click", async () => {
      const reason = prompt("請簡短說明檢舉原因");
      if (!reason?.trim()) return;
      try {
        await api("/api/community/reports", { method: "POST", body: JSON.stringify({ targetType: "comment", targetId: comment.id, reason }) });
        alert("已收到檢舉，感謝協助維護社群環境。");
      } catch (error) {
        alert("檢舉失敗：" + error.message);
      }
    });
    actions.append(report);
  }
  if (comment.isMine) {
    const remove = makeNode("button", "community-text-button", "刪除留言");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!confirm("確定刪除這則留言？")) return;
      try {
        await api("/api/community/comments/" + comment.id, { method: "DELETE" });
        row.remove();
      } catch (error) {
        alert("刪除失敗：" + error.message);
      }
    });
    actions.append(remove);
  }
  if (actions.childElementCount) row.append(actions);
  return row;
}

async function showComments(post, panel) {
  panel.replaceChildren(makeNode("div", "community-empty", "正在載入留言……"));
  try {
    const payload = await api("/api/community/posts/" + post.id + "/comments");
    panel.replaceChildren();
    const comments = payload.comments || [];
    if (!comments.length) panel.append(makeNode("div", "community-empty", "目前還沒有留言"));
    comments.forEach((comment) => panel.append(buildComment(comment)));
    if (token()) {
      const form = makeNode("form", "community-comment-form");
      const input = makeNode("textarea");
      input.rows = 2;
      input.maxLength = 500;
      input.placeholder = "寫下留言";
      input.required = true;
      const submit = makeNode("button", "", "送出留言");
      submit.type = "submit";
      form.append(input, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await api("/api/community/posts/" + post.id + "/comments", {
            method: "POST",
            body: JSON.stringify({ nickname: $("#communityNickname").value.trim(), content: input.value })
          });
          await showComments(post, panel);
        } catch (error) {
          alert(error.message === "COMMENT_RATE_LIMITED" ? "留言太頻繁，請稍後再試。" : "留言失敗：" + error.message);
        } finally {
          submit.disabled = false;
        }
      });
      panel.append(form);
    } else {
      panel.append(makeNode("p", "community-login-note", "登入 Google 帳號後即可留言"));
    }
  } catch (error) {
    panel.replaceChildren(makeNode("div", "community-empty", "留言載入失敗：" + error.message));
  }
}

function buildPost(post) {
  const article = makeNode("article", "community-post");
  article.dataset.postId = post.id;
  const head = makeNode("div", "community-post-head");
  const author = makeNode("div", "community-post-author");
  author.append(makeNode("strong", "", post.nickname), makeNode("span", "", categoryLabels[post.category] || categoryLabels.general));
  head.append(author, makeNode("time", "", formatDate(post.created_at)));
  const content = makeNode("p", "community-post-content", post.content);
  const actions = makeNode("div", "community-post-actions");
  const like = makeNode("button", "community-action", (post.likedByMe ? "已讚" : "讚") + " · " + Number(post.like_count || 0));
  like.type = "button";
  like.disabled = !token();
  like.addEventListener("click", async () => {
    like.disabled = true;
    try {
      const liked = await api("/api/community/posts/" + post.id + "/like", { method: post.likedByMe ? "DELETE" : "POST" });
      post.likedByMe = liked.liked;
      post.like_count = Math.max(0, Number(post.like_count || 0) + (liked.liked ? 1 : -1));
      like.textContent = (post.likedByMe ? "已讚" : "讚") + " · " + post.like_count;
    } catch (error) {
      alert("操作失敗：" + error.message);
    } finally {
      like.disabled = false;
    }
  });
  const commentsButton = makeNode("button", "community-action", "留言 · " + Number(post.comment_count || 0));
  commentsButton.type = "button";
  const report = makeNode("button", "community-action", "檢舉");
  report.type = "button";
  report.addEventListener("click", async () => {
    if (!token()) return alert("請先登入 Google 帳號");
    const reason = prompt("請簡短說明檢舉原因");
    if (!reason?.trim()) return;
    try {
      await api("/api/community/reports", { method: "POST", body: JSON.stringify({ targetType: "post", targetId: post.id, reason }) });
      alert("已收到檢舉，感謝協助維護社群環境。");
    } catch (error) {
      alert("檢舉失敗：" + error.message);
    }
  });
  actions.append(like, commentsButton, report);
  if (post.isMine) {
    const remove = makeNode("button", "community-action danger", "刪除");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!confirm("確定刪除這則動態？")) return;
      try {
        await api("/api/community/posts/" + post.id, { method: "DELETE" });
        article.remove();
      } catch (error) {
        alert("刪除失敗：" + error.message);
      }
    });
    actions.append(remove);
  }
  const comments = makeNode("section", "community-comments");
  comments.hidden = true;
  let commentsCloseTimer = 0;
  commentsButton.setAttribute("aria-expanded", "false");
  commentsButton.addEventListener("click", async () => {
    if (commentsCloseTimer) {
      clearTimeout(commentsCloseTimer);
      commentsCloseTimer = 0;
    }
    if (comments.hidden || comments.classList.contains("is-closing")) {
      comments.classList.remove("is-closing");
      comments.hidden = false;
      commentsButton.setAttribute("aria-expanded", "true");
      if (!comments.dataset.loaded) {
        await showComments(post, comments);
        comments.dataset.loaded = "true";
      }
      return;
    }
    commentsButton.setAttribute("aria-expanded", "false");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      comments.hidden = true;
      return;
    }
    comments.classList.add("is-closing");
    commentsCloseTimer = window.setTimeout(() => {
      comments.hidden = true;
      comments.classList.remove("is-closing");
      commentsCloseTimer = 0;
    }, 190);
  });
  article.append(head, content, actions, comments);
  return article;
}

async function loadFeed(reset = true) {
  if (loading) return;
  loading = true;
  if (reset) {
    nextCursor = null;
    feedRoot.replaceChildren(makeNode("div", "community-empty", "正在載入社群動態……"));
  }
  const params = new URLSearchParams({ limit: "20" });
  if (currentQuery) params.set("q", currentQuery);
  if (!reset && nextCursor) params.set("cursor", nextCursor);
  try {
    const payload = await api("/api/community/feed?" + params.toString());
    if (reset) feedRoot.replaceChildren();
    const posts = payload.posts || [];
    if (!posts.length && reset) feedRoot.append(makeNode("div", "community-empty", "目前沒有符合條件的動態，發布第一則分享吧"));
    posts.forEach((post) => feedRoot.append(buildPost(post)));
    nextCursor = payload.nextCursor || null;
    $("#communityLoadMore").hidden = !nextCursor;
  } catch (error) {
    if (reset) feedRoot.replaceChildren(makeNode("div", "community-empty", "社群暫時無法載入：" + error.message));
    $("#communityLoadMore").hidden = true;
  } finally {
    loading = false;
  }
}

$("#communityPostForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!token()) return setStatus("請先使用頁面上方的 Google 登入");
  const nickname = $("#communityNickname").value.trim();
  const content = $("#communityContent").value.trim();
  if (nickname.length < 2 || !content) return setStatus("請填寫至少 2 個字的暱稱與貼文內容");
  const button = $("#communityPublishButton");
  button.disabled = true;
  try {
    await api("/api/community/posts", {
      method: "POST",
      body: JSON.stringify({ nickname, content, category: $("#communityCategory").value })
    });
    localStorage.setItem(NICKNAME_KEY, nickname);
    $("#communityContent").value = "";
    setStatus("動態已發布");
    await loadFeed(true);
  } catch (error) {
    setStatus(error.message === "POST_RATE_LIMITED" ? "發文太頻繁，請稍後再試。" : "發布失敗：" + error.message);
  } finally {
    setAuthState();
    button.disabled = !token();
  }
});

$("#communitySearchForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  currentQuery = $("#communitySearch").value.trim();
  loadFeed(true);
});
$("#communityRefresh")?.addEventListener("click", () => loadFeed(true));
$("#communityLoadMore")?.addEventListener("click", () => loadFeed(false));
$("#communityNickname").value = localStorage.getItem(NICKNAME_KEY) || "";
setAuthState();
window.addEventListener("pjsekai:pagechange", (event) => {
  if (event.detail?.page === "community") {
    setAuthState();
    loadFeed(true);
  }
});
window.addEventListener("focus", setAuthState);
window.addEventListener("storage", setAuthState);
window.addEventListener("pjsk:account-session", setAuthState);
window.addEventListener("pjsk:cloud-data-applied", () => {
  setAuthState();
  const nickname = $("#communityNickname");
  if (nickname) nickname.value = localStorage.getItem(NICKNAME_KEY) || "";
});
if (document.querySelector('.page.active[data-page="community"]')) loadFeed(true);
