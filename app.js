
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

// 8人桌線下現金桌參考區間。
// 這些是觀察用的寬區間，不是Solver精確解。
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
    ranges: [">34%", "30–34%", "25–30%", "22–25%", "<22%"],
    legacy: [34, 30, 25, 22]
  },
  wsd: {
    label: "攤牌勝率（W$SD）",
    ranges: [">60%", "56–60%", "48–56%", "44–48%", "<44%"],
    legacy: [60, 56, 48, 44]
  }
};

const BLUFF_LEVELS = ["極高", "高", "正常", "低", "極低"];

// 每個HUD指標：依照 極高、高、正常、低、極低 排列。
// 特徵是推測方向，剝削建議是實戰調整方向。
const HUD_READS = {
  vpip: [
    ["入池範圍非常寬，可能大量玩邊緣牌、弱A、弱K及連張牌。", "收緊價值下注範圍，增加強牌價值下注；減少無牌力的純詐唬。"],
    ["入池偏寬，願意用不少非頂級起手牌看翻牌。", "以較強牌力進入底池，增加價值下注，避免過度尊重其寬範圍。"],
    ["入池範圍大致一般。", "維持標準策略，依位置與PFR判斷其入池品質。"],
    ["入池範圍偏緊，選牌較有紀律。", "可適度增加有利位置的偷盲，但面對其持續投入要注意牌力。"],
    ["入池範圍非常緊，通常只選擇較好的起手牌。", "增加偷盲與位置施壓；不要期待用弱牌從他身上取得太多價值。"]
  ],

  pfr: [
    ["主動加注非常多，可能以寬範圍開池或再加注。", "增加對其寬開池範圍的防守與價值3-Bet；注意位置及其後續侵略性。"],
    ["主動加注偏積極，較少只是被動跟注。", "可用較多有價值的牌進行3-Bet，並觀察其面對反擊的反應。"],
    ["主動加注頻率一般。", "依位置、VPIP與3-Bet傾向判斷其實際範圍。"],
    ["入池後偏向跟注，主動開池較少。", "對其被動入池範圍可適度隔離加注，取得主動權。"],
    ["非常少主動加注，可能偏向limp或被動跟注。", "有強牌時積極隔離加注；但面對突然的大額主動加注要提高警覺。"]
  ],

  threeBet: [
    ["3-Bet範圍很寬，可能包含大量輕率再加注與Bluff。", "增加有價值的4-Bet；可以適度加入阻擋牌型的4-Bet Bluff，但避免無計畫地對抗。"],
    ["再加注偏積極，可能使用不少中強牌與部分邊緣牌。", "適度擴大價值4-Bet範圍；減少用無法承受壓力的弱牌開池。"],
    ["3-Bet頻率大致一般。", "維持標準開池與防守策略，依位置和有效籌碼調整。"],
    ["3-Bet範圍偏緊，較少主動再加注。", "可以適度增加偷盲與開池；面對其3-Bet時，避免用邊緣牌過度跟注。"],
    ["3-Bet非常少，範圍可能集中在AA、KK、QQ、AK等強牌。", "更積極偷盲；被其3-Bet時大幅提高警覺，不要輕易用弱牌4-Bet Bluff。"]
  ],

  fold3: [
    ["面對3-Bet時經常棄牌，開池後不太願意承受再加注。", "增加有利位置的3-Bet Bluff，利用其高棄牌傾向獲利。"],
    ["面對3-Bet偏容易放棄。", "適度擴大3-Bet範圍，尤其選擇有阻擋牌與可玩性的牌。"],
    ["面對3-Bet的防守程度一般。", "維持標準3-Bet策略，不必刻意過度攻擊。"],
    ["願意用較多牌跟注或反擊3-Bet。", "減少純Bluff 3-Bet，增加價值型3-Bet。"],
    ["很少因為3-Bet而棄牌，可能過度防守或持有較寬的繼續範圍。", "用強牌擴大價值3-Bet，減少無牌力的詐唬；提前規劃翻牌後策略。"]
  ],

  cbet: [
    ["幾乎習慣持續下注，可能不論牌面都持續施壓。", "增加有計畫的Check-Raise與浮動跟注；在有利牌面不要輕易放棄。"],
    ["持續下注偏積極，喜歡主動取得底池。", "適度增加防守，尤其在對手範圍不利的牌面。"],
    ["C-Bet頻率一般。", "依牌面優勢、位置及下注尺度正常應對。"],
    ["不太常持續下注，可能偏向有牌才下注。", "對手Check時可以適度增加偷池；但不要把每次Check都視為弱牌。"],
    ["持續下注非常少，可能只在有一定牌力或適合的牌面下注。", "面對其下注提高警覺；對手Check時可考慮主動取得底池。"]
  ],

  foldCbet: [
    ["面對C-Bet非常容易棄牌。", "增加適合牌面與位置下的C-Bet Bluff，利用其高棄牌率。"],
    ["面對持續下注偏容易放棄。", "可以增加小尺度C-Bet與有後門牌力的半詐唬。"],
    ["面對C-Bet的防守程度一般。", "維持標準下注策略，避免無差別持續下注。"],
    ["願意用較多牌跟注C-Bet。", "減少空氣牌C-Bet，增加有價值的下注與延遲下注。"],
    ["很難被C-Bet趕走，可能偏向黏性跟注。", "大幅減少純Bluff，使用有牌力的範圍做價值下注。"]
  ],

  fourBet: [
    ["4-Bet非常積極，可能包含較多輕率反擊或Bluff。", "不要自動把4-Bet視為超強牌；可用合適的強牌擴大5-Bet價值範圍，並觀察其攤牌。"],
    ["4-Bet偏積極，可能不只使用頂級牌。", "適度放寬繼續範圍，但仍須考慮位置、尺寸與有效籌碼。"],
    ["4-Bet頻率一般。", "以標準策略應對，不要只憑頻率推斷其牌力。"],
    ["4-Bet偏少，通常較少主動反擊。", "可以適度尊重其4-Bet，避免用邊緣牌硬碰。"],
    ["幾乎不4-Bet，範圍可能高度集中在AA、KK等頂級牌。", "面對其4-Bet大幅提高警覺；除非有明確讀牌，不要輕易用弱牌繼續。"]
  ],

  fold4: [
    ["面對4-Bet經常棄牌，可能3-Bet後不願意繼續承受壓力。", "增加有選擇性的4-Bet Bluff，特別是有阻擋牌的組合。"],
    ["面對4-Bet偏容易放棄。", "可以適度增加4-Bet施壓，但避免沒有阻擋牌與後續計畫的亂打。"],
    ["面對4-Bet的防守程度一般。", "維持標準4-Bet價值與Bluff比例。"],
    ["面對4-Bet較願意繼續，可能會跟注或5-Bet。", "減少純4-Bet Bluff，偏向使用能承受反擊的價值牌。"],
    ["幾乎不因4-Bet而棄牌，可能有很寬的繼續範圍。", "以強牌取得價值，避免用弱牌進行4-Bet Bluff。"]
  ],

  checkRaise: [
    ["Check-Raise非常積極，可能大量使用價值牌與半詐唬。", "不要自動把Check-Raise當成強牌；保留強聽牌與強成牌繼續，並觀察其牌面選擇。"],
    ["喜歡透過Check-Raise施壓，可能有一定比例的半詐唬。", "適度放寬有足夠權益的繼續範圍，避免被過度攻擊。"],
    ["Check-Raise頻率一般。", "依牌面結構、位置及下注尺度正常應對。"],
    ["Check-Raise偏少，反擊通常較有選擇性。", "面對其Check-Raise時提高警覺，減少邊緣牌硬跟。"],
    ["幾乎不Check-Raise，可能只在強牌或極佳聽牌時反擊。", "對其Check-Raise給予較高尊重；不要用弱牌輕易跟注。"]
  ],

  foldCheckRaise: [
    ["面對Check-Raise經常棄牌，持續下注後不太願意承受反擊。", "在適合的牌面增加Check-Raise Bluff，尤其選擇有後門權益的組合。"],
    ["面對Check-Raise偏容易放棄。", "可增加有計畫的半詐唬Check-Raise，利用其棄牌傾向。"],
    ["面對Check-Raise的防守程度一般。", "維持標準的價值與半詐唬比例。"],
    ["面對Check-Raise較願意繼續。", "減少純Bluff Check-Raise，增加價值型反擊。"],
    ["很難被Check-Raise趕走，可能偏向黏性跟注。", "減少空氣牌反擊，用強成牌及高權益聽牌取得價值。"]
  ],

  af: [
    ["侵略性非常高，下注與加注明顯多於被動跟注。", "增加有計畫的Check-Call與陷阱打法；但要分辨他是高頻Bluff還是只在有利牌面施壓。"],
    ["偏向主動下注與加注，較少被動跟注。", "不要過度尊重每次下注，適度保留能承受多街壓力的防守牌。"],
    ["下注與跟注的比例大致一般。", "依具體牌面與下注尺度判斷，不單靠AF決定跟棄。"],
    ["侵略性偏低，較常被動跟注。", "可以主動取得底池；對突然的大額下注保持警覺。"],
    ["非常被動，較少主動下注或加注。", "增加主動下注與偷池；若平常極被動的玩家突然大幅加注，通常要提高警覺。"]
  ],

  wtsd: [
    ["看到翻牌後非常容易走到攤牌，可能過度跟注。", "減少純Bluff，增加薄價值下注；用有價值的牌持續收取籌碼。"],
    ["偏向跟注到攤牌，不容易放棄中等牌力。", "增加價值下注，降低多街純詐唬比例。"],
    ["走到攤牌的傾向一般。", "依牌面、對手範圍與下注尺度決定是否持續施壓。"],
    ["較少把牌打到攤牌，可能在中途較容易放棄。", "在適合的牌面與位置增加多街施壓，尋找可持續下注的機會。"],
    ["很少進入攤牌，可能在前面街道就放棄較多牌。", "可以增加有計畫的詐唬與偷池，但要確認不是因為只用強牌進入底池。"]
  ],

  wsd: [
    ["攤牌時經常獲勝，可能只用強牌進入攤牌，範圍偏強。", "尊重其河牌大額下注，減少邊緣跟注；但不能直接認定他完全不會詐唬。"],
    ["攤牌勝率偏高，可能較會挑選進入攤牌的牌。", "對其大額河牌下注採取較謹慎的防守，避免用邊緣牌支付。"],
    ["攤牌勝率一般。", "維持正常價值下注與防守，不單靠此數據判斷河牌詐唬。"],
    ["攤牌時輸掉的底池偏多，可能過度跟注或高估自己的牌力。", "增加薄價值下注，讓較弱的跟注範圍支付更多。"],
    ["攤牌勝率非常低，可能有明顯的過度跟注或錯估牌力傾向。", "擴大薄價值下注範圍；不要因此認定他一定會用弱牌跟到底。"]
  ]
};

function legacyLevel(key, value) {
  if (value === null || value === undefined || value === "") return "";

  const n = Number(value);

  if (!Number.isFinite(n)) {
    return LEVELS.includes(String(value)) ? String(value) : "";
  }

  const t = HUD_RANGES[key]?.legacy;
  if (!t) return "";

  return n > t[0] ? "極高" :
    n > t[1] ? "高" :
    n >= t[2] ? "正常" :
    n >= t[3] ? "低" : "極低";
}

const $ = id => document.getElementById(id);

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const gradeClass = g => g === "高" ? "high" : g === "低" ? "low" : "mid";

function toast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.style.display = "block";
  setTimeout(() => t.style.display = "none", 2200);
}

const hudFields = Object.keys(HUD_RANGES);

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

  const guide = Object.entries(HUD_RANGES).map(([key, v]) => `
    <div style="margin-top:12px">
      <b>${v.label}</b>
      <table class="range-table">
        <thead>
          <tr><th>級距</th><th>參考區間</th></tr>
        </thead>
        <tbody>
          ${LEVELS.map((level, i) => `
            <tr>
              <td class="level ${i === 0 ? "extreme" : i === 1 ? "high" : i === 2 ? "normal" : i === 3 ? "low" : "extreme"}">${level}</td>
              <td>${v.ranges[i]}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `).join("");

  const target = $("hudRangeGuide");
  if (target) target.innerHTML = guide;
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
  document.querySelectorAll(".section").forEach(x => {
    x.classList.remove("active");
  });

  $(tab).classList.add("active");

  document.querySelectorAll(".tabs button").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });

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
    [p.nickname, p.style, p.venues, p.traits].join(" ").toLowerCase().includes(q)
  );

  $("countAll").textContent = db.players.length;
  $("countHigh").textContent = db.players.filter(p => p.grade === "高").length;
  $("countOther").textContent = db.players.filter(p => p.grade !== "高").length;

  $("players").innerHTML = arr.length
    ? arr.map(p => `
      <button class="player" data-open="${p.id}">
        <span class="avatar">${avatar(p)}</span>
        <span class="player-main">
          <strong>${esc(p.nickname)}</strong>
          <span class="muted">${esc(styleName(p.style))} · ${esc(p.venues || "未設定牌室")}</span>
        </span>
        <span class="grade ${gradeClass(p.grade)}">${esc(p.grade || "中")}</span>
      </button>
    `).join("")
    : `<div class="empty">尚無符合條件的玩家<br><br>點選「＋ 新增」建立第一位玩家。</div>`;

  document.querySelectorAll("[data-open]").forEach(b => {
    b.onclick = () => openProfile(b.dataset.open);
  });
}

function metric(key, label, val) {
  let display = "—";

  if (val !== "" && val != null) {
    const level = String(val);
    const rangeData = HUD_RANGES[key];

    if (rangeData && LEVELS.includes(level)) {
      const index = LEVELS.indexOf(level);
      const range = rangeData.ranges[index];

      display = `${level}（${range}）`;
    } else {
      display = level;
    }
  }

  return `
    <div class="metric">
      <small>${label}</small>
      <strong>${esc(display)}</strong>
    </div>
  `;
}

// 新增：依照玩家實際HUD評級，產生專屬剝削指南。
function renderExploitGuide(p) {
  const sections = hudFields
    .filter(key => LEVELS.includes(String(p[key] || "")))
    .map(key => {
      const item = HUD_RANGES[key];
      const reads = HUD_READS[key];
      const index = LEVELS.indexOf(String(p[key]));

      if (!item || !reads || index < 0) return "";

      const level = LEVELS[index];
      const read = reads[index];
      const range = item.ranges[index];

      const colorClass =
        index === 0 ? "extreme" :
        index === 1 ? "high" :
        index === 2 ? "normal" :
        index === 3 ? "low" : "extreme";

      return `
        <div style="
          border:1px solid var(--line);
          border-radius:12px;
          padding:13px;
          margin-top:10px;
        ">
          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:10px;
            margin-bottom:12px;
          ">
            <b style="font-size:15px">${esc(item.label)}</b>
            <span class="level ${colorClass}">
              ${esc(level)}
            </span>
          </div>

          <div style="
            font-size:12px;
            color:var(--muted);
            margin-bottom:5px;
          ">
            參考範圍
          </div>

          <div style="font-weight:700;margin-bottom:12px">
            ${esc(range)}
          </div>

          <div style="
            font-size:12px;
            color:var(--muted);
            margin-bottom:5px;
          ">
            對手特徵
          </div>

          <div style="
            font-size:14px;
            line-height:1.65;
            margin-bottom:12px;
          ">
            ${esc(read[0])}
          </div>

          <div style="
            font-size:12px;
            color:var(--muted);
            margin-bottom:5px;
          ">
            剝削建議
          </div>

          <div style="
            font-size:14px;
            line-height:1.65;
          ">
            ${esc(read[1])}
          </div>
        </div>
      `;
    })
    .join("");

  if (!sections) {
    return `
      <div class="block">
        <h3>EXPLOIT GUIDE · 對手剝削指南</h3>
        <div class="muted">
          尚未設定 HUD 評級，請先編輯玩家資料。
        </div>
      </div>
    `;
  }

  return `
    <div class="block">
      <h3>EXPLOIT GUIDE · 對手剝削指南</h3>

      <div style="
        font-size:12px;
        color:var(--muted);
        line-height:1.6;
        margin-bottom:10px;
      ">
        根據目前玩家的 HUD 評級，自動整理對手特徵與建議打法。
      </div>

      ${sections}

      <p style="
        font-size:12px;
        color:var(--muted);
        line-height:1.6;
        margin-top:14px;
      ">
        注意：以上是根據頻率推測的常見傾向，不代表對手一定如此打法。
        實際判斷仍需考慮位置、有效籌碼、牌面、下注尺度及觀察手數。
        低頻事件尤其容易受到樣本數不足影響。
      </p>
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
        <div class="muted">${esc(styleName(p.style))} · ${esc(p.venues || "未設定牌室")}</div>
      </div>
      <span class="grade ${gradeClass(p.grade)}">${esc(p.grade || "中")}</span>
    </div>

    <div class="sub">HUD · LIVE PLAYER READS</div>

    <div class="metrics" style="margin-top:9px">
  ${metric("vpip", "VPIP", p.vpip)}
  ${metric("pfr", "PFR", p.pfr)}
  ${metric("threeBet", "3-BET", p.threeBet)}
  ${metric("fold3", "FOLD 3-BET", p.fold3)}
  ${metric("cbet", "C-BET", p.cbet)}
  ${metric("foldCbet", "FOLD C-BET", p.foldCbet)}
  ${metric("fourBet", "4-BET", p.fourBet)}
  ${metric("fold4", "FOLD 4-BET", p.fold4)}
  ${metric("checkRaise", "CHECK-RAISE", p.checkRaise)}
  ${metric("foldCheckRaise", "FOLD CHECK-RAISE", p.foldCheckRaise)}
  ${metric("af", "AF 侵略係數", p.af)}
  ${metric("wtsd", "攤牌率 WTSD", p.wtsd)}
  ${metric("wsd", "攤牌勝率 W$SD", p.wsd)}
  ${metric(null, "詐唬傾向", p.bluff)}
  ${metric(null, "觀察手數", p.hands)}
	</div>

    ${renderExploitGuide(p)}

    <div class="block">
      <h3>PLAYER READ</h3>
      <div class="note">${esc(p.traits || "尚無特徵紀錄")}</div>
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
      ${
        db.observations
          .filter(o => o.playerId === id)
          .sort((a, b) => b.date - a.date)
          .map(o => `
            <div class="obs">
              <small>${new Date(o.date).toLocaleString("zh-TW")}</small>
              <div>${esc(o.text)}</div>
            </div>
          `).join("") ||
        '<div class="muted">尚無觀察紀錄</div>'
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

    $(k).value = hudFields.includes(k)
      ? (LEVELS.includes(String(v)) ? String(v) : legacyLevel(k, v))
      : (k === "style" ? styleName(v) : v);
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
      const scale = Math.min(1, max / Math.max(im.width, im.height));

      c.width = Math.round(im.width * scale);
      c.height = Math.round(im.height * scale);

      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      photoData = c.toDataURL("image/jpeg", 0.78);
    };

    im.src = r.result;
  };

  r.readAsDataURL(f);
});

function renderObservations() {
  const s = $("obsPlayer");
  const old = s.value;

  s.innerHTML = db.players.map(p =>
    `<option value="${p.id}">${esc(p.nickname)}</option>`
  ).join("");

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
            <small class="muted">${new Date(o.date).toLocaleDateString("zh-TW")}</small>
          </div>
          <div style="margin-top:8px;line-height:1.45">${esc(o.text)}</div>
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
  ], { type: "application/json" });

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `poker-intel-backup-${new Date().toISOString().slice(0, 10)}.json`;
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

  if (!confirm("匯入會取代目前全部資料，確定繼續？")) return;

  const r = new FileReader();

  r.onload = () => {
    try {
      const x = JSON.parse(r.result);

      if (!Array.isArray(x.players) || !Array.isArray(x.observations)) {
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
  if (confirm("確定永久清除這台裝置上的全部 Poker Intel 資料？請先確認已備份。")) {
    db = { players: [], observations: [] };
    save();
    toast("資料已清除");
  }
};

$("search").oninput = renderPlayers;
$("gradeFilter").onchange = renderPlayers;
$("addBtn").onclick = newPlayer;
$("backBtn").onclick = () => show("home");
$("cancelEdit").onclick = () => show(currentId ? "profile" : "home");
$("cancelEdit2").onclick = () => show(currentId ? "profile" : "home");

document.querySelectorAll(".tabs button").forEach(b => {
  b.onclick = () => show(b.dataset.tab);
});

$("dialogClose").onclick = () => $("confirmDialog").close();

// HUD星號說明視窗：百分比區間＋對手特徵＋剝削建議。
document.querySelectorAll(".range-trigger").forEach(btn => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.range;
    const item = HUD_RANGES[key];
    const reads = HUD_READS[key];

    if (!item || !reads) return;

    const rows = LEVELS.map((level, i) => `
      <tr>
        <td class="level ${i === 0 ? "extreme" : i === 1 ? "high" : i === 2 ? "normal" : i === 3 ? "low" : "extreme"}">
          ${level}
        </td>
        <td>${item.ranges[i]}</td>
      </tr>
    `).join("");

    const details = LEVELS.map((level, i) => `
      <div style="
        border:1px solid var(--line);
        border-radius:10px;
        padding:12px;
        margin-top:10px;
      ">
        <div style="font-weight:800;margin-bottom:9px">
          <span class="level ${i === 0 ? "extreme" : i === 1 ? "high" : i === 2 ? "normal" : i === 3 ? "low" : "extreme"}">
            ${level}
          </span>
          <span style="font-size:12px;color:var(--muted);margin-left:8px">
            ${item.ranges[i]}
          </span>
        </div>

        <div style="font-size:12px;color:var(--muted);margin-bottom:5px">
          對手特徵
        </div>
        <div style="font-size:14px;line-height:1.55;margin-bottom:10px">
          ${reads[i][0]}
        </div>

        <div style="font-size:12px;color:var(--muted);margin-bottom:5px">
          剝削建議
        </div>
        <div style="font-size:14px;line-height:1.55">
          ${reads[i][1]}
        </div>
      </div>
    `).join("");

    $("dialogBody").innerHTML = `
      <div class="sub">HUD READ & EXPLOIT GUIDE · 8-HANDED</div>

      <h2 style="margin-top:8px">${item.label}</h2>

      <div style="margin-top:12px">
        <b>五級參考區間</b>
        <table class="range-table">
          <thead>
            <tr><th>級距</th><th>參考範圍</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div style="margin-top:18px">
        <b>實戰解讀與剝削策略</b>
        ${details}
      </div>

      <p style="
        font-size:12px;
        color:var(--muted);
        line-height:1.6;
        margin-top:14px;
      ">
        注意：以上是根據頻率推測的常見傾向，不代表對手一定如此打法。
        實際判斷仍需考慮位置、有效籌碼、牌面、下注尺度及觀察手數。
        特別是4-Bet、Check-Raise等低頻事件，少量觀察很容易產生誤判。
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
