// 検索画面。nomi自身のNIP-50リレーに、同じアドレスのWebSocketで問い合わせる。
// 投稿は他人が書いたデータなので、必ずtextContentで文字として扱う。
const $ = (id) => document.getElementById(id);
// サーバーが <html lang> に入れた言語で、文を選ぶ。
const EN = document.documentElement.lang === "en";
const tr = (ja, en) => (EN ? en : ja);
const FIRST = 30; // 最初に取る件数。投稿の読み出しが応答時間の大半を占めるため、少なく始める
const LIMIT = 100; // リレー側の上限
const TIMEOUT = 15000; // サーバー側の上限は、順番待ち3秒と検索10秒
const TOKEN = /(https?:\/\/[!-~]+|nostr:[a-z0-9]+)/gi;

/* ---- リレーとの通信 ---- */

let socket = null;
let seq = 0;

function connect() {
  if (socket && socket.ws.readyState <= WebSocket.OPEN) return socket.ready;
  const url = new URL("./", location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(url);
  const s = { ws, waiting: new Map() };
  s.ready = new Promise((ok, ng) => {
    ws.onopen = () => ok(s);
    ws.onclose = () => {
      ng(new Error("offline"));
      for (const w of s.waiting.values()) w.fail(new Error("offline"));
    };
  });
  ws.onmessage = (m) => {
    const [type, id, body] = JSON.parse(m.data);
    const w = s.waiting.get(id);
    if (!w) return;
    if (type === "EVENT") w.events.push(body);
    else if (type === "EOSE") w.done(w.events);
    else if (type === "CLOSED") w.fail(new Error(body));
  };
  socket = s;
  return s.ready;
}

let giveUp = () => {}; // 動いている検索をやめる

async function request(filter) {
  let dropped = false;
  giveUp = () => { dropped = true; };
  const s = await connect();
  if (dropped) throw new Error("dropped");
  const id = "g" + ++seq;
  let timer;
  // サーバーが答え終える前にやめるときは、検索も止めてもらう。
  const close = () => { if (s.waiting.has(id) && s.ws.readyState === WebSocket.OPEN) s.ws.send(JSON.stringify(["CLOSE", id])); };
  try {
    return await new Promise((done, fail) => {
      s.waiting.set(id, { events: [], done, fail });
      giveUp = () => { close(); fail(new Error("dropped")); };
      timer = setTimeout(() => { close(); fail(new Error("timeout")); }, TIMEOUT);
      s.ws.send(JSON.stringify(["REQ", id, filter]));
    });
  } finally {
    clearTimeout(timer);
    s.waiting.delete(id);
  }
}

/* ---- NIP-19(npub、nevent) ---- */

const ABC = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const bytes = (hex) => hex.match(/../g).map((x) => parseInt(x, 16));

function bech32(hrp, data) {
  const words = [];
  let acc = 0, bits = 0;
  for (const b of data) {
    acc = ((acc << 8) | b) & 0xfff;
    for (bits += 8; bits >= 5; ) words.push((acc >> (bits -= 5)) & 31);
  }
  if (bits) words.push((acc << (5 - bits)) & 31);
  const codes = [...hrp].map((c) => c.charCodeAt(0));
  let chk = 1;
  for (const v of [...codes.map((c) => c >> 5), 0, ...codes.map((c) => c & 31), ...words, 0, 0, 0, 0, 0, 0]) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if ((top >> i) & 1) chk ^= g; });
  }
  chk ^= 1;
  for (let i = 5; i >= 0; i--) words.push((chk >>> (5 * i)) & 31);
  return hrp + "1" + words.map((w) => ABC[w]).join("");
}

const npub = (pubkey) => bech32("npub", bytes(pubkey));
const nevent = (e) => bech32("nevent", [0, 32, ...bytes(e.id), 2, 32, ...bytes(e.pubkey), 3, 4, 0, 0, 0, e.kind]);
const short = (s) => s.slice(0, 10) + "…" + s.slice(-4);

/* ---- 一致した語の強調 ---- */

// アクセント記号も外す(fold.goと同じ規則)。日本語の濁点は外さない。
const MARKS = /([\p{Script=Latin}\p{Script=Greek}])[\u0300-\u036f]+/gu;
const PLAIN = { ø: "o", đ: "d", ł: "l", ı: "i", ß: "ss", æ: "ae", œ: "oe", ё: "е" };
const fold = (s) => s.normalize("NFKC").toLowerCase().normalize("NFD").replace(MARKS, "$1").normalize("NFC").replace(/[øđłıßæœё]/g, (c) => PLAIN[c]);
const alnum = (c) => /[a-z0-9]/.test(c || "");

function termsOf(q) {
  const kept = q.split(/\s+/).filter((w) => !/^[a-z_]+:\S+$/.test(w)).join(" ");
  return [...new Set(fold(kept.replace(TOKEN, " ")).split(/\s+/).map((w) => w.replace(/^"+|"+$/g, "")).filter(Boolean))];
}

// サーバーと同じ規則(foldした文字で比べ、英数字の語は単語の先頭だけ)で一致箇所を探し、
// 元の文字列での範囲を返す。半角カナの濁点などを1文字として扱うため、書記素ごとに対応を取る。
function ranges(text, terms) {
  const parts = window.Intl?.Segmenter ? Array.from(new Intl.Segmenter("ja").segment(text), (s) => s.segment) : [...text];
  let folded = "", pos = 0;
  const from = [], to = [];
  for (const p of parts) {
    const f = fold(p);
    for (let i = 0; i < f.length; i++) { from.push(pos); to.push(pos + p.length); }
    folded += f;
    pos += p.length;
  }
  const found = [];
  for (const t of terms) {
    for (let i = folded.indexOf(t); i >= 0; i = folded.indexOf(t, i + 1)) {
      if (alnum(t[0]) && alnum(folded[i - 1])) continue;
      found.push([from[i], to[i + t.length - 1]]);
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const r of found) {
    const last = out.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push(r);
  }
  return out;
}

/* ---- 表示 ---- */

function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}

// 投稿の画像を小さくして中継するサーバー。空なら画像を出さない。
const IMAGES = document.querySelector("meta[name=images]").content;
const MAX_PICS = 4; // 残りはリンクのまま

const outside = (href, text) => el("a", { href, target: "_blank", rel: "noopener noreferrer nofollow", textContent: text });

// 投稿から、画像として出すURLを選ぶ。拡張子がなくても、投稿者が種類を書いていれば(NIP-92)使う。
// GIFは中継サーバーが小さくできないため、リンクのままにする。
function pictures(e) {
  if (!IMAGES || !$("pics").checked) return [];
  const info = new Map();
  for (const t of e.tags) {
    if (t[0] !== "imeta") continue;
    const about = Object.fromEntries(t.slice(1).map((s) => [s.split(" ", 1)[0], s.slice(s.indexOf(" ") + 1)]));
    info.set(about.url, about);
  }
  const isPicture = (url) => URL.canParse(url) && (/\.(jpe?g|png|webp|avif)$/i.test(new URL(url).pathname) || /^image\/(jpeg|png|webp|avif)$/.test(info.get(url)?.m));
  const urls = new Set((e.content.match(TOKEN) || []).filter((s) => /^https:/i.test(s) && isPicture(s)));
  return [...urls].slice(0, MAX_PICS).map((url) => ({ url, alt: info.get(url)?.alt || tr("投稿の画像", "Image in the note") }));
}

function gallery(pics) {
  return el("div", { className: "pics" }, ...pics.map(({ url, alt }) => {
    const link = outside(url, "");
    const img = el("img", { alt, loading: "lazy", decoding: "async", src: IMAGES + "width=600,quality=60,format=webp/" + url.replace(/#.*/, "") });
    img.onerror = () => link.replaceChildren(shorten(url)); // 出せなければリンクに戻す
    link.append(img);
    return link;
  }));
}

const shorten = (url) => (url.length > 60 ? url.slice(0, 57) + "…" : url);

function body(content, terms) {
  const out = [];
  content.split(TOKEN).forEach((part, i) => {
    if (i % 2) {
      const ref = /^nostr:/i.test(part);
      out.push(outside(ref ? "https://njump.me/" + part.slice(6) : part, ref ? short(part.slice(6)) : shorten(part)));
      return;
    }
    let at = 0;
    for (const [a, b] of ranges(part, terms)) {
      out.push(part.slice(at, a), el("mark", { textContent: part.slice(a, b) }));
      at = b;
    }
    out.push(part.slice(at));
  });
  return out;
}

const when = new Intl.DateTimeFormat(tr("ja-JP", "en"), { dateStyle: "medium", timeStyle: "short" });
const day = new Intl.DateTimeFormat(tr("ja-JP", "en"), { dateStyle: "medium" });

function card(e, terms) {
  const name = npub(e.pubkey);
  const time = new Date(e.created_at * 1000);
  const pics = pictures(e);
  const shown = new Set(pics.map((p) => p.url));
  const content = e.content.split(TOKEN).filter((part) => !shown.has(part)).join("");
  const text = el("div", { className: "text" }, ...body(content.trim().replace(/\n\s*\n\s*\n/g, "\n\n"), terms));
  const more = el("button", { className: "link", type: "button", textContent: tr("全文を表示", "Show all"), hidden: true });
  const item = el("li", {},
    el("div", { className: "meta" },
      el("time", { dateTime: time.toISOString(), textContent: when.format(time) }),
      el("button", { className: "link", type: "button", textContent: short(name), title: name + tr("\nこの人の投稿だけにする", "\nShow only this author"), onclick: () => go({ ...read(), by: e.pubkey, n: "" }) }),
      Object.assign(outside("https://njump.me/" + nevent(e), tr("開く", "Open")), { title: tr("njump.meで開く", "Open on njump.me") })),
    text, more);
  more.onclick = () => { text.classList.remove("cut"); text.scrollTop = 0; more.hidden = true; };

  // 投稿者が注意書き(NIP-36)を付けた投稿は、読むと決めるまで隠す。画像も取りに行かない。
  const warn = e.tags.find((t) => t[0] === "content-warning");
  const showPics = () => { if (pics.length) item.append(gallery(pics)); };
  if (warn) {
    text.hidden = true;
    const show = el("button", { className: "link", type: "button", textContent: tr("注意書きのある投稿", "Show note with a content warning") + (warn[1] ? " (" + warn[1].slice(0, 80) + ")" : "") + tr("を表示", "") });
    show.onclick = () => { text.hidden = false; show.remove(); clip(item); showPics(); };
    text.before(show);
  } else if (pics.length && e.tags.some((t) => t[0] === "t" && /^nsfw$/i.test(t[1]))) {
    const show = el("button", { className: "link", type: "button", textContent: tr("画像を表示(#nsfw が付いています)", "Show images (tagged #nsfw)") });
    show.onclick = () => { show.remove(); showPics(); };
    item.append(show);
  } else showPics();
  return item;
}

// 長い投稿は畳み、最初に一致した箇所が見える位置まで送る。
function clip(item) {
  const text = item.querySelector(".text");
  text.classList.add("cut");
  if (text.scrollHeight <= text.clientHeight + 30) {
    text.classList.remove("cut");
    return;
  }
  item.querySelector(".text + .link").hidden = false;
  const hit = text.querySelector("mark");
  if (hit && hit.offsetTop + hit.offsetHeight > text.clientHeight) text.scrollTop = hit.offsetTop - text.clientHeight / 3;
}

function say(text, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("err", error);
}

function explain(err) {
  if (/longer than/.test(err.message)) return tr("検索語が長すぎます。短くしてください。", "The search is too long. Please shorten it.");
  if (err.message === "timeout") return tr("時間内に結果が返りませんでした。もう一度お試しください。", "The search took too long. Please try again.");
  if (err.message === "offline") return tr("nomiに接続できません。起動しているか確認してください。", "Cannot connect to nomi. Check that it is running.");
  if (/^rate-limited/.test(err.message)) return tr("混み合っています。少し待ってから、もう一度お試しください。", "nomi is busy. Please wait a moment and try again.");
  return tr("検索できませんでした。しばらくしてからお試しください。", "The search failed. Please try again later.");
}

/* ---- 検索条件(URLに持たせ、戻る操作や共有ができるようにする) ---- */

function read() {
  const p = new URLSearchParams(location.search);
  const by = p.get("by") || "";
  const date = (k) => (/^\d{4}-\d\d-\d\d$/.test(p.get(k)) ? p.get(k) : "");
  return { q: (p.get("q") || "").trim(), t: p.get("t") || "", from: date("from"), to: date("to"), s: p.get("s") || "", n: p.get("n") === "all" ? "all" : "", by: /^[0-9a-f]{64}$/.test(by) ? by : "" };
}

// 日付は、見ている人の時間帯の0時から翌日の0時までとして扱う。
function midnight(date, days = 0) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor(new Date(y, m - 1, d + days).getTime() / 1000);
}

function go(state) {
  if (state.t !== "dates") state = { ...state, from: "", to: "" };
  const p = new URLSearchParams(Object.entries(state).filter(([, v]) => v));
  history.pushState(null, "", p.size ? "?" + p : "./");
  run();
}

let results = null; // 表示中の投稿と、強調する語

function draw() {
  const list = $("results");
  list.replaceChildren(...(results ? results.events.map((e) => card(e, results.terms)) : []));
  for (const item of list.children) clip(item);
}

let latest = 0;

async function run() {
  const mine = ++latest;
  giveUp();
  const st = read();
  $("q").value = st.q;
  $("t").value = st.t;
  $("s").value = st.s;
  // 一覧にない値がURLに書かれていたら、既定に戻す。
  for (const k of ["t", "s"]) if ($(k).selectedIndex < 0) $(k).value = st[k] = "";
  $("dates").hidden = st.t !== "dates";
  $("from").value = st.from;
  $("to").value = st.to;
  $("by").hidden = !st.by;
  if (st.by) $("by").textContent = tr("", "Only ") + short(npub(st.by)) + tr(" の投稿だけ ×", " ×");
  document.title = st.q ? st.q + " - nomi" : tr("nomi - Nostrの全文検索", "nomi - Full-text search for Nostr");
  $("help").hidden = !!st.q;
  // トップの件数は更新し続けるため、読み上げは検索結果のときだけにする。
  $("status").setAttribute("aria-live", st.q ? "polite" : "off");
  $("more").hidden = true;
  const list = $("results");
  if (!st.q) {
    results = null;
    draw();
    list.classList.remove("busy");
    say("");
    loadStats();
    return;
  }
  list.classList.add("busy");
  say(tr("検索しています…", "Searching…"));
  // 新しい順は、候補が多いほど意味があるので最初から上限まで取る。
  const limit = st.n || st.s === "new" ? LIMIT : FIRST;
  // 検索語に自分で書いてあれば、そちらに従う。
  const nobridged = $("nobridged").checked && !/(^|\s)(protocol|bridged):\S/.test(st.q);
  const filter = { kinds: [1], search: st.q + (nobridged ? " protocol:nostr" : ""), limit };
  if (st.by) filter.authors = [st.by];
  if (st.t === "dates") {
    // 逆に選ばれていたら入れ替える。
    const [from, to] = st.from && st.to && st.from > st.to ? [st.to, st.from] : [st.from, st.to];
    if (from) filter.since = midnight(from);
    if (to) filter.until = midnight(to, 1) - 1;
  } else if (st.t) filter.since = Math.floor(Date.now() / 1000) - st.t * 86400;
  let events;
  try {
    events = await request(filter);
  } catch (err) {
    if (mine !== latest) return;
    results = null;
    draw();
    list.classList.remove("busy");
    say(explain(err), true);
    return;
  }
  if (mine !== latest) return; // 待つ間に次の検索が始まった
  if (st.s === "new") events.sort((a, b) => b.created_at - a.created_at);
  results = { events, terms: termsOf(st.q) };
  list.classList.remove("busy");
  draw();
  if (!events.length) say(st.t || st.by || nobridged
    ? tr("見つかりませんでした。期間や投稿者、転送の条件を外すか、語を短くすると見つかることがあります。", "No notes found. Try clearing the time, author or bridged filters, or use shorter words.")
    : tr("見つかりませんでした。語を短くすると見つかることがあります。", "No notes found. Try shorter words."));
  else if (events.length < limit) say(count(events.length));
  else say(tr("関連度の高い" + limit + "件" + (st.s === "new" ? "を、新しい順に並べています" : "を表示しています") + (limit === LIMIT ? "。続きは期間で絞り込めます。" : ""),
    "The " + limit + " most relevant notes" + (st.s === "new" ? ", newest first" : "") + (limit === LIMIT ? ". Narrow the time to see others." : "")));
  $("more").hidden = events.length < limit || limit === LIMIT;
}

const number = (n) => n.toLocaleString(tr("ja-JP", "en"));
const count = (n) => number(n) + tr("件", n === 1 ? " note" : " notes");

// 取得済みの端は30秒ごとに進むため、10分以上古ければ、そのリレーから取れていない。
function lag(sec) {
  if (sec < 600) return "";
  return sec < 7200 ? Math.round(sec / 60) + tr("分", " minutes") : sec < 172800 ? Math.round(sec / 3600) + tr("時間", " hours") : Math.round(sec / 86400) + tr("日", " days");
}

function range(x, now) {
  if (!x.enabled) return tr("取り込み対象から外しています", "Not collecting from this relay");
  if (x.error) return tr("つながりません(自動でやり直します)", "Cannot connect (will retry)");
  if (!x.to) return tr("つないでいます", "Connecting");
  const late = lag(now - x.to);
  return day.format(x.from * 1000) + tr(" 〜 ", " – ") + day.format(x.to * 1000) + (late ? tr("(" + late + "前から止まっています)", " (stopped " + late + " ago)") : "")
    + (x.checking ? tr(" 抜けがないか点検中: " + day.format(x.checking * 1000) + "まで完了", " Checking for gaps: done back to " + day.format(x.checking * 1000)) : "");
}

// 連絡先は、メール、リンク、npubなら押せるようにする。
function showContact(text) {
  $("contact").hidden = !text;
  if (!text) return;
  const href = /^https?:\/\/\S+$/.test(text) ? text
    : /^(npub|nprofile)1[0-9a-z]+$/.test(text) ? "https://njump.me/" + text
    : /^[^\s@:/?]+@[^\s@:/?]+$/.test(text) ? "mailto:" + text : "";
  $("contact").replaceChildren(tr("投稿を検索結果から外す依頼や、お問い合わせ: ", "To have a note removed from the results, or for questions: "), href ? outside(href, text) : text);
}

// Zapのボタン。公開サイトの連絡先がNostrのアカウントなら、サーバーが送り先を <meta name="zap"> に入れる。
// Zapの画面(anyzap)は押されるまで読み込まず、それまでは外のサーバーにもつながない。
const zapTo = document.querySelector("meta[name=zap]").content;
if (zapTo) {
  const target = location.origin + "/"; // このサイト宛てのZapだけを一覧に出す。検索した言葉は含めない
  const a = $("zap");
  a.href = "https://lokuyow.github.io/anyzap/zap/#" + new URLSearchParams({ target, to: zapTo });
  a.hidden = false;
  let loading = false;
  a.onclick = async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (loading) return;
    loading = true;
    try {
      const { openZapDialog } = await import("./zap/1.1.0/anyzap.js");
      openZapDialog({ target, to: zapTo, view: "send", lang: EN ? "en" : "ja" });
    } catch {
      location.href = a.href; // 読み込めなければ、同じことができるanyzapのページを開く
    } finally {
      loading = false;
    }
  };
}

let misses = 0;

async function loadStats() {
  try {
    const r = await fetch("stats");
    if (!r.ok) throw new Error(r.status);
    const s = await r.json();
    showContact(s.contact);
    $("showbridged").hidden = !!s.hides_bridged;
    $("warnings").hidden = !s.warnings;
    $("warnings").replaceChildren(...(s.warnings || []).map((text) => el("li", { textContent: text })));
    $("version").textContent = s.version === "dev" ? tr("開発用", "Development version") : tr("バージョン ", "Version ") + s.version;
    if (read().q) return;
    misses = 0;
    if (s.rebuilding >= 0) say(tr("保存した投稿から索引を作り直しています(" + count(s.rebuilding) + "まで完了)。終わるまで、見つからない投稿があります。", "Rebuilding the index from the stored notes (" + count(s.rebuilding) + " done). Some notes are missing until it finishes."), true);
    else say(s.notes ? tr(count(s.notes) + "の投稿を検索できます", "Search " + count(s.notes)) : tr("まだ検索できる投稿がありません。取り込みが進むと増えていきます。", "There are no notes to search yet. They will appear as nomi collects them."));
    $("range").hidden = !!s.public;
    if (s.public) return; // 公開用のアドレスでは、運営に関わる情報を受け取らない
    $("relays").replaceChildren(...s.relays.map((x) => el("li", {},
      el("span", { textContent: x.url.replace(/^wss?:\/\//, "") }),
      el("span", { textContent: range(x, s.now), title: x.error || "" }))));
    $("goal").textContent = !s.relays.some((x) => x.enabled) ? tr("リレーを選んでいないため、集めるのを止めています。", "No relays are chosen, so nomi is not collecting.")
      : s.target > s.notes ? tr("過去の投稿を、" + count(s.target) + "になるまで集めています。", "Collecting past notes until there are " + count(s.target) + ".") : tr("新着の投稿を集めています。", "Collecting new notes.");
    if (s.renewing !== undefined) $("goal").textContent += tr("検索の索引を新しくしています(" + s.renewing + "%)。その間も、今までどおり検索できます。", " Renewing the search index (" + s.renewing + "%). Searching works as before meanwhile.");
    $("free").textContent = tr("ディスクの空き ", "Free disk space: ") + number(Math.floor(s.free_bytes / 1e9)) + " GB";
  } catch {
    // 一時的な失敗で表示がちらつかないよう、続けて失敗したときだけ伝える。
    if (!read().q && (++misses > 1 || !$("status").textContent)) say(tr("状態を取得できません。起動した直後なら、このまま少しお待ちください。", "Cannot get the status. If nomi has just started, please wait a moment."), true);
  }
}

// トップを開いている間は、値だけを更新し続ける。
const refresh = () => { if (!read().q && !document.hidden) loadStats(); };
setInterval(refresh, 10000);
document.addEventListener("visibilitychange", refresh);

// 開いているアドレスが、そのままリレーのURLになる。
const relay = new URL("./", location.href);
relay.protocol = relay.protocol === "https:" ? "wss:" : "ws:";
relay.search = relay.hash = "";
$("url").value = relay.href.replace(/\/$/, "");
$("plain").hidden = relay.protocol === "wss:";
$("url").onfocus = () => $("url").select();
$("copy").onclick = async () => {
  let ok = false;
  try {
    // LAN内のhttpではclipboardが使えないため、選択してコピーする。
    if (navigator.clipboard) ok = await navigator.clipboard.writeText($("url").value).then(() => true);
    else {
      $("url").select();
      ok = document.execCommand("copy");
    }
  } catch { /* 下で伝える */ }
  $("copy").textContent = ok ? tr("コピーしました", "Copied") : tr("長押しでコピー", "Press and hold to copy");
  setTimeout(() => { $("copy").textContent = tr("コピー", "Copy"); }, 2500);
};

// 画面の好みは、このブラウザに覚えておく。
function remember(id, initial, changed) {
  const box = $(id);
  box.checked = initial;
  try { box.checked = (localStorage.getItem(id) || (initial ? "on" : "off")) === "on"; } catch { /* 覚えられない設定のブラウザ */ }
  box.onchange = () => {
    try { localStorage.setItem(id, box.checked ? "on" : "off"); } catch { /* この場では切り替える */ }
    changed();
  };
}
$("showpics").hidden = !IMAGES;
remember("pics", true, draw);
remember("nobridged", true, () => { if (read().q) run(); });

// 言語を切り替えても、検索条件は残す。
$("lang").onclick = () => {
  const p = new URLSearchParams(location.search);
  p.set("lang", tr("en", "ja"));
  $("lang").href = "?" + p;
};

$("form").onsubmit = (ev) => {
  ev.preventDefault();
  go({ ...read(), q: $("q").value.trim(), n: "" });
};
$("more").onclick = () => go({ ...read(), n: "all" });
for (const id of ["t", "s", "from", "to"]) $(id).onchange = () => {
  go({ ...read(), q: $("q").value.trim(), t: $("t").value, [id]: $(id).value });
  if (id === "t" && $("t").value === "dates") $("from").focus();
};
$("by").onclick = () => go({ ...read(), by: "" });
addEventListener("popstate", run);
run();
if (read().q) loadStats(); // 検索結果から開いたときも、連絡先を出す
