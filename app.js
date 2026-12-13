
const DB_KEY = "poker-intel-v1";

let db = { players: [], observations: [] };
let currentId = null;
let photoData = null;

const LEVELS = ["極高", "高", "正常", "低", "極低"];

const STYLE_MAP = {
  "TAG": "緊凶型",
  "LAG": "鬆凶型",
  "Nit": "超緊型",
  "Loose Passive": "鬆被動型",
  "Calling Station": "跟注站型",
  "Maniac": "瘋狂型",
  "未知": "未知",
  "未分類": "未分類"
};

function styleName(value) {
  return STYLE_MAP[value] || value || "未分類";
}

// 8-handed live cash game 參考區間
// 這些是現場觀察用的粗略參考，不是 Solver 標準答案。
const HUD_RANGES = {
  vpip: {
    label: "VPIP",
    ranges: [">30%", "23–30%", "18–23%", "16–18%", "<16%"],
    legacy: [30, 23, 18, 16]
  },
  pfr: {
    label: "PFR",
    ranges: [">22%", "17–22%", "11–17%", "8–11%", "<8%"],
    legacy: [22, 17, 11, 8]
  },
  threeBet: {
    label: "3-Bet",
    ranges: [">13%", "10–13%", "6–10%", "4–6%", "<4%"],
    legacy: [13, 10, 6, 4]
  },
  fold3: {
    label: "Fold to 3-Bet",
    ranges: [">70%", "60–70%", "45–60%", "35–45%", "<35%"],
    legacy: [70, 60, 45, 35]
  },
  cbet: {
    label: "C-Bet",
    ranges: [">75%", "65–75%", "50–65%", "40–50%", "<40%"],
    legacy: [75, 65, 50, 40]
  },
  foldCbet: {
    label: "Fold to C-Bet",
    ranges: [">65%", "55–65%", "40–55%", "30–40%", "<30%"],
    legacy: [65, 55, 40, 30]
  },
  fourBet: {
    label: "4-Bet",
    ranges: [">16%", "12–16%", "8–12%", "5–8%", "<5%"],
    legacy: [16, 12, 8, 5]
  },
  fold4: {
    label: "Fold to 4-Bet",
    ranges: [">70%", "60–70%", "40–60%", "30–40%", "<30%"],
    legacy: [70, 60, 40, 30]
  },
  checkRaise: {
    label: "Check-Raise（Flop）",
    ranges: [">20%", "14–20%", "8–14%", "5–8%", "<5%"],
    legacy: [20, 14, 8, 5]
  },
  foldCheckRaise: {
    label: "Fold to Check-Raise",
    ranges: [">70%", "60–70%", "40–60%", "30–40%", "<30%"],
    legacy: [70, 60, 40, 30]
  },
  af: {
    label: "AF 侵略係數",
    ranges: [">5", "3–5", "1.5–3", "1–1.5", "<1"],
    legacy: [5, 3, 1.5, 1]
  },
  wtsd: {
    label: "攤牌率（WTSD）",
    description: "進入翻牌圈後，最後打到攤牌的比例。",
    ranges: [">34%", "30–34%", "25–30%", "22–25%", "<22%"],
    legacy: [34, 30, 25, 22]
  },
  wsd: {
    label: "攤牌勝率（W$SD）",
    description: "所有進入攤牌的底池中，最後贏得底池的比例。",
    ranges: [">60%", "56–60%", "48–56%", "44–48%", "<44%"],
    legacy: [60, 56, 48, 44]
  }
};

// 詐唬傾向只提供五級主觀評估，不設定百分比區間
const BLUFF_LEVELS = ["極高", "高", "正常", "低", "極低"];

function legacyLevel(key, value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const n = Number(value);

  if (!Number.isFinite(n)) {
    return LEVELS.includes(String(value)) ? String(value) : "";
  }

  const thresholds = HUD_RANGES[key]?.legacy;

  if (!thresholds) return "";

  return n > thresholds[0] ? "極高"
    : n > thresholds[1] ? "高"
    : n >= thresholds[2] ? "正常"
    : n >= thresholds[3] ? "低"
    : "極低";
}

const $ = id => document.getElementById(id);

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const gradeClass = g =>
  g === "高" ? "high" : g === "低" ? "low" : "mid";

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.style.display = "block";
  setTimeout(() => t.style.display = "none", 2200);
}

function initHudControls() {
  Object.keys(HUD_RANGES).forEach(key => {
    const el = $(key);
    if (!el) return;

    el.innerHTML =
      '<option value="">未觀察</option>' +
      LEVELS.map(v => `<option value="${v}">${v}</option>`).join("");
  });

  const bluff = $("bluff");

  if (bluff) {
    bluff.innerHTML =
      '<option value="">未觀察</option>' +
      BLUFF_LEVELS.map(v => `<option value="${v}">${v}</option>`).join("");
  }

  const guide = Object.entries(HUD_RANGES).map(([key, item]) => `
    <div style="margin-top:12px">
      <b>${item.label}</b>
      ${item.description ? `<p class="muted">${item.description}</p>` : ""}
      <table class="range-table">
        <thead>
          <tr>
            <th>級距</th>
            <th>參考區間</th>
          </tr>
        </thead>
        <tbody>
          ${LEVELS.map((level, i) => `
            <tr>
              <td class="level ${i === 0 ? "extreme" : i === 1 ? "high" : i === 2 ? "normal" : i === 3 ? "low" : "extreme"}">
                ${level}
              </td>
              <td>${item.ranges[i]}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `).join("");

  const target = $("hudRangeGuide");

  if (target) {
    target.innerHTML = guide;
  }
}

function load() {
  try {
    const x = JSON.parse(localStorage.getItem(DB_KEY) || "{}");

    db = {
      players: Array.isArray(x.players) ? x.players : [],
      observations: Array.isArray(x.observations) ? x.observations : []
    };

    let migrated = false;

    db.players.forEach(p => {
      hudFields.forEach(k => {
        if (
          p[k] !== undefined &&
          p[k] !== "" &&
          !LEVELS.includes(String(p[k]))
        ) {
          p[k] = legacyLevel(k, p[k]);
          migrated = true;
        }
      });
    });

    if (migrated) {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    }

  } catch (e) {
    db = { players: [], observations: [] };
  }
}

function save() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  renderAll();
}

function show(tab) {
  document.querySelectorAll(".section").forEach(x =>
    x.classList.remove("active")
  );

  $(tab).classList.add("active");

  document.querySelectorAll(".tabs button").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === tab)
  );

  if (tab !== "profile" && tab !== "editor") {
    currentId = null;
  }

  renderAll();
}

function avatar(p) {
  return p.photo
    ? `<img src="${p.photo}" alt="">`
    : esc((p.nickname || "?").slice(0, 1));
}

function renderPlayers() {
  const q = $("search").value.toLowerCase();
  const g = $("gradeFilter").value;

  const arr = db.players.filter(p =>
    (!g || p.grade === g) &&
    [p.nickname, p.style, p.venues, p.traits]
      .join(" ")
      .toLowerCase()
      .includes(q)
  );

  $("countAll").textContent = db.players.length;

  $("countHigh").textContent =
    db.players.filter(p => p.grade === "高").length;

  $("countOther").textContent =
    db.players.filter(p => p.grade !== "高").length;

  $("players").innerHTML = arr.length
    ? arr.map(p => `
      <button class="player" data-open="${p.id}">
        <span class="avatar">${avatar(p)}</span>
        <span class="player-main">
          <strong>${esc(p.nickname)}</strong>
          <span class="muted">
            ${esc(styleName(p.style))} · ${esc(p.venues || "未設定牌室")}
          </span>
        </span>
        <span class="grade ${gradeClass(p.grade)}">
          ${esc(p.grade || "中")}
        </span>
      </button>
    `).join("")
    : `
      <div class="empty">
        尚無符合條件的玩家
        <br><br>
        點選「＋ 新增」建立第一位玩家。
      </div>
    `;

  document.querySelectorAll("[data-open]").forEach(b => {
    b.onclick = () => openProfile(b.dataset.open);
  });
}

// 不再顯示星號，只顯示級距文字
function metric(label, val) {
  return `
    <div class="metric">
      <small>${label}</small>
      <strong>
        ${val === "" || val == null ? "—" : esc(val)}
      </strong>
    </div>
  `;
}

function openProfile(id) {
  currentId = id;

  const p = db.players.find(x => x.id === id);

  if (!p) return;

  show("profile");

  $("profileContent").innerHTML = `
    <div class="profile-top">
      <div class="avatar">${avatar(p)}</div>

      <div style="flex:1">
        <h1>${esc(p.nickname)}</h1>
        <div class="muted">
          ${esc(styleName(p.style))} · ${esc(p.venues || "未設定牌室")}
        </div>
      </div>

      <span class="grade ${gradeClass(p.grade)}">
        ${esc(p.grade || "中")}
      </span>
    </div>

    <div class="sub">HUD · LIVE PLAYER READS</div>

    <div class="metrics" style="margin-top:9px">
      ${metric("VPIP", p.vpip)}
      ${metric("PFR", p.pfr)}
      ${metric("3-BET", p.threeBet)}
      ${metric("FOLD 3-BET", p.fold3)}
      ${metric("C-BET", p.cbet)}
      ${metric("FOLD C-BET", p.foldCbet)}
      ${metric("4-BET", p.fourBet)}
      ${metric("FOLD 4-BET", p.fold4)}
      ${metric("CHECK-RAISE", p.checkRaise)}
      ${metric("FOLD CHECK-RAISE", p.foldCheckRaise)}
      ${metric("AF", p.af)}
      ${metric("攤牌率 WTSD", p.wtsd)}
      ${metric("攤牌勝率 W$SD", p.wsd)}
      ${metric("詐唬傾向", p.bluff)}
      ${metric("觀察手數", p.hands)}
    </div>

    <div class="block">
      <h3>PLAYER READ</h3>
      <div class="note">
        ${esc(p.traits || "尚無特徵紀錄")}
      </div>
    </div>

    <div class="block">
      <h3>EXPLOIT STRATEGY</h3>
      ${["preflop", "flop", "turn", "river"].map(k => `
        <div class="note">
          <b>${k.toUpperCase()}</b><br>
          ${esc(p[k] || "尚未設定策略")}
        </div>
      `).join("")}
    </div>

    <div class="block">
      <h3>OBSERVATION HISTORY</h3>

      ${db.observations
        .filter(o => o.playerId === id)
        .sort((a, b) => b.date - a.date)
        .map(o => `
          <div class="obs">
            <small>${new Date(o.date).toLocaleString("zh-TW")}</small>
            <div>${esc(o.text)}</div>
          </div>
        `).join("") || '<div class="muted">尚無觀察紀錄</div>'
      }
    </div>

    <div class="form-actions">
      <button class="btn" id="profileObs">新增觀察</button>
      <button class="btn danger" id="deletePlayer">刪除玩家</button>
    </div>
  `;

  $("editBtn").onclick = () => editPlayer(id);

  $("profileObs").onclick = () => {
    show("observations");
    $("obsPlayer").value = id;
  };

  $("deletePlayer").onclick = () => {
    if (confirm("確定刪除此玩家及其觀察紀錄？")) {
      db.players = db.players.filter(x => x.id !== id);
      db.observations = db.observations.filter(x => x.playerId !== id);

      save();
      show("home");
    }
  };
}

const hudFields = Object.keys(HUD_RANGES);

const fields = [
  "nickname",
  "grade",
  "style",
  "venues",
  ...hudFields,
  "bluff",
  "hands",
  "traits",
  "preflop",
  "flop",
  "turn",
  "river"
];

function blankForm() {
  $("playerForm").reset();
  $("playerId").value = "";
  photoData = null;
  $("editorTitle").textContent = "新增玩家";
}

function editPlayer(id) {
  const p = db.players.find(x => x.id === id);

  if (!p) return;

  blankForm();

  $("editorTitle").textContent = "編輯玩家";
  $("playerId").value = id;

  fields.forEach(k => {
    const v = p[k] ?? "";

    if (hudFields.includes(k)) {
      $(k).value = LEVELS.includes(String(v))
        ? String(v)
        : legacyLevel(k, v);
    } else if (k === "style") {
      $(k).value = styleName(v);
    } else {
      $(k).value = v;
    }
  });

  photoData = p.photo || null;

  show("editor");
}

function newPlayer() {
  blankForm();
  show("editor");
}

$("playerForm").addEventListener("submit", e => {
  e.preventDefault();

  const id = $("playerId").value || crypto.randomUUID();

  const old = db.players.find(p => p.id === id) || {};
  const p = { ...old, id };

  fields.forEach(k => {
    p[k] = $(k).value.trim();
  });

  p.photo = photoData;

  const i = db.players.findIndex(x => x.id === id);

  if (i >= 0) {
    db.players[i] = p;
  } else {
    db.players.push(p);
  }

  save();

  toast("玩家資料已儲存");
  openProfile(id);
});

$("photo").addEventListener("change", e => {
  const f = e.target.files[0];

  if (!f) return;

  if (f.size > 2 * 1024 * 1024) {
    toast("頭貼請選擇 2MB 以下圖片");
    e.target.value = "";
    return;
  }

  const r = new FileReader();

  r.onload = () => {
    const im = new Image();

    im.onload = () => {
      const c = document.createElement("canvas");
      const max = 320;

      const scale = Math.min(
        1,
        max / Math.max(im.width, im.height)
      );

      c.width = Math.round(im.width * scale);
      c.height = Math.round(im.height * scale);

      c.getContext("2d").drawImage(
        im,
        0,
        0,
        c.width,
        c.height
      );

      photoData = c.toDataURL("image/jpeg", 0.78);
    };

    im.src = r.result;
  };

  r.readAsDataURL(f);
});

function renderObservations() {
  const s = $("obsPlayer");
  const old = s.value;

  s.innerHTML = db.players.map(p => `
    <option value="${p.id}">${esc(p.nickname)}</option>
  `).join("");

  if (db.players.some(p => p.id === old)) {
    s.value = old;
  }

  $("addObservation").disabled = !db.players.length;

  $("allObservations").innerHTML = db.observations
    .slice()
    .sort((a, b) => b.date - a.date)
    .map(o => {
      const p = db.players.find(x => x.id === o.playerId);

      return `
        <div class="panel" style="margin-bottom:8px">
          <div class="topline">
            <b>${esc(p?.nickname || "已刪除玩家")}</b>
            <small class="muted">
              ${new Date(o.date).toLocaleDateString("zh-TW")}
            </small>
          </div>

          <div style="margin-top:8px;line-height:1.45">
            ${esc(o.text)}
          </div>
        </div>
      `;
    }).join("") || '<div class="empty">尚無觀察紀錄</div>';
}

$("addObservation").onclick = () => {
  const playerId = $("obsPlayer").value;
  const text = $("obsText").value.trim();

  if (!playerId || !text) {
    toast("請選擇玩家並輸入觀察內容");
    return;
  }

  db.observations.push({
    id: crypto.randomUUID(),
    playerId,
    text,
    date: Date.now()
  });

  $("obsText").value = "";

  save();
  toast("觀察紀錄已新增");
};

$("exportBtn").onclick = () => {
  const blob = new Blob([
    JSON.stringify({
      ...db,
      exportedAt: new Date().toISOString(),
      format: "poker-intel-v1"
    }, null, 2)
  ], {
    type: "application/json"
  });

  const a = document.createElement("a");

  a.href = URL.createObjectURL(blob);

  a.download =
    `poker-intel-backup-${new Date().toISOString().slice(0, 10)}.json`;

  a.click();

  URL.revokeObjectURL(a.href);

  toast("備份已匯出");
};

$("importBtn").onclick = () => {
  const f = $("importFile").files[0];

  if (!f) {
    toast("請先選擇 JSON 檔");
    return;
  }

  if (!confirm("匯入會取代目前全部資料，確定繼續？")) {
    return;
  }

  const r = new FileReader();

  r.onload = () => {
    try {
      const x = JSON.parse(r.result);

      if (
        !Array.isArray(x.players) ||
        !Array.isArray(x.observations)
      ) {
        throw Error();
      }

      db = {
        players: x.players,
        observations: x.observations
      };

      save();
      toast("資料還原完成");

    } catch (e) {
      toast("檔案格式不正確");
    }
  };

  r.readAsText(f);
};

$("clearBtn").onclick = () => {
  if (
    confirm("確定永久清除這台裝置上的全部 Poker Intel 資料？請先確認已備份。")
  ) {
    db = { players: [], observations: [] };
    save();
    toast("資料已清除");
  }
};

$("search").oninput = renderPlayers;
$("gradeFilter").onchange = renderPlayers;

$("addBtn").onclick = newPlayer;
$("backBtn").onclick = () => show("home");

$("cancelEdit").onclick = () =>
  show(currentId ? "profile" : "home");

$("cancelEdit2").onclick = () =>
  show(currentId ? "profile" : "home");

document.querySelectorAll(".tabs button").forEach(b => {
  b.onclick = () => show(b.dataset.tab);
});

$("dialogClose").onclick = () =>
  $("confirmDialog").close();

// HUD 各欄位的獨立 * 說明按鈕
document.querySelectorAll(".range-trigger").forEach(btn => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.range;
    const item = HUD_RANGES[key];

    if (!item) return;

    const rows = LEVELS.map((level, i) => `
      <tr>
        <td class="level ${i === 0 ? "extreme" : i === 1 ? "high" : i === 2 ? "normal" : i === 3 ? "low" : "extreme"}">
          ${level}
        </td>
        <td>${item.ranges[i]}</td>
      </tr>
    `).join("");

    $("dialogBody").innerHTML = `
      <div class="sub">HUD RANGE GUIDE · 8-HANDED</div>

      <h2 style="margin-top:8px">
        ${item.label} 五級參考區間
      </h2>

      ${item.description ? `
        <p style="font-size:13px;margin:8px 0">
          ${item.description}
        </p>
      ` : ""}

      <table class="range-table">
        <thead>
          <tr>
            <th>級距</th>
            <th>參考範圍</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <p style="font-size:12px;margin-top:12px">
        此為 8 人桌一般現金桌的快速觀察參考值，並非精確 Solver 解；
        實際頻率會隨位置、有效籌碼、下注尺度及牌面改變。
      </p>
    `;

    $("confirmDialog").showModal();
  });
});

function renderAll() {
  renderPlayers();
  renderObservations();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

initHudControls();
load();
renderAll();
