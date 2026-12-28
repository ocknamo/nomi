// 取り込みの設定。保存すると、nomiがその場で切り替える。
const $ = (id) => document.getElementById(id);

// サーバーが <html lang> に入れた言語で、文を選ぶ。
const EN = document.documentElement.lang === "en";
const tr = (ja, en) => (EN ? en : ja);

// 2026年12月に調べた結果(eval/sources.md)。過去分の多さと偏りがわかるようにする。
const KNOWN = {
  "wss://relay.ditto.pub": tr("最も多い。kind 1を約8,200万件持つ", "The largest: about 82 million kind 1 notes"),
  "wss://yabu.me": tr("日本語が中心", "Mostly Japanese"),
  "wss://nostr.data.haus": tr("過去分がある", "Has past notes"),
  "wss://x.kojira.io": tr("日本語が中心。yabu.meとほぼ同じ内容", "Mostly Japanese. Almost the same as yabu.me"),
  "wss://relay.momostr.pink": tr("他のSNSから転送された投稿が中心", "Mostly notes bridged from other networks"),
  "wss://nostr.oxtr.dev": tr("過去分がある。日本語の抜けを補える", "Has past notes. Fills gaps, mostly in Japanese"),
  "wss://relay.fountain.fm": tr("過去分がある。応答が遅い", "Has past notes. Slow to answer"),
  "wss://nos.lol": tr("最近の投稿が中心。ポルトガル語、スペイン語、中国語の抜けを補える", "Mostly recent notes. Fills gaps in Portuguese, Spanish and Chinese"),
  "wss://relay.primal.net": tr("直近の投稿だけが多い。英語とスペイン語の抜けを補える", "Only the latest notes. Fills gaps in English and Spanish"),
  "wss://relayrs.notoshi.win": tr("タイ語の抜けを補える", "Fills gaps in Thai"),
};

// 1件あたり約0.8〜0.9KBと、索引をまとめ直す作業用に最大10GB(eval/phase2.md)。
const TARGETS = [
  [0, tr("集めない(新着だけ)", "None (new notes only)")],
  [1e6, tr("100万件(約1GB)", "1 million (about 1 GB)")],
  [1e7, tr("1,000万件(約8GB)", "10 million (about 8 GB)")],
  [5e7, tr("5,000万件(約40GB)", "50 million (about 40 GB)")],
  [1e8, tr("1億件(約90GB)", "100 million (about 90 GB)")],
  [2e8, tr("2億件(約190GB)", "200 million (about 190 GB)")],
];

function showTarget(now) {
  const list = TARGETS.some(([n]) => n === now) ? TARGETS : [...TARGETS, [now, now.toLocaleString(tr("ja-JP", "en")) + tr("件", "")]].sort((a, b) => a[0] - b[0]);
  $("target").replaceChildren(...list.map(([n, text]) => new Option(text, n, n === now, n === now)));
  $("target").disabled = false;
}

function say(text, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("err", error);
}

function row(url, checked) {
  const box = Object.assign(document.createElement("input"), { type: "checkbox", value: url, checked });
  const name = Object.assign(document.createElement("b"), { textContent: url.replace(/^wss:\/\//, "") });
  const note = Object.assign(document.createElement("small"), { textContent: KNOWN[url] || "" });
  const text = document.createElement("span");
  text.append(name, note);
  const label = document.createElement("label");
  label.append(box, text);
  const li = document.createElement("li");
  li.append(label);
  return li;
}

const boxes = () => [...$("list").querySelectorAll("input")];

function show(s) {
  const urls = new Set([...Object.keys(KNOWN), ...boxes().map((b) => b.value), ...s.relays]);
  $("list").replaceChildren(...[...urls].map((u) => row(u, s.relays.includes(u))));
  showTarget(s.target);
  $("contact").value = s.contact;
  $("hidden").value = (s.hidden || []).join("\n");
  $("bridged").checked = !!s.hide_bridged;
  $("save").disabled = false;
}

// ログインが切れると、umbrelOSはログイン画面へ転送する。
async function call(options) {
  let r;
  try {
    r = await fetch("config", { redirect: "manual", ...options });
  } catch {
    throw new Error(tr("nomiに接続できません。起動しているか確認してください。", "Cannot connect to nomi. Check that it is running."));
  }
  if (r.type === "opaqueredirect") throw new Error(tr("Umbrelのログインが切れています。ページを開き直して、ログインしてください。", "Your Umbrel login has expired. Reload the page and log in."));
  if (!r.ok) throw new Error((await r.text()).trim() || tr("うまくいきませんでした。", "Something went wrong."));
  return r.json();
}

function add() {
  let text = $("url").value.trim();
  if (!text) return true;
  if (!/^[a-z]+:\/\//i.test(text)) text = "wss://" + text;
  let u;
  try { u = new URL(text); } catch { /* 下で伝える */ }
  if (!u || !/^wss?:$/.test(u.protocol) || !u.hostname) {
    say(tr("リレーのURLとして読めません。例: wss://relay.example.com", "That is not a relay URL. Example: wss://relay.example.com"), true);
    return false;
  }
  // サーバーと同じく、パスが / だけのときに限って外す。
  const url = u.pathname === "/" ? u.href.replace(/^(wss?:\/\/[^/]+)\//, "$1") : u.href;
  const found = boxes().find((b) => b.value === url);
  if (found) found.checked = true;
  else $("list").append(row(url, true));
  $("url").value = "";
  say(tr("一覧に足しました。保存すると集め始めます。", "Added to the list. Save to start collecting."));
  return true;
}

$("add").onclick = add;
$("url").onkeydown = (ev) => {
  if (ev.key !== "Enter" || ev.isComposing) return;
  ev.preventDefault();
  add();
};
$("form").onsubmit = async (ev) => {
  ev.preventDefault();
  if (!add()) return;
  const relays = boxes().filter((b) => b.checked).map((b) => b.value);
  $("save").disabled = true;
  say(tr("保存しています…", "Saving…"));
  try {
    show(await call({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      relays,
      target: Number($("target").value),
      contact: $("contact").value,
      hidden: $("hidden").value.split("\n"),
      hide_bridged: $("bridged").checked,
    }) }));
    say(relays.length
      ? tr("保存しました。選んだ" + relays.length + "個のリレーから集めます。", "Saved. Collecting from " + relays.length + (relays.length === 1 ? " relay." : " relays."))
      : tr("保存しました。リレーを1つも選んでいないので、新着も含めて集めるのを止めました。", "Saved. No relays are chosen, so nomi has stopped collecting, including new notes."));
  } catch (err) {
    say(err.message, true);
    $("save").disabled = false;
  }
};

call().then(show, (err) => say(err.message, true));
