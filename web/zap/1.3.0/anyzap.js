/*! anyzap | MIT License | (c) 2024 Lokuyow | https://github.com/Lokuyow/anyzap
Includes parts of nostr-components (MIT, (c) 2025 saiy2k), and the libraries named in THIRD_PARTY_LICENSES.txt */
function h(t,e={},...n){let i=document.createElement(t),{class:r,label:o,...s}=e;return r&&(i.className=r),o&&i.setAttribute("aria-label",o),Object.assign(i,s),i.append(...n.filter(a=>a!==void 0)),i}var Ni=new Intl.NumberFormat(void 0,{numberingSystem:"latn"}),Ko=Ni.formatToParts(1e6).find(({type:t})=>t==="group")?.value??",",re=t=>Ni.format(t);function Mi(t){let e=t.normalize("NFKC").replaceAll(Ko,"").replace(/\s/g,"");return/^\d+$/.test(e)?Number(e):NaN}var J=t=>String(t)==="1"?"sat":"sats",ot=t=>re(Math.floor(t/1e3)),Go=[["year",365*24*3600],["month",720*3600],["day",24*3600],["hour",3600],["minute",60]];function Bi(t,e){let n=Math.max(0,Date.now()/1e3-t),[i,r]=Go.find(([,s])=>n>=s)??["second",1];return new Intl.RelativeTimeFormat(e,{style:"short",numeric:"auto"}).format(i==="second"?0:-Math.floor(n/r),i)}function De(t){if(t)try{let e=new URL(t);return e.protocol==="https:"||e.protocol==="http:"?e.href:void 0}catch{return}}function wn(t){let[e=0,n=0,i=0]=t.map(r=>r<=.04045?r/12.92:((r+.055)/1.055)**2.4);return .2126*e+.7152*n+.0722*i}var Yo=.179;function xt(t,e){let n=e?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];if(!n)return;let i=n.length===3?[...n].map(o=>o+o).join(""):n,r=wn([0,2,4].map(o=>parseInt(i.slice(o,o+2),16)/255));t.style.setProperty("--button",`#${i}`),t.style.setProperty("--on-button",r>Yo?"#000":"#fff"),t.style.setProperty("--bolt","currentColor")}var $e="any-zap",Oi=["target","to","relays","show","view","heading","color","theme","amount-colors","anonymous","lang"];function Hi(t){return t.localName!==$e&&t.hasAttribute("data-anyzap-target")}function vt(t){let e=t.localName===$e,n=a=>Di(t,e?a:`data-anyzap-${a}`),i=n("target");if(!i)throw new Error("The element names nothing to zap");let r=n("view"),o=n("theme"),s=t.getAttribute(e?"anonymous":"data-anyzap-anonymous");return{target:i==="page"?Jo():i,to:n("to"),relays:n("relays")?.split(","),heading:n("heading"),view:Xo(r)?r:"send",amountColors:n("amount-colors")!=="false",anonymous:s!==null&&s!=="false",lang:n("lang"),color:n("color"),theme:o==="light"||o==="dark"?o:void 0,login:xn(t)}}var xn=t=>Di(t,t.localName===$e?"login":"data-anyzap-login")!=="false",Di=(t,e)=>t.getAttribute(e)?.trim()||void 0,Xo=t=>t==="list"||t==="send";function Jo(){return[document.querySelector('link[rel="canonical"][href]')?.href,document.querySelector('meta[property="og:url"]')?.content].map(De).find(e=>e!==void 0)??document.location.href}function vn(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function Ze(t,e=""){if(!Number.isSafeInteger(t)||t<0){let n=e&&`"${e}" `;throw new Error(`${n}expected integer >= 0, got ${t}`)}}function Z(t,e,n=""){let i=vn(t),r=t?.length,o=e!==void 0;if(!i||o&&r!==e){let s=n&&`"${n}" `,a=o?` of length ${e}`:"",l=i?`length=${r}`:`type=${typeof t}`;throw new Error(s+"expected Uint8Array"+a+", got "+l)}return t}function En(t,e=!0){if(t.destroyed)throw new Error("Hash instance has been destroyed");if(e&&t.finished)throw new Error("Hash#digest() has already been called")}function Zi(t,e){Z(t,void 0,"digestInto() output");let n=e.outputLen;if(t.length<n)throw new Error('"digestInto() output" expected to be of length >='+n)}function st(...t){for(let e=0;e<t.length;e++)t[e].fill(0)}function Et(t){return new DataView(t.buffer,t.byteOffset,t.byteLength)}function le(t,e){return t<<32-e|t>>>e}var Ui=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",Qo=Array.from({length:256},(t,e)=>e.toString(16).padStart(2,"0"));function H(t){if(Z(t),Ui)return t.toHex();let e="";for(let n=0;n<t.length;n++)e+=Qo[t[n]];return e}var ge={_0:48,_9:57,A:65,F:70,a:97,f:102};function $i(t){if(t>=ge._0&&t<=ge._9)return t-ge._0;if(t>=ge.A&&t<=ge.F)return t-(ge.A-10);if(t>=ge.a&&t<=ge.f)return t-(ge.a-10)}function $(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);if(Ui)return Uint8Array.fromHex(t);let e=t.length,n=e/2;if(e%2)throw new Error("hex string expected, got unpadded hex of length "+e);let i=new Uint8Array(n);for(let r=0,o=0;r<n;r++,o+=2){let s=$i(t.charCodeAt(o)),a=$i(t.charCodeAt(o+1));if(s===void 0||a===void 0){let l=t[o]+t[o+1];throw new Error('hex string expected, got non-hex character "'+l+'" at index '+o)}i[r]=s*16+a}return i}function ue(...t){let e=0;for(let i=0;i<t.length;i++){let r=t[i];Z(r),e+=r.length}let n=new Uint8Array(e);for(let i=0,r=0;i<t.length;i++){let o=t[i];n.set(o,r),r+=o.length}return n}function zi(t,e={}){let n=(r,o)=>t(o).update(r).digest(),i=t(void 0);return n.outputLen=i.outputLen,n.blockLen=i.blockLen,n.create=r=>t(r),Object.assign(n,e),Object.freeze(n)}function at(t=32){let e=typeof globalThis=="object"?globalThis.crypto:null;if(typeof e?.getRandomValues!="function")throw new Error("crypto.getRandomValues must be defined");return e.getRandomValues(new Uint8Array(t))}var qi=t=>({oid:Uint8Array.from([6,9,96,134,72,1,101,3,4,2,t])});function kn(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function es(t){if(!kn(t))throw new Error("Uint8Array expected")}function ji(t,e){return Array.isArray(e)?e.length===0?!0:t?e.every(n=>typeof n=="string"):e.every(n=>Number.isSafeInteger(n)):!1}function Ki(t){if(typeof t!="function")throw new Error("function expected");return!0}function Ue(t,e){if(typeof e!="string")throw new Error(`${t}: string expected`);return!0}function Gi(t){if(!Number.isSafeInteger(t))throw new Error(`invalid integer: ${t}`)}function An(t){if(!Array.isArray(t))throw new Error("array expected")}function Yi(t,e){if(!ji(!0,e))throw new Error(`${t}: array of strings expected`)}function Xi(t,e){if(!ji(!1,e))throw new Error(`${t}: array of numbers expected`)}function Ji(...t){let e=o=>o,n=(o,s)=>a=>o(s(a)),i=t.map(o=>o.encode).reduceRight(n,e),r=t.map(o=>o.decode).reduce(n,e);return{encode:i,decode:r}}function Qi(t){let e=typeof t=="string"?t.split(""):t,n=e.length;Yi("alphabet",e);let i=new Map(e.map((r,o)=>[r,o]));return{encode:r=>(An(r),r.map(o=>{if(!Number.isSafeInteger(o)||o<0||o>=n)throw new Error(`alphabet.encode: digit index outside alphabet "${o}". Allowed: ${t}`);return e[o]})),decode:r=>(An(r),r.map(o=>{Ue("alphabet.decode",o);let s=i.get(o);if(s===void 0)throw new Error(`Unknown letter: "${o}". Allowed: ${t}`);return s}))}}function er(t=""){return Ue("join",t),{encode:e=>(Yi("join.decode",e),e.join(t)),decode:e=>(Ue("join.decode",e),e.split(t))}}function ts(t){return Ki(t),{encode:e=>e,decode:e=>t(e)}}var tr=(t,e)=>e===0?t:tr(e,t%e),St=(t,e)=>t+(e-tr(t,e)),At=(()=>{let t=[];for(let e=0;e<40;e++)t.push(2**e);return t})();function Sn(t,e,n,i){if(An(t),e<=0||e>32)throw new Error(`convertRadix2: wrong from=${e}`);if(n<=0||n>32)throw new Error(`convertRadix2: wrong to=${n}`);if(St(e,n)>32)throw new Error(`convertRadix2: carry overflow from=${e} to=${n} carryBits=${St(e,n)}`);let r=0,o=0,s=At[e],a=At[n]-1,l=[];for(let c of t){if(Gi(c),c>=s)throw new Error(`convertRadix2: invalid data word=${c} from=${e}`);if(r=r<<e|c,o+e>32)throw new Error(`convertRadix2: carry overflow pos=${o} from=${e}`);for(o+=e;o>=n;o-=n)l.push((r>>o-n&a)>>>0);let d=At[o];if(d===void 0)throw new Error("invalid carry");r&=d-1}if(r=r<<n-o&a,!i&&o>=e)throw new Error("Excess padding");if(!i&&r>0)throw new Error(`Non-zero padding: ${r}`);return i&&o>0&&l.push(r>>>0),l}function nr(t,e=!1){if(Gi(t),t<=0||t>32)throw new Error("radix2: bits should be in (0..32]");if(St(8,t)>32||St(t,8)>32)throw new Error("radix2: carry overflow");return{encode:n=>{if(!kn(n))throw new Error("radix2.encode input should be Uint8Array");return Sn(Array.from(n),8,t,!e)},decode:n=>(Xi("radix2.decode",n),Uint8Array.from(Sn(n,t,8,e)))}}function Fi(t){return Ki(t),function(...e){try{return t.apply(null,e)}catch{}}}var Tn=Ji(Qi("qpzry9x8gf2tvdw0s3jn54khce6mua7l"),er("")),Vi=[996825010,642813549,513874426,1027748829,705979059];function ct(t){let e=t>>25,n=(t&33554431)<<5;for(let i=0;i<Vi.length;i++)(e>>i&1)===1&&(n^=Vi[i]);return n}function Wi(t,e,n=1){let i=t.length,r=1;for(let o=0;o<i;o++){let s=t.charCodeAt(o);if(s<33||s>126)throw new Error(`Invalid prefix (${t})`);r=ct(r)^s>>5}r=ct(r);for(let o=0;o<i;o++)r=ct(r)^t.charCodeAt(o)&31;for(let o of e)r=ct(r)^o;for(let o=0;o<6;o++)r=ct(r);return r^=n,Tn.encode(Sn([r%At[30]],30,5,!1))}function ns(t){let e=t==="bech32"?1:734539939,n=nr(5),i=n.decode,r=n.encode,o=Fi(i);function s(f,u,p=90){Ue("bech32.encode prefix",f),kn(u)&&(u=Array.from(u)),Xi("bech32.encode",u);let g=f.length;if(g===0)throw new TypeError(`Invalid prefix length ${g}`);let m=g+7+u.length;if(p!==!1&&m>p)throw new TypeError(`Length ${m} exceeds limit ${p}`);let w=f.toLowerCase(),v=Wi(w,u,e);return`${w}1${Tn.encode(u)}${v}`}function a(f,u=90){Ue("bech32.decode input",f);let p=f.length;if(p<8||u!==!1&&p>u)throw new TypeError(`invalid string length: ${p} (${f}). Expected (8..${u})`);let g=f.toLowerCase();if(f!==g&&f!==f.toUpperCase())throw new Error("String must be lowercase or uppercase");let m=g.lastIndexOf("1");if(m===0||m===-1)throw new Error('Letter "1" must be present between prefix and data only');let w=g.slice(0,m),v=g.slice(m+1);if(v.length<6)throw new Error("Data must be at least 6 characters long");let _=Tn.decode(v).slice(0,-6),O=Wi(w,_,e);if(!v.endsWith(O))throw new Error(`Invalid checksum in ${f}: expected "${O}"`);return{prefix:w,words:_}}let l=Fi(a);function c(f){let{prefix:u,words:p}=a(f,!1);return{prefix:u,words:p,bytes:i(p)}}function d(f,u){return s(f,r(u))}return{encode:s,decode:a,encodeFromBytes:d,decodeToBytes:c,decodeUnsafe:l,fromWords:i,fromWordsUnsafe:o,toWords:r}}var oe=ns("bech32");var is=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",rs={encode(t){return es(t),t.toHex()},decode(t){return Ue("hex",t),Uint8Array.fromHex(t)}},Rn=is?rs:Ji(nr(4),Qi("0123456789abcdef"),er(""),ts(t=>{if(typeof t!="string"||t.length%2!==0)throw new TypeError(`hex.decode: expected string, got ${typeof t} with length ${t.length}`);return t.toLowerCase()}));var Tt=new TextDecoder("utf-8"),kt=new TextEncoder;var ir=5e3;function os(t){let e=new Uint8Array(4);return e[0]=t>>24&255,e[1]=t>>16&255,e[2]=t>>8&255,e[3]=t&255,e}function Cn(t){let{prefix:e,words:n}=oe.decode(t,ir),i=new Uint8Array(oe.fromWords(n));switch(e){case"nprofile":{let r=Ln(i);if(!r[0]?.[0])throw new Error("missing TLV 0 for nprofile");if(r[0][0].length!==32)throw new Error("TLV 0 should be 32 bytes");return{type:"nprofile",data:{pubkey:H(r[0][0]),relays:r[1]?r[1].map(o=>Tt.decode(o)):[]}}}case"nevent":{let r=Ln(i);if(!r[0]?.[0])throw new Error("missing TLV 0 for nevent");if(r[0][0].length!==32)throw new Error("TLV 0 should be 32 bytes");if(r[2]&&r[2][0].length!==32)throw new Error("TLV 2 should be 32 bytes");if(r[3]&&r[3][0].length!==4)throw new Error("TLV 3 should be 4 bytes");return{type:"nevent",data:{id:H(r[0][0]),relays:r[1]?r[1].map(o=>Tt.decode(o)):[],author:r[2]?.[0]?H(r[2][0]):void 0,kind:r[3]?.[0]?parseInt(H(r[3][0]),16):void 0}}}case"naddr":{let r=Ln(i);if(!r[0]?.[0])throw new Error("missing TLV 0 for naddr");if(!r[2]?.[0])throw new Error("missing TLV 2 for naddr");if(r[2][0].length!==32)throw new Error("TLV 2 should be 32 bytes");if(!r[3]?.[0])throw new Error("missing TLV 3 for naddr");if(r[3][0].length!==4)throw new Error("TLV 3 should be 4 bytes");return{type:"naddr",data:{identifier:Tt.decode(r[0][0]),pubkey:H(r[2][0]),kind:parseInt(H(r[3][0]),16),relays:r[1]?r[1].map(o=>Tt.decode(o)):[]}}}case"nsec":return{type:e,data:i};case"npub":case"note":return{type:e,data:H(i)};default:throw new Error(`unknown prefix ${e}`)}}function Ln(t){let e={},n=t;for(;n.length>0;){if(n.length<2)throw new Error("not enough data to read TLV");let i=n[0],r=n[1],o=n.slice(2,2+r);if(n=n.slice(2+r),o.length<r)throw new Error(`not enough data to read on TLV ${i}`);e[i]=e[i]||[],e[i].push(o)}return e}function Ee(t){return ss("npub",$(t))}function Rt(t,e){let n=oe.toWords(e);return oe.encode(t,n,ir)}function ss(t,e){return Rt(t,e)}function rr(t){let e=In({0:[$(t.pubkey)],1:(t.relays||[]).map(n=>kt.encode(n))});return Rt("nprofile",e)}function Pn(t){let e;t.kind!==void 0&&(e=os(t.kind));let n=In({0:[$(t.id)],1:(t.relays||[]).map(i=>kt.encode(i)),2:t.author?[$(t.author)]:[],3:e?[new Uint8Array(e)]:[]});return Rt("nevent",n)}function _n(t){let e=new ArrayBuffer(4);new DataView(e).setUint32(0,t.kind,!1);let n=In({0:[kt.encode(t.identifier)],1:(t.relays||[]).map(i=>kt.encode(i)),2:[$(t.pubkey)],3:[new Uint8Array(e)]});return Rt("naddr",n)}function In(t){let e=[];return Object.entries(t).reverse().forEach(([n,i])=>{i.forEach(r=>{if(r.length>255)throw new Error(`TLV ${n} value is too long (${r.length} bytes, max 255)`);let o=new Uint8Array(r.length+2);o.set([parseInt(n)],0),o.set([r.length],1),o.set(r,2),e.push(o)})}),ue(...e)}var Nn,Mn=new Set,ze=()=>Nn;function Bn(t){let e=t?.pubkey===Nn?.pubkey;if(Nn=t,!e)for(let n of[...Mn])n()}function or(t){return Mn.add(t),()=>{Mn.delete(t)}}var pe=["wss://relay.damus.io","wss://nos.lol","wss://relay.ditto.pub"],qe=["wss://directory.yabu.me","wss://purplepag.es","wss://indexer.coracle.social","wss://user.kindpag.es","wss://profiles.nostr1.com"];var X=[1,21,100,200,500,1e3,2e3,5e3,1e4],On=100,lt=[[1e4,"zap-amount-10k"],[5e3,"zap-amount-5k"],[2e3,"zap-amount-2k"],[1e3,"zap-amount-1k"],[500,"zap-amount-500"],[200,"zap-amount-200"],[100,"zap-amount-100"]],as=5e3;function Fe(t,e){let n=e?lt.find(([i])=>t>=i)?.[1]:void 0;return[...n?[n]:[],...t>=as?["big"]:[]]}var Hn="lightning:",Dn=[["Wallet of Satoshi","walletofsatoshi:lightning:"],["Alby Go","alby:lightning:"],["Blink","blink:"],["Phoenix","phoenix:lightning:"],["ZEUS","zeusln:"],["Muun","muun:"]],sr="https://lokuyow.github.io/anyzap/";var $n={profiles:"anyzap:v2:profiles",providers:"anyzap:v2:providers",feeds:"anyzap:v2:feeds",refs:"anyzap:v2:refs"},ar={profiles:200,providers:50,feeds:20,refs:100},Un=/^[0-9a-f]{64}$/i;function cs(){try{return typeof localStorage<"u"?localStorage:void 0}catch{return}}var Lt=class{#t;#i;#n;#e;#r;constructor(e=cs()){this.#t=e}getProfile(e){return this.#d().get(e)}setProfile(e,n){this.setProfiles([[e,n]])}setProfiles(e){if(e.length===0)return;let n=this.#d();for(let[i,r]of e)n.set(i,r);this.#c("profiles",n)}getProvider(e,n){let i=this.#a(),r=i.get(e);if(r){if(Date.now()-r.cachedAt>=n){i.delete(e),this.#c("providers",i);return}return r.provider}}setProvider(e,n){let i=this.#a();i.set(e,{provider:n,cachedAt:Date.now()}),this.#c("providers",i)}getFeed(e,n){let i=this.#o(),r=i.get(e);if(!r)return;let o=Date.now()-r.cachedAt;if(o<n)return r;o>=864e5&&(i.delete(e),this.#c("feeds",i))}setFeed(e,n,i=Date.now()){let r=[...n.receipts].sort((m,w)=>w.createdAt-m.createdAt),o=r.length>20,s=o?r.slice(0,20):r,a=o?!1:n.isDone,l=n.isDone?-1/0:n.until??1/0,c=o?Math.max(s[19].createdAt,l):n.until,d=c===1/0?void 0:c,f={receipts:s,isDone:a,...d!==void 0?{until:d}:{},relays:[...new Set(n.relays)],...n.isPartial?{isPartial:!0}:{},...n.recipient!==void 0?{recipient:n.recipient}:{},cachedAt:i},u=this.#o(),p=n.payee??u.get(e)?.payee,g=(n.shown??u.get(e)?.shown??[]).filter(m=>!s.some(({id:w})=>w===m.id));p&&(f.payee=p),g.length>0&&(f.shown=g.slice(0,10)),u.set(e,f),this.#c("feeds",u)}addReceipt(e,n){let r=this.#o().get(e);if(!r)return;let o=`${n.signer} ${n.invoice}`;r.receipts.some(s=>s.id===n.id||`${s.signer} ${s.invoice}`===o)||ls(r,n)||this.setFeed(e,{receipts:[...r.receipts,n],isDone:r.isDone,until:r.until,relays:r.relays,isPartial:r.isPartial,recipient:r.recipient},r.cachedAt)}getReference(e,n){let i=this.#l(),r=i.get(e);if(r){if(Date.now()-r.cachedAt>=n){i.delete(e),this.#c("refs",i);return}return r}}setReference(e,n){let i=this.#l();i.set(e,{...n,cachedAt:Date.now()}),this.#c("refs",i)}#d(){return this.#i??=this.#s("profiles",hs)}#a(){return this.#n??=this.#s("providers",us)}#o(){return this.#e??=this.#s("feeds",gs)}#l(){return this.#r??=this.#s("refs",ms)}#s(e,n){let i=new Map;if(!this.#t)return i;try{let r=this.#t.getItem($n[e]);if(!r)return i;let o=JSON.parse(r);if(!de(o))return i;for(let[s,a]of Object.entries(o)){let l=n(a);l&&i.set(s,l)}}catch{return new Map}return Zn(i,ar[e]),i}#c(e,n){if(Zn(n,ar[e]),!this.#t)return;let i=()=>{let r={};for(let[o,s]of n)if(e==="providers"){let a=s;r[o]={...a,provider:{...a.provider,maxMsats:Number.isFinite(a.provider.maxMsats)?a.provider.maxMsats:null}}}else r[o]=s;return JSON.stringify(r)};try{this.#t.setItem($n[e],i())}catch{Zn(n,Math.floor(n.size/2));try{this.#t.setItem($n[e],i())}catch{}}}};function Ct(t,e,n){let i={};for(let o of Object.keys(t).sort()){let s=t[o];s!==void 0&&(i[o]=s)}let r=[...new Set(e)].sort().join(",");return`${JSON.stringify(i)}|${r}|${n??""}`}function ls({receipts:t,isDone:e,until:n},i){if(e||t.length!==20)return!1;let r=t[19].createdAt;return i.createdAt<=r&&(n===void 0||n>=r)}function Zn(t,e){if(t.size<=e)return;let n=[...t.entries()].sort((r,o)=>r[1].cachedAt-o[1].cachedAt),i=n.length-e;for(let r=0;r<i;r++)t.delete(n[r][0])}function de(t){return!!t&&typeof t=="object"&&!Array.isArray(t)}function Q(t){return typeof t=="number"&&Number.isFinite(t)}function ds(t){if(typeof t!="string")return!1;try{return new URL(t).protocol==="https:"}catch{return!1}}function fs(t){return typeof t=="string"?t:void 0}function hs(t){if(!de(t)||!Q(t.cachedAt))return;let e;if(de(t.profile)){let{id:i,createdAt:r,value:o}=t.profile;if(typeof i=="string"&&Q(r)&&de(o)){let s={};for(let a of["name","picture","nip05","lud16","lud06"]){let l=fs(o[a]);l!==void 0&&(s[a]=l)}e={id:i,createdAt:r,value:s}}}let n;if(de(t.list)){let{id:i,createdAt:r,tags:o}=t.list;if(typeof i=="string"&&Q(r)&&Array.isArray(o)){let s=o.filter(a=>Array.isArray(a)&&a[0]==="r"&&a.every(l=>typeof l=="string"));n={id:i,createdAt:r,tags:s}}}if(!(!e&&!n))return{...e?{profile:e}:{},...n?{list:n}:{},...typeof t.thorough=="boolean"?{thorough:t.thorough}:{},cachedAt:t.cachedAt}}function us(t){if(!de(t)||!Q(t.cachedAt)||!de(t.provider))return;let{label:e,lnurl:n,callback:i,nostrPubkey:r,minMsats:o,maxMsats:s,commentAllowed:a,metadataHash:l}=t.provider;if(typeof e!="string"||typeof n!="string"||!ds(i)||typeof r!="string"||!Un.test(r)||!Q(o)||!Q(a))return;let c=s===null?1/0:Q(s)?s:void 0;if(!(c===void 0||c<=0))return{provider:{label:e,lnurl:n,callback:i,nostrPubkey:r.toLowerCase(),minMsats:o,maxMsats:c,commentAllowed:a,...typeof l=="string"?{metadataHash:l}:{}},cachedAt:t.cachedAt}}function cr(t){if(!de(t))return;let{id:e,createdAt:n,signer:i,recipient:r,sender:o,comment:s,msats:a,invoice:l,zappedEventId:c,zappedAddress:d}=t;if(!(typeof e!="string"||!Q(n)||typeof i!="string"||typeof s!="string"||!Q(a)||a<=0||typeof l!="string")&&!(r!==void 0&&typeof r!="string")&&!(o!==void 0&&typeof o!="string")&&!(c!==void 0&&typeof c!="string")&&!(d!==void 0&&typeof d!="string"))return{id:e,createdAt:n,signer:i,...r!==void 0?{recipient:r}:{},...o!==void 0?{sender:o}:{},comment:s,msats:a,invoice:l,...c!==void 0?{zappedEventId:c}:{},...d!==void 0?{zappedAddress:d}:{}}}function ps(t){if(!de(t))return;let{pubkey:e,signer:n}=t;if(!(typeof e!="string"||!Un.test(e))&&!(typeof n!="string"||!Un.test(n)))return{pubkey:e,signer:n}}function gs(t){if(!de(t)||!Q(t.cachedAt)||typeof t.isDone!="boolean"||!Array.isArray(t.receipts)||!Array.isArray(t.relays))return;let e=t.relays.filter(o=>typeof o=="string"),n=t.receipts.map(cr).filter(o=>o!==void 0);if(n.length!==t.receipts.length||t.until!==void 0&&!Q(t.until)||t.recipient!==void 0&&typeof t.recipient!="string")return;let i=Array.isArray(t.shown)?t.shown.map(cr).filter(o=>o!==void 0):[],r=ps(t.payee);return{receipts:n,...r?{payee:r}:{},...i.length>0?{shown:i}:{},isDone:t.isDone,...t.until!==void 0?{until:t.until}:{},relays:e,...t.isPartial===!0?{isPartial:!0}:{},...t.recipient!==void 0?{recipient:t.recipient}:{},cachedAt:t.cachedAt}}function ms(t){if(!de(t)||!Q(t.cachedAt))return;let{text:e,url:n,id:i,createdAt:r}=t;if(!(typeof e!="string"||typeof n!="string"||typeof i!="string"||!Q(r)))return{text:e,url:n,id:i,createdAt:r,cachedAt:t.cachedAt}}function lr(t,e,n){return t&e^~t&n}function dr(t,e,n){return t&e^t&n^e&n}var Pt=class{blockLen;outputLen;padOffset;isLE;buffer;view;finished=!1;length=0;pos=0;destroyed=!1;constructor(e,n,i,r){this.blockLen=e,this.outputLen=n,this.padOffset=i,this.isLE=r,this.buffer=new Uint8Array(e),this.view=Et(this.buffer)}update(e){En(this),Z(e);let{view:n,buffer:i,blockLen:r}=this,o=e.length;for(let s=0;s<o;){let a=Math.min(r-this.pos,o-s);if(a===r){let l=Et(e);for(;r<=o-s;s+=r)this.process(l,s);continue}i.set(e.subarray(s,s+a),this.pos),this.pos+=a,s+=a,this.pos===r&&(this.process(n,0),this.pos=0)}return this.length+=e.length,this.roundClean(),this}digestInto(e){En(this),Zi(e,this),this.finished=!0;let{buffer:n,view:i,blockLen:r,isLE:o}=this,{pos:s}=this;n[s++]=128,st(this.buffer.subarray(s)),this.padOffset>r-s&&(this.process(i,0),s=0);for(let f=s;f<r;f++)n[f]=0;i.setBigUint64(r-8,BigInt(this.length*8),o),this.process(i,0);let a=Et(e),l=this.outputLen;if(l%4)throw new Error("_sha2: outputLen must be aligned to 32bit");let c=l/4,d=this.get();if(c>d.length)throw new Error("_sha2: outputLen bigger than state");for(let f=0;f<c;f++)a.setUint32(4*f,d[f],o)}digest(){let{buffer:e,outputLen:n}=this;this.digestInto(e);let i=e.slice(0,n);return this.destroy(),i}_cloneInto(e){e||=new this.constructor,e.set(...this.get());let{blockLen:n,buffer:i,length:r,finished:o,destroyed:s,pos:a}=this;return e.destroyed=s,e.finished=o,e.length=r,e.pos=a,r%n&&e.buffer.set(i),e}clone(){return this._cloneInto()}},me=Uint32Array.from([1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]);var ys=Uint32Array.from([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]),Ae=new Uint32Array(64),Fn=class extends Pt{constructor(e){super(64,e,8,!1)}get(){let{A:e,B:n,C:i,D:r,E:o,F:s,G:a,H:l}=this;return[e,n,i,r,o,s,a,l]}set(e,n,i,r,o,s,a,l){this.A=e|0,this.B=n|0,this.C=i|0,this.D=r|0,this.E=o|0,this.F=s|0,this.G=a|0,this.H=l|0}process(e,n){for(let f=0;f<16;f++,n+=4)Ae[f]=e.getUint32(n,!1);for(let f=16;f<64;f++){let u=Ae[f-15],p=Ae[f-2],g=le(u,7)^le(u,18)^u>>>3,m=le(p,17)^le(p,19)^p>>>10;Ae[f]=m+Ae[f-7]+g+Ae[f-16]|0}let{A:i,B:r,C:o,D:s,E:a,F:l,G:c,H:d}=this;for(let f=0;f<64;f++){let u=le(a,6)^le(a,11)^le(a,25),p=d+u+lr(a,l,c)+ys[f]+Ae[f]|0,m=(le(i,2)^le(i,13)^le(i,22))+dr(i,r,o)|0;d=c,c=l,l=a,a=s+p|0,s=o,o=r,r=i,i=p+m|0}i=i+this.A|0,r=r+this.B|0,o=o+this.C|0,s=s+this.D|0,a=a+this.E|0,l=l+this.F|0,c=c+this.G|0,d=d+this.H|0,this.set(i,r,o,s,a,l,c,d)}roundClean(){st(Ae)}destroy(){this.set(0,0,0,0,0,0,0,0),st(this.buffer)}},Vn=class extends Fn{A=me[0]|0;B=me[1]|0;C=me[2]|0;D=me[3]|0;E=me[4]|0;F=me[5]|0;G=me[6]|0;H=me[7]|0;constructor(){super(32)}};var Ce=zi(()=>new Vn,qi(1));var jn=BigInt(0),Wn=BigInt(1);function Kn(t,e=""){if(typeof t!="boolean"){let n=e&&`"${e}" `;throw new Error(n+"expected boolean, got type="+typeof t)}return t}function bs(t){if(typeof t=="bigint"){if(!xs(t))throw new Error("positive bigint expected, got "+t)}else Ze(t);return t}function fr(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);return t===""?jn:BigInt("0x"+t)}function Ve(t){return fr(H(t))}function Gn(t){return fr(H(ws(Z(t)).reverse()))}function _t(t,e){Ze(e),t=bs(t);let n=$(t.toString(16).padStart(e*2,"0"));if(n.length!==e)throw new Error("number too large");return n}function Yn(t,e){return _t(t,e).reverse()}function ws(t){return Uint8Array.from(t)}function hr(t){return Uint8Array.from(t,(e,n)=>{let i=e.charCodeAt(0);if(e.length!==1||i>127)throw new Error(`string contains non-ASCII character "${t[n]}" with code ${i} at position ${n}`);return i})}var xs=t=>typeof t=="bigint"&&jn<=t;function Xn(t){let e;for(e=0;t>jn;t>>=Wn,e+=1);return e}var It=t=>(Wn<<BigInt(t))-Wn;function Nt(t,e={},n={}){if(!t||typeof t!="object")throw new Error("expected valid options object");function i(o,s,a){let l=t[o];if(a&&l===void 0)return;let c=typeof l;if(c!==s||l===null)throw new Error(`param "${o}" is invalid: expected ${s}, got ${c}`)}let r=(o,s)=>Object.entries(o).forEach(([a,l])=>i(a,l,s));r(e,!1),r(n,!0)}function Jn(t){let e=new WeakMap;return(n,...i)=>{let r=e.get(n);if(r!==void 0)return r;let o=t(n,...i);return e.set(n,o),o}}var Y=BigInt(0),V=BigInt(1),Pe=BigInt(2),gr=BigInt(3),mr=BigInt(4),yr=BigInt(5),vs=BigInt(7),br=BigInt(8),Es=BigInt(9),wr=BigInt(16);function fe(t,e){let n=t%e;return n>=Y?n:e+n}function te(t,e,n){let i=t;for(;e-- >Y;)i*=i,i%=n;return i}function ur(t,e){if(t===Y)throw new Error("invert: expected non-zero number");if(e<=Y)throw new Error("invert: expected positive modulus, got "+e);let n=fe(t,e),i=e,r=Y,o=V,s=V,a=Y;for(;n!==Y;){let c=i/n,d=i%n,f=r-s*c,u=o-a*c;i=n,n=d,r=s,o=a,s=f,a=u}if(i!==V)throw new Error("invert: does not exist");return fe(r,e)}function ei(t,e,n){if(!t.eql(t.sqr(e),n))throw new Error("Cannot find square root")}function xr(t,e){let n=(t.ORDER+V)/mr,i=t.pow(e,n);return ei(t,i,e),i}function As(t,e){let n=(t.ORDER-yr)/br,i=t.mul(e,Pe),r=t.pow(i,n),o=t.mul(e,r),s=t.mul(t.mul(o,Pe),r),a=t.mul(o,t.sub(s,t.ONE));return ei(t,a,e),a}function Ss(t){let e=We(t),n=vr(t),i=n(e,e.neg(e.ONE)),r=n(e,i),o=n(e,e.neg(i)),s=(t+vs)/wr;return(a,l)=>{let c=a.pow(l,s),d=a.mul(c,i),f=a.mul(c,r),u=a.mul(c,o),p=a.eql(a.sqr(d),l),g=a.eql(a.sqr(f),l);c=a.cmov(c,d,p),d=a.cmov(u,f,g);let m=a.eql(a.sqr(d),l),w=a.cmov(c,d,m);return ei(a,w,l),w}}function vr(t){if(t<gr)throw new Error("sqrt is not defined for small field");let e=t-V,n=0;for(;e%Pe===Y;)e/=Pe,n++;let i=Pe,r=We(t);for(;pr(r,i)===1;)if(i++>1e3)throw new Error("Cannot find square root: probably non-prime P");if(n===1)return xr;let o=r.pow(i,e),s=(e+V)/Pe;return function(l,c){if(l.is0(c))return c;if(pr(l,c)!==1)throw new Error("Cannot find square root");let d=n,f=l.mul(l.ONE,o),u=l.pow(c,e),p=l.pow(c,s);for(;!l.eql(u,l.ONE);){if(l.is0(u))return l.ZERO;let g=1,m=l.sqr(u);for(;!l.eql(m,l.ONE);)if(g++,m=l.sqr(m),g===d)throw new Error("Cannot find square root");let w=V<<BigInt(d-g-1),v=l.pow(f,w);d=g,f=l.sqr(v),u=l.mul(u,f),p=l.mul(p,v)}return p}}function Ts(t){return t%mr===gr?xr:t%br===yr?As:t%wr===Es?Ss(t):vr(t)}var ks=["create","isValid","is0","neg","inv","sqrt","sqr","eql","add","sub","mul","pow","div","addN","subN","mulN","sqrN"];function Er(t){let e={ORDER:"bigint",BYTES:"number",BITS:"number"},n=ks.reduce((i,r)=>(i[r]="function",i),e);return Nt(t,n),t}function Rs(t,e,n){if(n<Y)throw new Error("invalid exponent, negatives unsupported");if(n===Y)return t.ONE;if(n===V)return e;let i=t.ONE,r=e;for(;n>Y;)n&V&&(i=t.mul(i,r)),r=t.sqr(r),n>>=V;return i}function ti(t,e,n=!1){let i=new Array(e.length).fill(n?t.ZERO:void 0),r=e.reduce((s,a,l)=>t.is0(a)?s:(i[l]=s,t.mul(s,a)),t.ONE),o=t.inv(r);return e.reduceRight((s,a,l)=>t.is0(a)?s:(i[l]=t.mul(s,i[l]),t.mul(s,a)),o),i}function pr(t,e){let n=(t.ORDER-V)/Pe,i=t.pow(e,n),r=t.eql(i,t.ONE),o=t.eql(i,t.ZERO),s=t.eql(i,t.neg(t.ONE));if(!r&&!o&&!s)throw new Error("invalid Legendre symbol result");return r?1:o?0:-1}function Ls(t,e){e!==void 0&&Ze(e);let n=e!==void 0?e:t.toString(2).length,i=Math.ceil(n/8);return{nBitLength:n,nByteLength:i}}var Qn=class{ORDER;BITS;BYTES;isLE;ZERO=Y;ONE=V;_lengths;_sqrt;_mod;constructor(e,n={}){if(e<=Y)throw new Error("invalid field: expected ORDER > 0, got "+e);let i;this.isLE=!1,n!=null&&typeof n=="object"&&(typeof n.BITS=="number"&&(i=n.BITS),typeof n.sqrt=="function"&&(this.sqrt=n.sqrt),typeof n.isLE=="boolean"&&(this.isLE=n.isLE),n.allowedLengths&&(this._lengths=n.allowedLengths?.slice()),typeof n.modFromBytes=="boolean"&&(this._mod=n.modFromBytes));let{nBitLength:r,nByteLength:o}=Ls(e,i);if(o>2048)throw new Error("invalid field: expected ORDER of <= 2048 bytes");this.ORDER=e,this.BITS=r,this.BYTES=o,this._sqrt=void 0,Object.preventExtensions(this)}create(e){return fe(e,this.ORDER)}isValid(e){if(typeof e!="bigint")throw new Error("invalid field element: expected bigint, got "+typeof e);return Y<=e&&e<this.ORDER}is0(e){return e===Y}isValidNot0(e){return!this.is0(e)&&this.isValid(e)}isOdd(e){return(e&V)===V}neg(e){return fe(-e,this.ORDER)}eql(e,n){return e===n}sqr(e){return fe(e*e,this.ORDER)}add(e,n){return fe(e+n,this.ORDER)}sub(e,n){return fe(e-n,this.ORDER)}mul(e,n){return fe(e*n,this.ORDER)}pow(e,n){return Rs(this,e,n)}div(e,n){return fe(e*ur(n,this.ORDER),this.ORDER)}sqrN(e){return e*e}addN(e,n){return e+n}subN(e,n){return e-n}mulN(e,n){return e*n}inv(e){return ur(e,this.ORDER)}sqrt(e){return this._sqrt||(this._sqrt=Ts(this.ORDER)),this._sqrt(this,e)}toBytes(e){return this.isLE?Yn(e,this.BYTES):_t(e,this.BYTES)}fromBytes(e,n=!1){Z(e);let{_lengths:i,BYTES:r,isLE:o,ORDER:s,_mod:a}=this;if(i){if(!i.includes(e.length)||e.length>r)throw new Error("Field.fromBytes: expected "+i+" bytes, got "+e.length);let c=new Uint8Array(r);c.set(e,o?0:c.length-e.length),e=c}if(e.length!==r)throw new Error("Field.fromBytes: expected "+r+" bytes, got "+e.length);let l=o?Gn(e):Ve(e);if(a&&(l=fe(l,s)),!n&&!this.isValid(l))throw new Error("invalid field element: outside of range 0..ORDER");return l}invertBatch(e){return ti(this,e)}cmov(e,n,i){return i?n:e}};function We(t,e={}){return new Qn(t,e)}function Ar(t){if(typeof t!="bigint")throw new Error("field order must be bigint");let e=t.toString(2).length;return Math.ceil(e/8)}function Cs(t){let e=Ar(t);return e+Math.ceil(e/2)}function Sr(t,e,n=!1){Z(t);let i=t.length,r=Ar(e),o=Cs(e);if(i<16||i<o||i>1024)throw new Error("expected "+o+"-1024 bytes of input, got "+i);let s=n?Gn(t):Ve(t),a=fe(s,e-V)+V;return n?Yn(a,r):_t(a,r)}var je=BigInt(0),_e=BigInt(1);function dt(t,e){let n=e.negate();return t?n:e}function oi(t,e){let n=ti(t.Fp,e.map(i=>i.Z));return e.map((i,r)=>t.fromAffine(i.toAffine(n[r])))}function Lr(t,e){if(!Number.isSafeInteger(t)||t<=0||t>e)throw new Error("invalid window size, expected [1.."+e+"], got W="+t)}function ni(t,e){Lr(t,e);let n=Math.ceil(e/t)+1,i=2**(t-1),r=2**t,o=It(t),s=BigInt(t);return{windows:n,windowSize:i,mask:o,maxNumber:r,shiftBy:s}}function Tr(t,e,n){let{windowSize:i,mask:r,maxNumber:o,shiftBy:s}=n,a=Number(t&r),l=t>>s;a>i&&(a-=o,l+=_e);let c=e*i,d=c+Math.abs(a)-1,f=a===0,u=a<0,p=e%2!==0;return{nextN:l,offset:d,isZero:f,isNeg:u,isNegF:p,offsetF:c}}var ii=new WeakMap,Cr=new WeakMap;function ri(t){return Cr.get(t)||1}function kr(t){if(t!==je)throw new Error("invalid wNAF")}var Mt=class{BASE;ZERO;Fn;bits;constructor(e,n){this.BASE=e.BASE,this.ZERO=e.ZERO,this.Fn=e.Fn,this.bits=n}_unsafeLadder(e,n,i=this.ZERO){let r=e;for(;n>je;)n&_e&&(i=i.add(r)),r=r.double(),n>>=_e;return i}precomputeWindow(e,n){let{windows:i,windowSize:r}=ni(n,this.bits),o=[],s=e,a=s;for(let l=0;l<i;l++){a=s,o.push(a);for(let c=1;c<r;c++)a=a.add(s),o.push(a);s=a.double()}return o}wNAF(e,n,i){if(!this.Fn.isValid(i))throw new Error("invalid scalar");let r=this.ZERO,o=this.BASE,s=ni(e,this.bits);for(let a=0;a<s.windows;a++){let{nextN:l,offset:c,isZero:d,isNeg:f,isNegF:u,offsetF:p}=Tr(i,a,s);i=l,d?o=o.add(dt(u,n[p])):r=r.add(dt(f,n[c]))}return kr(i),{p:r,f:o}}wNAFUnsafe(e,n,i,r=this.ZERO){let o=ni(e,this.bits);for(let s=0;s<o.windows&&i!==je;s++){let{nextN:a,offset:l,isZero:c,isNeg:d}=Tr(i,s,o);if(i=a,!c){let f=n[l];r=r.add(d?f.negate():f)}}return kr(i),r}getPrecomputes(e,n,i){let r=ii.get(n);return r||(r=this.precomputeWindow(n,e),e!==1&&(typeof i=="function"&&(r=i(r)),ii.set(n,r))),r}cached(e,n,i){let r=ri(e);return this.wNAF(r,this.getPrecomputes(r,e,i),n)}unsafe(e,n,i,r){let o=ri(e);return o===1?this._unsafeLadder(e,n,r):this.wNAFUnsafe(o,this.getPrecomputes(o,e,i),n,r)}createCache(e,n){Lr(n,this.bits),Cr.set(e,n),ii.delete(e)}hasCache(e){return ri(e)!==1}};function Pr(t,e,n,i){let r=e,o=t.ZERO,s=t.ZERO;for(;n>je||i>je;)n&_e&&(o=o.add(r)),i&_e&&(s=s.add(r)),r=r.double(),n>>=_e,i>>=_e;return{p1:o,p2:s}}function Rr(t,e,n){if(e){if(e.ORDER!==t)throw new Error("Field.ORDER must match order: Fp == p, Fn == n");return Er(e),e}else return We(t,{isLE:n})}function _r(t,e,n={},i){if(i===void 0&&(i=t==="edwards"),!e||typeof e!="object")throw new Error(`expected valid ${t} CURVE object`);for(let l of["p","n","h"]){let c=e[l];if(!(typeof c=="bigint"&&c>je))throw new Error(`CURVE.${l} must be positive bigint`)}let r=Rr(e.p,n.Fp,i),o=Rr(e.n,n.Fn,i),a=["Gx","Gy","a",t==="weierstrass"?"b":"d"];for(let l of a)if(!r.isValid(e[l]))throw new Error(`CURVE.${l} must be valid field element of CURVE.Fp`);return e=Object.freeze(Object.assign({},e)),{CURVE:e,Fp:r,Fn:o}}function si(t,e){return function(i){let r=t(i);return{secretKey:r,publicKey:e(r)}}}var Ir=(t,e)=>(t+(t>=0?e:-e)/_s)/e;function Ps(t,e,n){let[[i,r],[o,s]]=e,a=Ir(s*t,n),l=Ir(-r*t,n),c=t-a*i-l*o,d=-a*r-l*s,f=c<ft,u=d<ft;f&&(c=-c),u&&(d=-d);let p=It(Math.ceil(Xn(n)/2))+Ot;if(c<ft||c>=p||d<ft||d>=p)throw new Error("splitScalar (endomorphism): failed, k="+t);return{k1neg:f,k1:c,k2neg:u,k2:d}}var ft=BigInt(0),Ot=BigInt(1),_s=BigInt(2),Bt=BigInt(3),Is=BigInt(4);function Nr(t,e={}){let n=_r("weierstrass",t,e),{Fp:i,Fn:r}=n,o=n.CURVE,{h:s,n:a}=o;Nt(e,{},{allowInfinityPoint:"boolean",clearCofactor:"function",isTorsionFree:"function",fromBytes:"function",toBytes:"function",endo:"object"});let{endo:l}=e;if(l&&(!i.is0(o.a)||typeof l.beta!="bigint"||!Array.isArray(l.basises)))throw new Error('invalid endo: expected "beta": bigint and "basises": array');let c=Ms(i,r);function d(){if(!i.isOdd)throw new Error("compression is not supported: Field does not have .isOdd()")}function f(C,y,x){let{x:S,y:T}=y.toAffine(),M=i.toBytes(S);if(Kn(x,"isCompressed"),x){d();let L=!i.isOdd(T);return ue(Ns(L),M)}else return ue(Uint8Array.of(4),M,i.toBytes(T))}function u(C){Z(C,void 0,"Point");let{publicKey:y,publicKeyUncompressed:x}=c,S=C.length,T=C[0],M=C.subarray(1);if(S===y&&(T===2||T===3)){let L=i.fromBytes(M);if(!i.isValid(L))throw new Error("bad point: is not on curve, wrong x");let k=m(L),A;try{A=i.sqrt(k)}catch(ie){let z=ie instanceof Error?": "+ie.message:"";throw new Error("bad point: is not on curve, sqrt error"+z)}d();let R=i.isOdd(A);return(T&1)===1!==R&&(A=i.neg(A)),{x:L,y:A}}else if(S===x&&T===4){let L=i.BYTES,k=i.fromBytes(M.subarray(0,L)),A=i.fromBytes(M.subarray(L,L*2));if(!w(k,A))throw new Error("bad point: is not on curve");return{x:k,y:A}}else throw new Error(`bad point: got length ${S}, expected compressed=${y} or uncompressed=${x}`)}let p=e.toBytes||f,g=e.fromBytes||u;function m(C){let y=i.sqr(C),x=i.mul(y,C);return i.add(i.add(x,i.mul(C,o.a)),o.b)}function w(C,y){let x=i.sqr(y),S=m(C);return i.eql(x,S)}if(!w(o.Gx,o.Gy))throw new Error("bad curve params: generator point");let v=i.mul(i.pow(o.a,Bt),Is),_=i.mul(i.sqr(o.b),BigInt(27));if(i.is0(i.add(v,_)))throw new Error("bad curve params: a or b");function O(C,y,x=!1){if(!i.isValid(y)||x&&i.is0(y))throw new Error(`bad point coordinate ${C}`);return y}function j(C){if(!(C instanceof b))throw new Error("Weierstrass Point expected")}function E(C){if(!l||!l.basises)throw new Error("no endo");return Ps(C,l.basises,r.ORDER)}let K=Jn((C,y)=>{let{X:x,Y:S,Z:T}=C;if(i.eql(T,i.ONE))return{x,y:S};let M=C.is0();y==null&&(y=M?i.ONE:i.inv(T));let L=i.mul(x,y),k=i.mul(S,y),A=i.mul(T,y);if(M)return{x:i.ZERO,y:i.ZERO};if(!i.eql(A,i.ONE))throw new Error("invZ was invalid");return{x:L,y:k}}),I=Jn(C=>{if(C.is0()){if(e.allowInfinityPoint&&!i.is0(C.Y))return;throw new Error("bad point: ZERO")}let{x:y,y:x}=C.toAffine();if(!i.isValid(y)||!i.isValid(x))throw new Error("bad point: x or y not field elements");if(!w(y,x))throw new Error("bad point: equation left != right");if(!C.isTorsionFree())throw new Error("bad point: not in prime-order subgroup");return!0});function U(C,y,x,S,T){return x=new b(i.mul(x.X,C),x.Y,x.Z),y=dt(S,y),x=dt(T,x),y.add(x)}class b{static BASE=new b(o.Gx,o.Gy,i.ONE);static ZERO=new b(i.ZERO,i.ONE,i.ZERO);static Fp=i;static Fn=r;X;Y;Z;constructor(y,x,S){this.X=O("x",y),this.Y=O("y",x,!0),this.Z=O("z",S),Object.freeze(this)}static CURVE(){return o}static fromAffine(y){let{x,y:S}=y||{};if(!y||!i.isValid(x)||!i.isValid(S))throw new Error("invalid affine point");if(y instanceof b)throw new Error("projective point not allowed");return i.is0(x)&&i.is0(S)?b.ZERO:new b(x,S,i.ONE)}static fromBytes(y){let x=b.fromAffine(g(Z(y,void 0,"point")));return x.assertValidity(),x}static fromHex(y){return b.fromBytes($(y))}get x(){return this.toAffine().x}get y(){return this.toAffine().y}precompute(y=8,x=!0){return F.createCache(this,y),x||this.multiply(Bt),this}assertValidity(){I(this)}hasEvenY(){let{y}=this.toAffine();if(!i.isOdd)throw new Error("Field doesn't support isOdd");return!i.isOdd(y)}equals(y){j(y);let{X:x,Y:S,Z:T}=this,{X:M,Y:L,Z:k}=y,A=i.eql(i.mul(x,k),i.mul(M,T)),R=i.eql(i.mul(S,k),i.mul(L,T));return A&&R}negate(){return new b(this.X,i.neg(this.Y),this.Z)}double(){let{a:y,b:x}=o,S=i.mul(x,Bt),{X:T,Y:M,Z:L}=this,k=i.ZERO,A=i.ZERO,R=i.ZERO,N=i.mul(T,T),ie=i.mul(M,M),z=i.mul(L,L),B=i.mul(T,M);return B=i.add(B,B),R=i.mul(T,L),R=i.add(R,R),k=i.mul(y,R),A=i.mul(S,z),A=i.add(k,A),k=i.sub(ie,A),A=i.add(ie,A),A=i.mul(k,A),k=i.mul(B,k),R=i.mul(S,R),z=i.mul(y,z),B=i.sub(N,z),B=i.mul(y,B),B=i.add(B,R),R=i.add(N,N),N=i.add(R,N),N=i.add(N,z),N=i.mul(N,B),A=i.add(A,N),z=i.mul(M,L),z=i.add(z,z),N=i.mul(z,B),k=i.sub(k,N),R=i.mul(z,ie),R=i.add(R,R),R=i.add(R,R),new b(k,A,R)}add(y){j(y);let{X:x,Y:S,Z:T}=this,{X:M,Y:L,Z:k}=y,A=i.ZERO,R=i.ZERO,N=i.ZERO,ie=o.a,z=i.mul(o.b,Bt),B=i.mul(x,M),ae=i.mul(S,L),ce=i.mul(T,k),He=i.add(x,S),G=i.add(M,L);He=i.mul(He,G),G=i.add(B,ae),He=i.sub(He,G),G=i.add(x,T);let he=i.add(M,k);return G=i.mul(G,he),he=i.add(B,ce),G=i.sub(G,he),he=i.add(S,T),A=i.add(L,k),he=i.mul(he,A),A=i.add(ae,ce),he=i.sub(he,A),N=i.mul(ie,G),A=i.mul(z,ce),N=i.add(A,N),A=i.sub(ae,N),N=i.add(ae,N),R=i.mul(A,N),ae=i.add(B,B),ae=i.add(ae,B),ce=i.mul(ie,ce),G=i.mul(z,G),ae=i.add(ae,ce),ce=i.sub(B,ce),ce=i.mul(ie,ce),G=i.add(G,ce),B=i.mul(ae,G),R=i.add(R,B),B=i.mul(he,G),A=i.mul(He,A),A=i.sub(A,B),B=i.mul(He,ae),N=i.mul(he,N),N=i.add(N,B),new b(A,R,N)}subtract(y){return this.add(y.negate())}is0(){return this.equals(b.ZERO)}multiply(y){let{endo:x}=e;if(!r.isValidNot0(y))throw new Error("invalid scalar: out of range");let S,T,M=L=>F.cached(this,L,k=>oi(b,k));if(x){let{k1neg:L,k1:k,k2neg:A,k2:R}=E(y),{p:N,f:ie}=M(k),{p:z,f:B}=M(R);T=ie.add(B),S=U(x.beta,N,z,L,A)}else{let{p:L,f:k}=M(y);S=L,T=k}return oi(b,[S,T])[0]}multiplyUnsafe(y){let{endo:x}=e,S=this;if(!r.isValid(y))throw new Error("invalid scalar: out of range");if(y===ft||S.is0())return b.ZERO;if(y===Ot)return S;if(F.hasCache(this))return this.multiply(y);if(x){let{k1neg:T,k1:M,k2neg:L,k2:k}=E(y),{p1:A,p2:R}=Pr(b,S,M,k);return U(x.beta,A,R,T,L)}else return F.unsafe(S,y)}toAffine(y){return K(this,y)}isTorsionFree(){let{isTorsionFree:y}=e;return s===Ot?!0:y?y(b,this):F.unsafe(this,a).is0()}clearCofactor(){let{clearCofactor:y}=e;return s===Ot?this:y?y(b,this):this.multiplyUnsafe(s)}isSmallOrder(){return this.multiplyUnsafe(s).is0()}toBytes(y=!0){return Kn(y,"isCompressed"),this.assertValidity(),p(b,this,y)}toHex(y=!0){return H(this.toBytes(y))}toString(){return`<Point ${this.is0()?"ZERO":this.toHex()}>`}}let D=r.BITS,F=new Mt(b,e.endo?Math.ceil(D/2):D);return b.BASE.precompute(8),b}function Ns(t){return Uint8Array.of(t?2:3)}function Ms(t,e){return{secretKey:e.BYTES,publicKey:1+t.BYTES,publicKeyUncompressed:1+2*t.BYTES,publicKeyHasPrefix:!0,signature:2*e.BYTES}}var $t={p:BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"),n:BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141"),h:BigInt(1),a:BigInt(0),b:BigInt(7),Gx:BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"),Gy:BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8")},Bs={beta:BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),basises:[[BigInt("0x3086d221a7d46bcde86c90e49284eb15"),-BigInt("0xe4437ed6010e88286f547fa90abfe4c3")],[BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8"),BigInt("0x3086d221a7d46bcde86c90e49284eb15")]]},Os=BigInt(0),ai=BigInt(2);function Hs(t){let e=$t.p,n=BigInt(3),i=BigInt(6),r=BigInt(11),o=BigInt(22),s=BigInt(23),a=BigInt(44),l=BigInt(88),c=t*t*t%e,d=c*c*t%e,f=te(d,n,e)*d%e,u=te(f,n,e)*d%e,p=te(u,ai,e)*c%e,g=te(p,r,e)*p%e,m=te(g,o,e)*g%e,w=te(m,a,e)*m%e,v=te(w,l,e)*w%e,_=te(v,a,e)*m%e,O=te(_,n,e)*d%e,j=te(O,s,e)*g%e,E=te(j,i,e)*c%e,K=te(E,ai,e);if(!Ht.eql(Ht.sqr(K),t))throw new Error("Cannot find square root");return K}var Ht=We($t.p,{sqrt:Hs}),Ke=Nr($t,{Fp:Ht,endo:Bs});var Mr={};function Dt(t,...e){let n=Mr[t];if(n===void 0){let i=Ce(hr(t));n=ue(i,i),Mr[t]=n}return Ce(ue(n,...e))}var li=t=>t.toBytes(!0).slice(1),di=t=>t%ai===Os;function ci(t){let{Fn:e,BASE:n}=Ke,i=e.fromBytes(t),r=n.multiply(i);return{scalar:di(r.y)?i:e.neg(i),bytes:li(r)}}function Or(t){let e=Ht;if(!e.isValidNot0(t))throw new Error("invalid x: Fail if x \u2265 p");let n=e.create(t*t),i=e.create(n*t+BigInt(7)),r=e.sqrt(i);di(r)||(r=e.neg(r));let o=Ke.fromAffine({x:t,y:r});return o.assertValidity(),o}var ht=Ve;function Hr(...t){return Ke.Fn.create(ht(Dt("BIP0340/challenge",...t)))}function Br(t){return ci(t).bytes}function Ds(t,e,n=at(32)){let{Fn:i}=Ke,r=Z(t,void 0,"message"),{bytes:o,scalar:s}=ci(e),a=Z(n,32,"auxRand"),l=i.toBytes(s^ht(Dt("BIP0340/aux",a))),c=Dt("BIP0340/nonce",l,o,r),{bytes:d,scalar:f}=ci(c),u=Hr(d,o,r),p=new Uint8Array(64);if(p.set(d,0),p.set(i.toBytes(i.create(f+u*s)),32),!Dr(p,r,o))throw new Error("sign: Invalid signature produced");return p}function Dr(t,e,n){let{Fp:i,Fn:r,BASE:o}=Ke,s=Z(t,64,"signature"),a=Z(e,void 0,"message"),l=Z(n,32,"publicKey");try{let c=Or(ht(l)),d=ht(s.subarray(0,32));if(!i.isValidNot0(d))return!1;let f=ht(s.subarray(32,64));if(!r.isValidNot0(f))return!1;let u=Hr(r.toBytes(d),li(c),a),p=o.multiplyUnsafe(f).add(c.multiplyUnsafe(r.neg(u))),{x:g,y:m}=p.toAffine();return!(p.is0()||!di(m)||g!==d)}catch{return!1}}var se=(()=>{let n=(i=at(48))=>Sr(i,$t.n);return{keygen:si(n,Br),getPublicKey:Br,sign:Ds,verify:Dr,Point:Ke,utils:{randomSecretKey:n,taggedHash:Dt,lift_x:Or,pointToBytes:li},lengths:{secretKey:32,publicKey:32,publicKeyHasPrefix:!1,signature:64,seed:48}}})();var Gl=new TextDecoder("utf-8"),$s=new TextEncoder;function Zs(t){if(t.length!==64)return!1;for(let e=0;e<64;e++){let n=t.charCodeAt(e);if(isNaN(n)||n<48||n>102||n>57&&n<97)return!1}return!0}var Ge=Symbol("verified"),Us=t=>t instanceof Object;function zs(t){if(!Us(t)||typeof t.kind!="number"||typeof t.content!="string"||typeof t.created_at!="number"||typeof t.pubkey!="string"||!Zs(t.pubkey)||!Array.isArray(t.tags))return!1;for(let e=0;e<t.tags.length;e++){let n=t.tags[e];if(!Array.isArray(n))return!1;for(let i=0;i<n.length;i++)if(typeof n[i]!="string")return!1}return!0}var qs=class{generateSecretKey(){return se.utils.randomSecretKey()}getPublicKey(t){return H(se.getPublicKey(t))}finalizeEvent(t,e){let n=t;return n.pubkey=H(se.getPublicKey(e)),n.id=fi(n),n.sig=H(se.sign($(fi(n)),e)),n[Ge]=!0,n}verifyEvent(t){if(typeof t[Ge]=="boolean")return t[Ge];try{let e=fi(t);if(e!==t.id)return t[Ge]=!1,!1;let n=se.verify($(t.sig),$(e),$(t.pubkey));return t[Ge]=n,n}catch{return t[Ge]=!1,!1}}};function Fs(t){if(!zs(t))throw new Error("can't serialize event with wrong or missing properties");return JSON.stringify([0,t.pubkey,t.created_at,t.kind,t.tags,t.content])}function fi(t){let e=Ce($s.encode(Fs(t)));return H(e)}var Zt=new qs,$r=Zt.generateSecretKey,Xl=Zt.getPublicKey,Zr=Zt.finalizeEvent,Ie=Zt.verifyEvent;var Vs={titleTo:t=>`To ${t}`,close:"Close",back:"Back",zap:"Send a Zap",zapShort:"Zap",zapAmount:t=>`Send ${t} ${J(t)}`,received:"Received Zaps",seeReceived:"See received Zaps",openList:"Open the list of Zaps",loading:"Loading...",empty:["No Zaps yet!","Send the first Zap!"],more:"Show more",showing:t=>`Showing ${t} Zaps`,noneVerified:"No Zaps could be verified yet.",openUnverified:"See the unverified Zaps",unreachable:"Couldn't reach the relays.",retry:"Try again",anonymousSender:"anonymous",nameless:"nameless",unverified:"unverified",unverifiedHint:"This can't be shown to have reached the recipient. It may be for somebody else, from an unfamiliar wallet, or fake.",openPost:"Open the zapped post",sendTo:"To",you:"You",preview:"This is how it will look",extensionAccount:"Extension account",showName:"Show my name",logIn:"Log in to show my name",change:"Change",changeAccount:"Change the account",amount:"Amount in sats",pickAmount:"Pick an amount",comment:"Comment (optional)",anonymous:"Zap anonymously",publicNamed:"Anyone will be able to see your name, the amount and your comment.",publicAnonymous:"Your name won't be shown. Anyone will be able to see the amount and your comment.",approveInApp:"Approve it in your signer app",approveInNosskey:"Approve it in Nosskey",split:t=>`This post asks to split Zaps between ${t} people. This Zap will go to the author alone.`,doubts:{contact:"The relay names this account as its contact. That may not be where its operator wants to receive money, so check who it is first.",otherAdmin:"This Zap goes to somebody other than the administrator that the relay names. Check who it is first.",unknownAdmin:"It couldn't be checked whether this account runs the relay. Check who it is first."},checkingRecipient:"Checking the recipient...",confirmContact:"Zap this account",gettingInvoice:"Getting an invoice...",wholeSats:"Enter a whole number of sats.",range:(t,e)=>`The recipient's wallet accepts ${t} to ${e} sats.`,payment:"Payment",payTo:t=>`to ${t}`,waiting:"Waiting for the payment... If you have paid already, you can close this. Don't pay again.",copy:"Copy invoice",copied:"Copied!",copyFailed:"Couldn't copy",browserWallet:"Pay with the browser wallet",browserWalletFailed:"The browser wallet didn't pay. You can pay with the QR code instead.",wallet:"Lightning wallet",defaultWallet:"Default wallet",otherWallet:"Another wallet",openWallet:"Open wallet",sent:"Payment sent. Waiting for the Zap to arrive...",arrived:"Your Zap has arrived",errors:{noPost:"Couldn't find the post to zap on the relays.",noRecipient:"This page doesn't say who receives its Zaps, so there is nobody to zap.",relayUnreachable:"Couldn't read the relay's information, so there is nobody to zap.",noRelayContact:"The relay doesn't say whose it is, so there is nobody to zap.",noProfile:"Couldn't find the recipient's profile on the relays.",noAddress:"The recipient has no Lightning address, so they can't receive Zaps.",walletUnreachable:"Couldn't reach the recipient's Lightning wallet.",zapsUnsupported:"The recipient's wallet doesn't support Zaps.",walletInvalid:"The recipient's wallet sent an invalid answer.",walletRefused:"The recipient's wallet refused the request.",wrongAmount:"The recipient's wallet sent an invoice for a different amount, so it isn't shown.",notAZap:"The recipient's wallet returned a plain payment invoice instead of a Zap, so it isn't shown.",notSigned:"The Zap wasn't signed. Try again, or send it anonymously.",badSignature:"The signature that came back is invalid."},unknownError:"Something went wrong. Please try again."},Ws={titleTo:t=>`${t} \u3078\u306EZap`,close:"\u9589\u3058\u308B",back:"\u623B\u308B",zap:"Zap\u3092\u9001\u308B",zapShort:"Zap",zapAmount:t=>`${t} ${J(t)}\u3092\u9001\u308B`,received:"\u5C4A\u3044\u305FZap",seeReceived:"\u5C4A\u3044\u305FZap\u3092\u898B\u308B",openList:"Zap\u306E\u4E00\u89A7\u3092\u958B\u304F",loading:"\u8AAD\u307F\u8FBC\u307F\u4E2D...",empty:["\u307E\u3060Zap\u304C\u3042\u308A\u307E\u305B\u3093","\u6700\u521D\u306EZap\u3092\u9001\u308D\u3046\uFF01"],more:"\u3082\u3063\u3068\u898B\u308B",showing:t=>`${t}\u4EF6\u306EZap\u3092\u8868\u793A\u3057\u3066\u3044\u307E\u3059`,noneVerified:"\u78BA\u8A8D\u3067\u304D\u305FZap\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",openUnverified:"\u672A\u78BA\u8A8D\u306EZap\u3092\u898B\u308B",unreachable:"\u30EA\u30EC\u30FC\u306B\u3064\u306A\u304C\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",retry:"\u3082\u3046\u4E00\u5EA6\u8A66\u3059",anonymousSender:"\u533F\u540D",nameless:"\u540D\u524D\u306A\u3057",unverified:"\u672A\u78BA\u8A8D",unverifiedHint:"\u53D7\u53D6\u4EBA\u306B\u5C4A\u3044\u305F\u3068\u78BA\u8A8D\u3067\u304D\u307E\u305B\u3093\u3002\u5225\u306E\u4EBA\u306B\u5C4A\u3044\u305F\u3082\u306E\u3084\u3001\u77E5\u3089\u306A\u3044\u30A6\u30A9\u30EC\u30C3\u30C8\u306E\u3082\u306E\u3001\u507D\u306EZap\u306E\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\u3002",openPost:"Zap\u3055\u308C\u305F\u6295\u7A3F\u3092\u958B\u304F",sendTo:"\u9001\u308A\u5148",you:"\u3042\u306A\u305F",preview:"\u3053\u3046\u8868\u793A\u3055\u308C\u307E\u3059",extensionAccount:"\u62E1\u5F35\u6A5F\u80FD\u306E\u30A2\u30AB\u30A6\u30F3\u30C8",showName:"\u540D\u524D\u3092\u8868\u793A",logIn:"\u30ED\u30B0\u30A4\u30F3\u3057\u3066\u540D\u524D\u3092\u51FA\u3059",change:"\u5909\u66F4",changeAccount:"\u30A2\u30AB\u30A6\u30F3\u30C8\u3092\u5909\u66F4",amount:"\u91D1\u984D\uFF08sats\uFF09",pickAmount:"\u91D1\u984D\u3092\u9078\u3076",comment:"\u30B3\u30E1\u30F3\u30C8\uFF08\u4EFB\u610F\uFF09",anonymous:"\u533F\u540D\u3067\u9001\u308B",publicNamed:"\u3042\u306A\u305F\u306E\u540D\u524D\u3001\u91D1\u984D\u3001\u30B3\u30E1\u30F3\u30C8\u306F\u8AB0\u3067\u3082\u898B\u3089\u308C\u307E\u3059\u3002",publicAnonymous:"\u540D\u524D\u306F\u51FA\u307E\u305B\u3093\u3002\u91D1\u984D\u3068\u30B3\u30E1\u30F3\u30C8\u306F\u8AB0\u3067\u3082\u898B\u3089\u308C\u307E\u3059\u3002",approveInApp:"\u7F72\u540D\u30A2\u30D7\u30EA\u3067\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044",approveInNosskey:"Nosskey\u3067\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044",split:t=>`\u3053\u306E\u6295\u7A3F\u306FZap\u3092${t}\u4EBA\u3067\u5206\u3051\u308B\u8A2D\u5B9A\u3067\u3059\u304C\u3001\u3053\u306EZap\u306F\u6295\u7A3F\u8005\u3060\u3051\u306B\u5C4A\u304D\u307E\u3059\u3002`,doubts:{contact:"\u30EA\u30EC\u30FC\u304C\u9023\u7D61\u5148\u3068\u3057\u3066\u516C\u958B\u3057\u3066\u3044\u308B\u30A2\u30AB\u30A6\u30F3\u30C8\u3067\u3059\u3002\u904B\u55B6\u8005\u306E\u53D7\u53D6\u53E3\u3068\u306F\u9650\u3089\u306A\u3044\u306E\u3067\u3001\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002",otherAdmin:"\u3053\u306EZap\u306F\u3001\u30EA\u30EC\u30FC\u304C\u516C\u958B\u3057\u3066\u3044\u308B\u7BA1\u7406\u8005\u3068\u306F\u5225\u306E\u4EBA\u306B\u5C4A\u304D\u307E\u3059\u3002\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002",unknownAdmin:"\u3053\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304C\u30EA\u30EC\u30FC\u306E\u7BA1\u7406\u8005\u304B\u3069\u3046\u304B\u3092\u78BA\u304B\u3081\u3089\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002"},checkingRecipient:"\u53D7\u53D6\u4EBA\u3092\u78BA\u8A8D\u4E2D...",confirmContact:"\u3053\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u306B\u9001\u308B",gettingInvoice:"\u30A4\u30F3\u30DC\u30A4\u30B9\u3092\u53D6\u5F97\u4E2D...",wholeSats:"sats\u3092\u6574\u6570\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",range:(t,e)=>`\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304C\u53D7\u3051\u53D6\u308C\u308B\u306E\u306F${t}\u301C${e} sats\u3067\u3059\u3002`,payment:"\u652F\u6255\u3044",payTo:t=>`\u5B9B\u5148: ${t}`,waiting:"\u652F\u6255\u3044\u3092\u5F85\u3063\u3066\u3044\u307E\u3059... \u652F\u6255\u3044\u6E08\u307F\u306A\u3089\u9589\u3058\u3066\u304B\u307E\u3044\u307E\u305B\u3093\u3002\u3082\u3046\u4E00\u5EA6\u6255\u3046\u5FC5\u8981\u306F\u3042\u308A\u307E\u305B\u3093\u3002",copy:"\u30A4\u30F3\u30DC\u30A4\u30B9\u3092\u30B3\u30D4\u30FC",copied:"\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F",copyFailed:"\u30B3\u30D4\u30FC\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F",browserWallet:"\u30D6\u30E9\u30A6\u30B6\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3067\u6255\u3046",browserWalletFailed:"\u30D6\u30E9\u30A6\u30B6\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3067\u306F\u652F\u6255\u308F\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002QR\u30B3\u30FC\u30C9\u3067\u3082\u652F\u6255\u3048\u307E\u3059\u3002",wallet:"\u30E9\u30A4\u30C8\u30CB\u30F3\u30B0\u30A6\u30A9\u30EC\u30C3\u30C8",defaultWallet:"\u6A19\u6E96\u306E\u30A6\u30A9\u30EC\u30C3\u30C8",otherWallet:"\u307B\u304B\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3092\u9078\u3076",openWallet:"\u30A6\u30A9\u30EC\u30C3\u30C8\u3092\u958B\u304F",sent:"\u652F\u6255\u3044\u307E\u3057\u305F\u3002Zap\u304C\u5C4A\u304F\u306E\u3092\u5F85\u3063\u3066\u3044\u307E\u3059...",arrived:"Zap\u304C\u5C4A\u304D\u307E\u3057\u305F",errors:{noPost:"Zap\u3059\u308B\u6295\u7A3F\u304C\u30EA\u30EC\u30FC\u306B\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",noRecipient:"\u3053\u306E\u30DA\u30FC\u30B8\u306B\u306FZap\u306E\u53D7\u53D6\u4EBA\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u306A\u3044\u305F\u3081\u3001\u9001\u308A\u5148\u304C\u3042\u308A\u307E\u305B\u3093\u3002",relayUnreachable:"\u30EA\u30EC\u30FC\u306E\u60C5\u5831\u3092\u8AAD\u3081\u306A\u3044\u305F\u3081\u3001Zap\u306E\u9001\u308A\u5148\u304C\u5206\u304B\u308A\u307E\u305B\u3093\u3002",noRelayContact:"\u30EA\u30EC\u30FC\u304C\u7BA1\u7406\u8005\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u3092\u516C\u958B\u3057\u3066\u3044\u306A\u3044\u305F\u3081\u3001Zap\u306E\u9001\u308A\u5148\u304C\u3042\u308A\u307E\u305B\u3093\u3002",noProfile:"\u53D7\u53D6\u4EBA\u306E\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u304C\u30EA\u30EC\u30FC\u306B\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",noAddress:"\u53D7\u53D6\u4EBA\u304C\u30E9\u30A4\u30C8\u30CB\u30F3\u30B0\u30A2\u30C9\u30EC\u30B9\u3092\u8A2D\u5B9A\u3057\u3066\u3044\u306A\u3044\u305F\u3081\u3001Zap\u3092\u9001\u308C\u307E\u305B\u3093\u3002",walletUnreachable:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306B\u3064\u306A\u304C\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",zapsUnsupported:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306FZap\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u305B\u3093\u3002",walletInvalid:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304B\u3089\u6B63\u3057\u3044\u5FDC\u7B54\u304C\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",walletRefused:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306B\u65AD\u3089\u308C\u307E\u3057\u305F\u3002",wrongAmount:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304B\u3089\u9055\u3046\u91D1\u984D\u306E\u30A4\u30F3\u30DC\u30A4\u30B9\u304C\u5C4A\u3044\u305F\u305F\u3081\u3001\u8868\u793A\u3057\u307E\u305B\u3093\u3002",notAZap:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304CZap\u3067\u306F\u306A\u3044\u901A\u5E38\u306E\u30A4\u30F3\u30DC\u30A4\u30B9\u3092\u8FD4\u3057\u305F\u305F\u3081\u3001\u8868\u793A\u3057\u307E\u305B\u3093\u3002",notSigned:"\u7F72\u540D\u3055\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u8A66\u3059\u304B\u3001\u533F\u540D\u3067\u9001\u3063\u3066\u304F\u3060\u3055\u3044\u3002",badSignature:"\u6B63\u3057\u3044\u7F72\u540D\u304C\u8FD4\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002"},unknownError:"\u3046\u307E\u304F\u3044\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u8A66\u3057\u3066\u304F\u3060\u3055\u3044\u3002"},js={en:Vs,ja:Ws};function Ut(t){let e=t?[t]:navigator.languages;for(let n of e){let i=n.toLowerCase().split("-")[0];if(i==="ja"||i==="en")return i}return"en"}var Ye=t=>js[t];function ut(t,e){if(t.length<=e)return t;let n=[...t];return n.length>e?`${n.slice(0,e-1).join("")}\u2026`:t}var zt=(t,e,n)=>t.length>e?`${t.slice(0,e-n-1)}\u2026${t.slice(-n)}`:t;function Ne(t,e){if(!(t instanceof P))return e.unknownError;let n=e.errors[t.code];return t.detail?`${n} (${t.detail})`:n}var hi="be1d89794bf92de5dd64c1e60f6a2c70c140abac9932418fee30c5c637fe9479",Ur=new Set([hi,"79f00d3f5a19ec806189fcab03c1be4ff81d18ee4f653c88fac41fe03570f432","f81611363554b64306467234d7396ec88455707633f54738f6c4683535098cd3","f819a63879ab06d51eafe069a0417f49ef58b374254011ad7b5cadc1159fa63d","8fe53b37518e3dbe9bab26d912292001d8b882de9456b7b08b615f912dc8bf4a","8b7cd4981e30ed2dd6b5ef1f816763453b282b3e44f41ef2a3da77ff5ef8d141","abd32a8bc530142cc04a23f9c07239dbbc6664f4f7eeceb8092c0e3530f94e9d","beeb48407a6f087ea8f76dc384a5d88c67ced9bd9fb0cdba90930210df3d92e7","00e43ba66facdb5bd6abe821b049af419f7762090a6c575fa3ef3513da5850ee","8576fd19bfe693cba6f0aee33b8427334306846ec61b65e2d617209e1c021046","6538925ebfb661f418d8c7d074bee2e8afd778701dd89070c2da936d571e55c3"]);var P=class extends Error{code;detail;constructor(e,n){super(n?`${e}: ${n}`:e),this.code=e,this.detail=n}},Ks=/^[0-9a-f]{64}$/i,Gs=/^([a-z0-9._+-]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?)$/i,Ys=/(?:^|\.)(?:wallet|livingroom)ofsatoshi\.com$/i,qr=new Set;function Fr(t){if(qr.has(t.callback)||t.nostrPubkey.toLowerCase()===hi)return!0;try{return Ys.test(new URL(t.callback).hostname)}catch{return!1}}function Vr(t){qr.add(t.callback)}var Xs=90,Js=50,zr=t=>zt(t,Xs,Js);function gt(t){let e=t.lud16?.match(Gs);if(e){let[n,i,r]=e;return{url:`https://${r}/.well-known/lnurlp/${encodeURIComponent(i.toLowerCase())}`,label:zr(n)}}if(t.lud06)try{let{prefix:n,words:i}=oe.decode(t.lud06.toLowerCase(),2e3),r=new URL(new TextDecoder().decode(oe.fromWords(i)));if(n==="lnurl"&&r.protocol==="https:")return{url:r.href,label:zr(r.host)}}catch{}}var Qs=t=>oe.encode("lnurl",oe.toWords(new TextEncoder().encode(t)),2e3),qt=300*1e3,pt=new Map,Ft=new Map;function Wr(t,e){let n=Ft.get(t.url);if(n&&n.expiresAt>Date.now())return n.provider;let i=e?.getProvider(t.url,216e5);return i&&Ft.set(t.url,{provider:i,expiresAt:Date.now()+qt}),i}function jr(t,e={}){let{force:n=!1,cache:i}=e;if(!n){let s=pt.get(t.url);if(s&&s.expiresAt>Date.now())return s.provider;let a=i?.getProvider(t.url,216e5);if(a){let l=Promise.resolve(a),c=Date.now()+qt;return pt.set(t.url,{provider:l,expiresAt:c}),Ft.set(t.url,{provider:a,expiresAt:c}),l}}let r=ea(t),o=Date.now()+qt;return pt.set(t.url,{provider:r,expiresAt:o}),r.then(s=>{Ft.set(t.url,{provider:s,expiresAt:Date.now()+qt}),i?.setProvider(t.url,s)},()=>{pt.get(t.url)?.provider===r&&pt.delete(t.url)}),r}async function ea(t){let e=await Gr(t.url),{callback:n,allowsNostr:i,nostrPubkey:r,minSendable:o,maxSendable:s,commentAllowed:a,metadata:l}=e;if(i!==!0||typeof r!="string"||!Ks.test(r))throw new P("zapsUnsupported");if(typeof n!="string"||!oa(n))throw new P("walletInvalid");return{label:t.label,lnurl:Qs(t.url),callback:n,nostrPubkey:r.toLowerCase(),minMsats:Number(o)||1e3,maxMsats:Number(s)||1/0,commentAllowed:Number(a)||0,metadataHash:typeof l=="string"?await ia(l):void 0}}async function Kr(t,e,n){let i=new URL(t.callback);i.searchParams.set("amount",String(n)),i.searchParams.set("nostr",JSON.stringify(e)),i.searchParams.set("lnurl",t.lnurl);let r=e.content;r&&r.length<=t.commentAllowed&&i.searchParams.set("comment",r);let{pr:o}=await Gr(i.href);if(typeof o!="string")throw new P("walletInvalid");if(pi(o)!==n)throw new P("wrongAmount");if(t.metadataHash&&na(o)===t.metadataHash)throw new P("notAZap");return o}var ta=21e6*1e8*1e3;function pi(t){let e=ra(t);return e!==void 0&&e<=ta?e:void 0}function na(t){let e=t.toLowerCase();if(!e.includes("1"))return;let n=oe.decodeUnsafe(e,!1);if(!n||!/^ln(?:bc|tb|bcrt)/.test(n.prefix))return;let{words:i}=n,r=i.length-104;for(let o=7;o+3<=r;){let s=i[o],a=i[o+1]<<5|i[o+2],l=o+3;if(o=l+a,o>r)return;if(s===23&&a===52){let c=oe.fromWordsUnsafe(i.slice(l,o));return c?.length===32?Rn.encode(c):void 0}}}async function ia(t){let e=globalThis.crypto?.subtle;if(e)try{let n=await e.digest("SHA-256",new TextEncoder().encode(t));return Rn.encode(new Uint8Array(n))}catch{return}}function ra(t){let e=t.match(/^lnbc(\d+)([munp]?)1[02-9ac-hj-np-z]+$/i);if(!e)return;let n=BigInt(e[1]);switch(e[2].toLowerCase()){case"m":return Number(n*100000000n);case"u":return Number(n*100000n);case"n":return Number(n*100n);case"p":return n%10n===0n?Number(n/10n):void 0;default:return Number(n*100000000000n)}}function oa(t){try{return new URL(t).protocol==="https:"}catch{return!1}}async function Gr(t){let e;try{e=await(await fetch(t,{signal:AbortSignal.timeout(15e3),credentials:"omit"})).json()}catch{throw new P("walletUnreachable")}if(!e||typeof e!="object")throw new P("walletInvalid");let n=e;if(n.status==="ERROR")throw new P("walletRefused",typeof n.reason=="string"?n.reason.slice(0,200):void 0);return n}var W=(t,e)=>t.tags.find(n=>n[0]===e)?.[1];var sa=1440*60,Vt=({signer:t,recipient:e},n)=>e===n.pubkey&&(t===n.signer||Ur.has(t));function Yr(t){let{target:e,recipient:n,address:i=e.address,kind:r,msats:o,comment:s,relays:a,lnurl:l}=t,c=[["relays",...a],["amount",String(o)],["lnurl",l],["p",n]];return e.eventId&&c.push(["e",e.eventId]),i&&c.push(["a",i]),r!==void 0&&c.push(["k",String(r)]),{kind:9734,created_at:Math.floor(Date.now()/1e3),content:s,tags:c}}function Xr(t){return Zr({...t,tags:[...t.tags,["anon"]]},$r())}async function Jr(t,e,n){let i;try{i=await(e?e.signEvent(t,n):window.nostr?.signEvent(t))}catch{}if(!i||typeof i!="object")throw new P("notSigned");let{id:r,pubkey:o,created_at:s,kind:a,tags:l,content:c,sig:d}=i,f={id:r,pubkey:o,created_at:s,kind:a,tags:l,content:c,sig:d},u=!1;try{u=a===t.kind&&c===t.content&&JSON.stringify(l)===JSON.stringify(t.tags)&&Ie(f)}catch{}if(!u)throw new P("badSignature");if(e?.pubkey&&o!==e.pubkey)throw new P("notSigned");return f}function Qr(t,e){if(t.kind!==9735||t.created_at>Date.now()/1e3+sa)return;let n=W(t,"bolt11"),i=W(t,"description");if(!n||!i)return;let r=aa(i);if(!r)return;let o=pi(n),s=W(r,"amount");if(!o||s!==void 0&&Number(s)!==o)return;let a=W(r,"e"),l=W(r,"a"),c=l!==void 0&&(l===e.address||l===e.strictAddress);if(e.type==="profile"&&e.address===void 0&&W(r,"p")===e.pubkey||e.type==="event"&&a===e.eventId||c)return{id:t.id,createdAt:t.created_at,signer:t.pubkey,recipient:W(r,"p"),sender:r.tags.some(f=>f[0]==="anon")?void 0:r.pubkey,comment:r.content.trim(),msats:o,invoice:n.toLowerCase(),zappedEventId:a,zappedAddress:l}}function aa(t){let e=t.replace(/[\u0000-\u001f]/g,n=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`);for(let n of new Set([t,e]))try{let i=JSON.parse(n),r=typeof i=="string"?JSON.parse(i):i;if(r.kind===9734&&Ie(r))return r}catch{}}function eo(t){let e=t.tags.filter(i=>i[0]==="zap"&&/^[0-9a-f]{64}$/.test(i[1]??"")),n=e.some(i=>i[3]);return e.filter(i=>!n||Number(i[3])>0).map(i=>({pubkey:i[1],relay:i[2]||void 0}))}var gi=600,Xe=class{#t;#i;#n;#e;#r;#d;#a=new Set;#o=[];#l=new AbortController;#s=Math.floor(Date.now()/1e3);#c=1/0;#u=!1;#p;#y=!1;#g;constructor(e,n,i,r,o){if(this.#t=e,this.#i=n.then(s=>this.#n=s),this.#i.catch(()=>{}),this.#d=r,o){let s=[...o.receipts].sort((d,f)=>f.createdAt-d.createdAt);for(let d of s){if(this.#a.has(d.id))continue;let f=`${d.signer} ${d.invoice}`;this.#a.add(d.id),this.#a.add(f),this.#o.push(d)}let a=new Set(o.relays);this.#r={relays:a,until:o.until,isDone:o.isDone,readAt:o.cachedAt};let l=i.filter(d=>a.has(d)),c=i.filter(d=>!a.has(d));this.#e=[],l.length>0&&this.#e.push(this.#h(this.#r,l)),c.length>0||this.#e.length===0?this.#e.push({relays:c.length>0?c:i,hasAnswered:!1,isDone:!1}):this.#c=o.isDone?-1/0:o.until??1/0}else this.#e=[{relays:i,hasAnswered:!1,isDone:!1}]}#h({until:e,isDone:n,readAt:i},r){return{relays:r,until:e,isDone:n,readAt:i,complete:r,hasAnswered:!0}}get#b(){return this.#e.flatMap(({relays:e})=>e)}addRelays(e){let n=this.#b,i=e.filter(a=>!n.includes(a));if(i.length===0||this.#l.signal.aborted)return!1;let r=this.#r,o=r?i.filter(a=>r.relays.has(a)):[],s=r?i.filter(a=>!r.relays.has(a)):i;if(o.length>0&&r&&this.#e.push(this.#h(r,o)),s.length>0){let a={relays:s,hasAnswered:!1,isDone:!1};this.#e.push(a),this.#u&&this.#n&&this.#m(a,this.#n)}return this.#p&&this.listen(),s.length>0||o.length>0&&!r.isDone}snapshot(){let e=this.#e.filter(({hasAnswered:a})=>a);if(e.length===0)return;let n=[...this.#o].sort((a,l)=>l.createdAt-a.createdAt),i=[...new Set(e.flatMap(({complete:a=[]})=>a))],r={relays:i,isPartial:this.#b.some(a=>!i.includes(a)),cachedAt:Math.min(...e.map(({readAt:a=0})=>a))};if(n.length>20){let a=n.slice(0,20),l=this.#e.filter(({hasAnswered:d,isDone:f})=>d&&!f),c=Math.max(a[19].createdAt,...l.map(({until:d=1/0})=>d));return{receipts:a,isDone:!1,...Number.isFinite(c)?{until:c}:{},...r}}let o=this.#e.every(a=>a.isDone),s=o||!Number.isFinite(this.#c)?void 0:this.#c;return{receipts:n,isDone:o,...s!==void 0?{until:s}:{},...r}}async loadMore(){this.#u=!0;let e=await this.#i,n=({until:i=1/0})=>i;for(;;){let i=this.#e.filter(({isDone:c})=>!c);if(i.length===0)return"end";let r=Math.max(...i.map(n));if(r<this.#c)return this.#c=r,"more";let o=i.filter(c=>n(c)===r),s=c=>Promise.all(c.map(d=>d.loading??this.#m(d,e))),a=await s(o);if(this.#l.signal.aborted)return"end";let l=o.filter((c,d)=>!a[d]);if(l.length>0&&l.length===o.length){let c=await s(i.filter(u=>!o.includes(u))),d=l.some(({hasAnswered:u})=>u),f=this.#e.some(({hasAnswered:u})=>u);if(this.#l.signal.aborted)return"end";if(!c.some(Boolean)&&(d||!f))return"unreachable"}for(let c of l)c.isDone=!0,c.complete=[]}}#m(e,n){return e.loading=this.#f(e,n).finally(()=>e.loading=void 0),e.loading}async#f(e,{receiptFilter:n}){let{relays:i,until:r}=e,o=new Map,s=!1,a=Date.now(),l=[],c=!1,d,f=()=>{},u=new Promise(v=>f=()=>v(!0)),p=()=>{c&&o.size>=20&&f()},g=this.#t.collect(i,{...n,limit:20,until:r},v=>{o.set(v.id,v.created_at),s=this.#x(v)||s,p()},{timeoutMs:8e3,signal:this.#l.signal,onAnswer:v=>{l.push(v),d??=setTimeout(()=>{c=!0,p()},2e3)}}),m=await Promise.race([g,u]);if(clearTimeout(d),!m)return!1;if(e.hasAnswered=!0,e.readAt??=a,e.complete=e.complete?.filter(v=>l.includes(v))??[...l],o.size<20)return e.isDone=!0,!0;let w=[...o.values()].sort((v,_)=>_-v)[19];return e.until=s||w!==r?w:w-1,!0}#w(e){return this.#g?{kinds:[9735],"#p":[this.#g]}:e.receiptFilter}get isListening(){return this.#y}listen({reconnect:e=!1,since:n}={}){if(this.#l.signal.aborted)return;if(this.#y=!0,!this.#n){this.#i.then(()=>{this.#y&&this.listen({reconnect:e,since:n})}).catch(()=>{});return}this.#p?.(),e&&!this.#e.some(({loading:r})=>r)&&this.#t.disconnect(this.#b);let i=this.#w(this.#n);this.#p=this.#t.subscribe(this.#b,{...i,since:n??this.#s-gi},r=>this.#x(r))}expectFrom(e){if(e===this.#g)return;let n=this.#n,i=n&&this.#w(n);this.#g=e,!(this.#p&&la(i,this.#w(n)))&&this.listen()}stopListening(){this.#g=void 0,this.#y=!1,this.#p?.(),this.#p=void 0}close(){this.#l.abort(),this.stopListening()}#x(e){if(!this.#n||this.#l.signal.aborted||this.#a.has(e.id))return!1;this.#a.add(e.id);let n=Qr(e,this.#n);if(!n)return!0;let i=`${n.signer} ${n.invoice}`;return this.#a.has(i)||(this.#o.push(n),this.#d(n)),this.#a.add(i),!0}};function la(t,e){let n=i=>JSON.stringify(Object.entries(i).sort().map(([r,o])=>[r,Array.isArray(o)?[...o].sort():o]));return n(t)===n(e)}async function fa(t,e,n,i){return n.length===0||!await ha(t,e,n,i)?pe:n.some(r=>pe.includes(r))?n:[...n,pe[0]]}function ha(t,e,n,i){if(i.aborted)return Promise.resolve(!1);let r={kinds:[9735],"#p":[e],limit:1},o=new AbortController,s=()=>o.abort();return i.addEventListener("abort",s),new Promise(a=>{let l=n.map(async c=>{!await t.collect([c],r,()=>{},{timeoutMs:3e3,signal:o.signal})||o.signal.aborted||(a(!0),s())});Promise.all(l).then(()=>{i.removeEventListener("abort",s),a(!1)})})}var Wt=class{#t;#i;#n;#e;#r;#d=!1;constructor(e,n,i){this.#t=e,this.#i=i,this.#r=Promise.resolve(n),i.addEventListener("abort",()=>this.#e?.abort.abort())}setInbox(e,n){this.#n={recipient:e,relays:n},this.#a()}prepare(){this.#d=!0,this.#a()}reset(){this.#e?.abort.abort(),this.#e=void 0}async relays(){let e,n;do e=this.#r,n=await e;while(e!==this.#r);return n}#a(){if(!this.#d||!this.#n||this.#i.aborted)return;let{recipient:e,relays:n}=this.#n,i=[e,...n].join(" ");if(this.#e?.key===i)return;this.#e?.abort.abort();let r=new AbortController;this.#e={key:i,abort:r},this.#r=fa(this.#t,e,n,r.signal)}};var xd=typeof document>"u"?void 0:document.currentScript?.src,ua=0;async function to(){try{return await import("./login.js")}catch(t){throw ua++,t}}var Sd=new TextDecoder("utf-8"),pa=new TextEncoder;function Qe(t){try{t.indexOf("://")===-1&&(t="wss://"+t);let e=new URL(t);return e.protocol==="http:"?e.protocol="ws:":e.protocol==="https:"&&(e.protocol="wss:"),e.pathname=e.pathname.replace(/\/+/g,"/"),e.pathname.endsWith("/")&&(e.pathname=e.pathname.slice(0,-1)),(e.port==="80"&&e.protocol==="ws:"||e.port==="443"&&e.protocol==="wss:")&&(e.port=""),e.searchParams.sort(),e.hash="",e.toString()}catch{throw new Error(`Invalid URL: ${t}`)}}function ga(t){if(t.length!==64)return!1;for(let e=0;e<64;e++){let n=t.charCodeAt(e);if(isNaN(n)||n<48||n>102||n>57&&n<97)return!1}return!0}var Je=Symbol("verified"),ma=t=>t instanceof Object;function ya(t){if(!ma(t)||typeof t.kind!="number"||typeof t.content!="string"||typeof t.created_at!="number"||typeof t.pubkey!="string"||!ga(t.pubkey)||!Array.isArray(t.tags))return!1;for(let e=0;e<t.tags.length;e++){let n=t.tags[e];if(!Array.isArray(n))return!1;for(let i=0;i<n.length;i++)if(typeof n[i]!="string")return!1}return!0}var ba=class{generateSecretKey(){return se.utils.randomSecretKey()}getPublicKey(t){return H(se.getPublicKey(t))}finalizeEvent(t,e){let n=t;return n.pubkey=H(se.getPublicKey(e)),n.id=mi(n),n.sig=H(se.sign($(mi(n)),e)),n[Je]=!0,n}verifyEvent(t){if(typeof t[Je]=="boolean")return t[Je];try{let e=mi(t);if(e!==t.id)return t[Je]=!1,!1;let n=se.verify($(t.sig),$(e),$(t.pubkey));return t[Je]=n,n}catch{return t[Je]=!1,!1}}};function wa(t){if(!ya(t))throw new Error("can't serialize event with wrong or missing properties");return JSON.stringify([0,t.pubkey,t.created_at,t.kind,t.tags,t.content])}function mi(t){let e=Ce(pa.encode(wa(t)));return H(e)}var jt=new ba,kd=jt.generateSecretKey,Rd=jt.getPublicKey,Ld=jt.finalizeEvent,xa=jt.verifyEvent,va=22242;function Ea(t,e){if(t.ids&&t.ids.indexOf(e.id)===-1||t.kinds&&t.kinds.indexOf(e.kind)===-1||t.authors&&t.authors.indexOf(e.pubkey)===-1)return!1;for(let n in t)if(n[0]==="#"){let i=n.slice(1),r=t[`#${i}`];if(r&&!e.tags.find(([o,s])=>o===n.slice(1)&&r.indexOf(s)!==-1))return!1}return!(t.since&&e.created_at<t.since||t.until&&e.created_at>t.until)}function Aa(t,e){for(let n=0;n<t.length;n++)if(Ea(t[n],e))return!0;return!1}function Sa(t,e){let n=e.length+3,i=t.indexOf(`"${e}":`)+n,r=t.slice(i).indexOf('"')+i+1;return t.slice(r,r+64)}function Ta(t){let e=t.slice(0,22).indexOf('"EVENT"');if(e===-1)return null;let n=t.slice(e+7+1).indexOf('"');if(n===-1)return null;let i=e+7+1+n,r=t.slice(i+1,80).indexOf('"');if(r===-1)return null;let o=i+1+r;return t.slice(i+1,o)}function ka(t,e){return{kind:va,created_at:Math.floor(Date.now()/1e3),tags:[["relay",t],["challenge",e]],content:""}}var yi=class extends Error{constructor(t,e){super(`Tried to send message '${t} on a closed connection to ${e}.`),this.name="SendingOnClosedConnection"}},no=class{url;_connected=!1;onclose=null;onnotice=t=>console.debug(`NOTICE from ${this.url}: ${t}`);onauth;baseEoseTimeout=4400;publishTimeout=4400;pingFrequency=29e3;pingTimeout=2e4;resubscribeBackoff=[1e4,1e4,1e4,2e4,2e4,3e4,6e4];openSubs=new Map;enablePing;enableReconnect;idleTimeout=0;idleSince=Date.now();ongoingOperations=0;reconnectTimeoutHandle;pingIntervalHandle;reconnectAttempts=0;skipReconnection=!1;idleTimeoutHandle;connectionPromise;openCountRequests=new Map;openEventPublishes=new Map;ws;challenge;authPromise;serial=0;verifyEvent;_WebSocket;constructor(t,e){this.url=Qe(t),this.verifyEvent=e.verifyEvent,this._WebSocket=e.websocketImplementation||WebSocket,this.enablePing=e.enablePing,this.enableReconnect=e.enableReconnect||!1,e.idleTimeout&&(this.idleTimeout=e.idleTimeout)}static async connect(t,e){let n=new no(t,e);return await n.connect(e),n}closeAllSubscriptions(t){for(let[e,n]of this.openSubs)n.close(t);this.openSubs.clear();for(let[e,n]of this.openEventPublishes)n.reject(new Error(t));this.openEventPublishes.clear();for(let[e,n]of this.openCountRequests)n.reject(new Error(t));this.openCountRequests.clear()}get connected(){return this._connected}clearIdleTimeout(){this.idleTimeoutHandle&&(clearTimeout(this.idleTimeoutHandle),this.idleTimeoutHandle=void 0)}scheduleIdleClose(){this.clearIdleTimeout(),this.idleTimeout>0&&(this.idleTimeoutHandle=setTimeout(()=>{this.ongoingOperations===0&&this.idleSince&&this.close()},this.idleTimeout))}async reconnect(){let t=this.resubscribeBackoff[Math.min(this.reconnectAttempts,this.resubscribeBackoff.length-1)];this.reconnectAttempts++,this.reconnectTimeoutHandle=setTimeout(async()=>{try{await this.connect()}catch{}},t)}handleHardClose(t){this.ws&&(this.ws.onopen=null,this.ws.onerror=null,this.ws.onclose=null),this.pingIntervalHandle&&(clearInterval(this.pingIntervalHandle),this.pingIntervalHandle=void 0),this._connected=!1,this.connectionPromise=void 0,this.idleSince=void 0,this.clearIdleTimeout(),this.enableReconnect&&!this.skipReconnection?this.reconnect():(this.onclose?.(),this.closeAllSubscriptions(t))}async connect(t){let e;return this.connectionPromise?this.connectionPromise:(this.challenge=void 0,this.authPromise=void 0,this.skipReconnection=!1,this.connectionPromise=new Promise((n,i)=>{t?.timeout&&(e=setTimeout(()=>{i("connection timed out"),this.connectionPromise=void 0,this.reconnectAttempts===0&&(this.skipReconnection=!0),this.ws?.close?.(),this.handleHardClose("relay connection timed out")},t.timeout)),t?.abort&&(t.abort.onabort=i);try{this.ws=new this._WebSocket(this.url)}catch(r){clearTimeout(e),i(r);return}this.ws.onopen=()=>{this.reconnectTimeoutHandle&&(clearTimeout(this.reconnectTimeoutHandle),this.reconnectTimeoutHandle=void 0),clearTimeout(e),this._connected=!0;let r=this.reconnectAttempts>0;this.reconnectAttempts=0;for(let o of this.openSubs.values()){o.eosed=!1;let s=r?o.lastEmitted:void 0,a;if(s!==void 0){a=o.filters.map(c=>c.since),o.filters=o.filters.map(c=>({...c}));let l=Math.min(Math.floor(Date.now()/1e3),s);for(let c of o.filters)c.since=l}if(o.fire(),a)for(let l=0;l<o.filters.length;l++){let c=a[l];c===void 0?delete o.filters[l].since:o.filters[l].since=c}}this.enablePing&&(this.pingIntervalHandle=setInterval(()=>this.pingpong(),this.pingFrequency)),n()},this.ws.onerror=()=>{clearTimeout(e),i("connection failed"),this.connectionPromise=void 0,this.reconnectAttempts===0&&(this.skipReconnection=!0),this.ws?.close?.(),this.handleHardClose("relay connection failed")},this.ws.onclose=r=>{clearTimeout(e),i(r.message||"websocket closed"),this.handleHardClose("relay connection closed")},this.ws.onmessage=this._onmessage.bind(this)}),this.connectionPromise)}waitForPingPong(){return new Promise(t=>{this.ws.once("pong",()=>t(!0)),this.ws.ping()})}waitForDummyReq(){return new Promise((t,e)=>{if(!this.connectionPromise)return e(new Error(`no connection to ${this.url}, can't ping`));try{let n=this.subscribe([{ids:["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],limit:1}],{label:"<forced-ping>",oneose:()=>{t(!0),n.close()},onclose(){t(!0)},eoseTimeout:this.pingTimeout+1e3})}catch(n){e(n)}})}async pingpong(){this.ws?.readyState===1&&(await Promise.any([this.ws&&this.ws.ping&&this.ws.once?this.waitForPingPong():this.waitForDummyReq(),new Promise(e=>setTimeout(()=>e(!1),this.pingTimeout))])||this.ws?.readyState===this._WebSocket.OPEN&&this.ws?.close())}async send(t){if(!this.connectionPromise)throw new yi(t,this.url);this.connectionPromise.then(()=>{this.ws?.send(t)})}async auth(t){let e=this.challenge;if(!e)throw new Error("can't perform auth, no challenge was received");if(this.authPromise)return this.authPromise;let n=new Promise(async(i,r)=>{try{let o=await t(ka(this.url,e)),s=setTimeout(()=>{let a=this.openEventPublishes.get(o.id);a&&(a.reject(new Error("auth timed out")),this.openEventPublishes.delete(o.id))},this.publishTimeout);this.openEventPublishes.set(o.id,{resolve:i,reject:r,timeout:s});try{await this.send('["AUTH",'+JSON.stringify(o)+"]")}catch(a){throw clearTimeout(s),this.openEventPublishes.delete(o.id),a}}catch(o){r(o)}});return n.catch(()=>{this.authPromise===n&&(this.authPromise=void 0)}),this.authPromise=n,n}async publish(t){this.idleSince=void 0,this.clearIdleTimeout(),this.ongoingOperations++;let e=new Promise((n,i)=>{let r=setTimeout(()=>{let o=this.openEventPublishes.get(t.id);o&&(o.reject(new Error("publish timed out")),this.openEventPublishes.delete(t.id))},this.publishTimeout);this.openEventPublishes.set(t.id,{resolve:n,reject:i,timeout:r})});try{await this.send('["EVENT",'+JSON.stringify(t)+"]")}catch(n){let i=this.openEventPublishes.get(t.id);i&&(i.reject(n),this.openEventPublishes.delete(t.id))}return this.ongoingOperations--,this.ongoingOperations===0&&(this.idleSince=Date.now(),this.scheduleIdleClose()),e}async count(t,e){return(await this.countWithHLL(t,e)).count}async countWithHLL(t,e){this.serial++;let n=e?.id||"count:"+this.serial,i=new Promise((r,o)=>{this.openCountRequests.set(n,{resolve:r,reject:o})});try{await this.send('["COUNT","'+n+'",'+JSON.stringify(t).substring(1))}catch(r){let o=this.openCountRequests.get(n);o&&(o.reject(r),this.openCountRequests.delete(n))}return i}subscribe(t,e){e.label!=="<forced-ping>"&&(this.idleSince=void 0,this.clearIdleTimeout(),this.ongoingOperations++);let n=this.prepareSubscription(t,e);return n.fire(),e.abort&&(e.abort.onabort=()=>n.close(String(e.abort.reason||"<aborted>"))),n}prepareSubscription(t,e){this.serial++;let n=e.id||(e.label?e.label+":":"sub:")+this.serial,i=new Ra(this,n,t,e);return this.openSubs.set(n,i),i}close(){this.skipReconnection=!0,this.reconnectTimeoutHandle&&(clearTimeout(this.reconnectTimeoutHandle),this.reconnectTimeoutHandle=void 0),this.pingIntervalHandle&&(clearInterval(this.pingIntervalHandle),this.pingIntervalHandle=void 0),this.closeAllSubscriptions("relay connection closed by us"),this._connected=!1,this.connectionPromise=void 0,this.idleSince=void 0,this.clearIdleTimeout(),this.onclose?.(),this.ws&&(this.ws.onopen=null,this.ws.onerror=null,this.ws.onclose=null,this.ws.readyState!==this._WebSocket.CLOSING&&this.ws.readyState!==this._WebSocket.CLOSED&&this.ws.close())}_onmessage(t){let e=t.data;if(!e)return;let n=Ta(e);if(n){let i=this.openSubs.get(n);if(!i)return;let r=Sa(e,"id"),o=i.alreadyHaveEvent?.(r);if(i.receivedEvent?.(this,r),o)return}try{let i=JSON.parse(e);switch(i[0]){case"EVENT":{let r=this.openSubs.get(i[1]),o=i[2];Aa(r.filters,o)&&this.verifyEvent(o,this.url)?((!r.lastEmitted||r.lastEmitted<o.created_at)&&(r.lastEmitted=o.created_at),r.onevent(o)):r.oninvalidevent?.(o);return}case"COUNT":{let r=i[1],o=i[2],s=this.openCountRequests.get(r);s&&(s.resolve(o),this.openCountRequests.delete(r));return}case"EOSE":{let r=this.openSubs.get(i[1]);if(!r)return;r.receivedEose();return}case"OK":{let r=i[1],o=i[2],s=i[3],a=this.openEventPublishes.get(r);a&&(clearTimeout(a.timeout),o?a.resolve(s):a.reject(new Error(s)),this.openEventPublishes.delete(r));return}case"CLOSED":{let r=i[1],o=this.openSubs.get(r);if(!o){let s=this.openCountRequests.get(r);s&&(s.reject(new Error(i[2])),this.openCountRequests.delete(r));return}o.closed=!0,o.close(i[2]);return}case"NOTICE":{this.onnotice(i[1]);return}case"AUTH":{this.challenge=i[1],this.onauth&&this.auth(this.onauth).catch(r=>{r instanceof yi||console.warn("automatic auth failed:",r)});return}default:{this.openSubs.get(i[1])?.oncustom?.(i);return}}}catch(i){try{let[r,o,s]=JSON.parse(e);console.warn(`[nostr] relay ${this.url} error processing message:`,i,s)}catch{console.warn(`[nostr] relay ${this.url} error processing message:`,i)}return}}},Ra=class{relay;id;lastEmitted;closed=!1;eosed=!1;filters;alreadyHaveEvent;receivedEvent;onevent;oninvalidevent;oneose;onclose;oncustom;eoseTimeout;eoseTimeoutHandle;constructor(t,e,n,i){if(n.length===0)throw new Error("subscription can't be created with zero filters");this.relay=t,this.filters=n,this.id=e,this.alreadyHaveEvent=i.alreadyHaveEvent,this.receivedEvent=i.receivedEvent,this.eoseTimeout=i.eoseTimeout||t.baseEoseTimeout,this.oneose=i.oneose,this.onclose=i.onclose,this.oninvalidevent=i.oninvalidevent,this.onevent=i.onevent||(r=>{console.warn(`onevent() callback not defined for subscription '${this.id}' in relay ${this.relay.url}. event received:`,r)})}fire(){this.relay.send('["REQ","'+this.id+'",'+JSON.stringify(this.filters).substring(1)).catch(()=>{clearTimeout(this.eoseTimeoutHandle),this.close("relay connection closed")}),this.eoseTimeoutHandle=setTimeout(this.receivedEose.bind(this),this.eoseTimeout)}receivedEose(){this.eosed||(clearTimeout(this.eoseTimeoutHandle),this.eosed=!0,this.oneose?.())}close(t="closed by caller"){!this.closed&&this.relay.connected&&(this.relay.send('["CLOSE",'+JSON.stringify(this.id)+"]").catch(e=>{e instanceof yi||console.warn("sending CLOSE failed:",e)}),this.closed=!0),this.relay.openSubs.delete(this.id),this.id.startsWith("<forced-ping>")||(this.relay.ongoingOperations--,this.relay.ongoingOperations===0&&(this.relay.idleSince=Date.now(),this.relay.scheduleIdleClose())),this.onclose?.(t)}},be=256,La=be*2,Cd=new TextEncoder;function Ca(t,e){switch(e){case"reactions":return{"#e":[t],kinds:[7]};case"reposts":return{"#e":[t],kinds:[6]};case"quotes":return{"#q":[t],kinds:[1,1111]};case"replies":return{"#e":[t],kinds:[1]};case"comments":return{"#E":[t],kinds:[1111]};case"followers":return{"#p":[t],kinds:[3]}}}function Pa(){return new Uint8Array(be)}function _a(t){if(t.length!==La||!/^[0-9a-f]+$/.test(t))return;let e=new Uint8Array(be);for(let n=0;n<be;n++)e[n]=parseInt(t.slice(n*2,n*2+2),16);return e}function Ia(t){if(t.length!==be)throw new Error(`invalid number of registers ${t.length}`);let e="";for(let n=0;n<be;n++)e+=t[n].toString(16).padStart(2,"0");return e}function Na(t,e){if(t.length===0&&(t=Pa()),t.length!==be)throw new Error(`invalid number of registers ${t.length}`);if(e.length!==be)throw new Error(`invalid number of registers ${e.length}`);for(let n=0;n<be;n++)e[n]>t[n]&&(t[n]=e[n]);return t}var Ma=class{relays=new Map;seenOn=new Map;trackRelays=!1;verifyEvent;enablePing;enableReconnect;idleTimeout=2e4;automaticallyAuth;onRelayConnectionFailure;onRelayConnectionSuccess;allowConnectingToRelay;maxWaitForConnection;_WebSocket;constructor(t){this.verifyEvent=t.verifyEvent,this._WebSocket=t.websocketImplementation,this.enablePing=t.enablePing,this.enableReconnect=t.enableReconnect||!1,t.idleTimeout&&(this.idleTimeout=t.idleTimeout),this.automaticallyAuth=t.automaticallyAuth,this.onRelayConnectionFailure=t.onRelayConnectionFailure,this.onRelayConnectionSuccess=t.onRelayConnectionSuccess,this.allowConnectingToRelay=t.allowConnectingToRelay,this.maxWaitForConnection=t.maxWaitForConnection||3e3}async ensureRelay(t,e){t=Qe(t);let n=this.relays.get(t);if(n||(n=new no(t,{verifyEvent:this.verifyEvent,websocketImplementation:this._WebSocket,enablePing:this.enablePing,enableReconnect:this.enableReconnect,idleTimeout:this.idleTimeout}),n.onclose=()=>{this.relays.delete(t)},this.relays.set(t,n)),this.automaticallyAuth){let i=this.automaticallyAuth(t);i&&(n.onauth=i)}try{await n.connect({timeout:e?.connectionTimeout,abort:e?.abort})}catch(i){throw this.relays.delete(t),i}return n}close(t){t.map(Qe).forEach(e=>{this.relays.get(e)?.close(),this.relays.delete(e)})}subscribe(t,e,n){let i=[],r=[];for(let o=0;o<t.length;o++){let s=Qe(t[o]);i.find(a=>a.url===s)||r.indexOf(s)===-1&&(r.push(s),i.push({url:s,filter:e}))}return this.subscribeMap(i,n)}subscribeMany(t,e,n){return this.subscribe(t,e,n)}subscribeMap(t,e){let n=new Map;for(let p of t){let{url:g,filter:m}=p;n.has(g)||n.set(g,[]),n.get(g).push(m)}let i=Array.from(n.entries()).map(([p,g])=>({url:p,filters:g}));this.trackRelays&&(e.receivedEvent=(p,g)=>{let m=this.seenOn.get(g);m||(m=new Set,this.seenOn.set(g,m)),m.add(p)});let r=new Set,o=[],s=[],a=p=>{s[p]||(s[p]=!0,s.filter(g=>g).length===i.length&&(e.oneose?.(),a=()=>{}))},l=[],c=(p,g,m)=>{l[p]||(a(p),l[p]={url:g,reason:m},l.filter(w=>w).length===i.length&&(e.onclose?.(l),c=()=>{}))},d=p=>e.alreadyHaveEvent?.(p)?!0:r.has(p),f=function(p){r.add(p.id),e.onevent?.call(this,p)},u=Promise.all(i.map(async({url:p,filters:g},m)=>{if(this.allowConnectingToRelay?.(p,["read",g])===!1){c(m,p,"connection skipped by allowConnectingToRelay");return}let w;try{w=await this.ensureRelay(p,{connectionTimeout:this.maxWaitForConnection<(e.maxWait||0)?Math.max(e.maxWait*.8,e.maxWait-1e3):this.maxWaitForConnection,abort:e.abort})}catch(_){this.onRelayConnectionFailure?.(p),c(m,p,_?.message||String(_));return}this.onRelayConnectionSuccess?.(p);let v=w.subscribe(g,{...e,oneose:()=>a(m),onclose:_=>{_.startsWith("auth-required: ")&&e.onauth?w.auth(e.onauth).then(()=>{w.subscribe(g,{...e,oneose:()=>a(m),onclose:O=>{c(m,p,O)},onevent:e.onevent&&f,alreadyHaveEvent:d,eoseTimeout:e.maxWait,abort:e.abort})}).catch(O=>{c(m,p,`auth was required and attempted, but failed with: ${O}`)}):c(m,p,_)},onevent:e.onevent&&f,alreadyHaveEvent:d,eoseTimeout:e.maxWait,abort:e.abort});o.push(v)}));return{async close(p){await u,o.forEach(g=>{g.close(p)})}}}subscribeEose(t,e,n){let i;return i=this.subscribe(t,e,{...n,oneose(){let r="closed automatically on eose";i?i.close(r):n.onclose?.(t.map(o=>({url:o,reason:r})))}}),i}subscribeManyEose(t,e,n){return this.subscribeEose(t,e,n)}async querySync(t,e,n){return new Promise(async i=>{let r=[];this.subscribeEose(t,e,{...n,onevent(o){r.push(o)},onclose(o){i(r)}})})}async get(t,e,n){e.limit=1;let i=await this.querySync(t,e,n);return i.sort((r,o)=>o.created_at-r.created_at),i[0]||null}async countMany(t,e,n,i){let r=Ca(e,n),o=[];for(let c=0;c<t.length;c++){let d=Qe(t[c]);o.indexOf(d)===-1&&o.push(d)}let s=await Promise.all(o.map(async c=>{if(this.allowConnectingToRelay?.(c,["read",[r]])===!1)return null;let d;try{d=await this.ensureRelay(c,{connectionTimeout:this.maxWaitForConnection<(i?.maxWait||0)?Math.max(i.maxWait*.8,i.maxWait-1e3):this.maxWaitForConnection,abort:i?.abort})}catch{return this.onRelayConnectionFailure?.(c),null}return this.onRelayConnectionSuccess?.(c),d.countWithHLL([r],{id:i?.id}).catch(()=>null)})),a=0,l;for(let c of s){if(!c||(c.count>a&&(a=c.count),!c.hll||c.hll.length!==512))continue;let d=_a(c.hll);d&&(l=Na(l||new Uint8Array(0),d))}return l?{count:a,hll:Ia(l)}:{count:a}}publish(t,e,n){return t.map(Qe).map(async(i,r,o)=>{if(o.indexOf(i)!==r)return Promise.reject("duplicate url");if(this.allowConnectingToRelay?.(i,["write",e])===!1)return Promise.reject("connection skipped by allowConnectingToRelay");let s;try{s=await this.ensureRelay(i,{connectionTimeout:this.maxWaitForConnection<(n?.maxWait||0)?Math.max(n.maxWait*.8,n.maxWait-1e3):this.maxWaitForConnection,abort:n?.abort})}catch(a){return this.onRelayConnectionFailure?.(i),Promise.reject("connection failure: "+String(a))}return s.publish(e).catch(async a=>{if(a instanceof Error&&a.message.startsWith("auth-required: ")&&n?.onauth)return await s.auth(n.onauth),s.publish(e);throw a}).then(a=>{if(this.trackRelays){let l=this.seenOn.get(e.id);l||(l=new Set,this.seenOn.set(e.id,l)),l.add(s)}return a})})}listConnectionStatus(){let t=new Map;return this.relays.forEach((e,n)=>t.set(n,e.connected)),t}destroy(){this.relays.forEach(t=>t.close()),this.relays=new Map}pruneIdleRelays(t=1e4){let e=[];for(let[n,i]of this.relays)i.idleSince&&Date.now()-i.idleSince>=t&&(this.relays.delete(n),e.push(n),i.close());return e}},io;try{io=WebSocket}catch{}var ro=class extends Ma{constructor(t){super({verifyEvent:xa,websocketImplementation:io,maxWaitForConnection:3e3,...t})}};function oo(t={}){let e=new ro,n=t.idleDisconnectMs??5e3,i=new Map,r=new Map,o=c=>{let d=r.get(c);d!==void 0&&(clearTimeout(d),r.delete(c))},s=c=>{for(let d of new Set(c))o(d),i.set(d,(i.get(d)??0)+1)},a=c=>{let d=(i.get(c)??0)-1;if(d>0){i.set(c,d);return}i.delete(c),o(c),n<=0?e.close([c]):r.set(c,setTimeout(()=>{r.delete(c),(i.get(c)??0)===0&&e.close([c])},n))},l=c=>{for(let d of new Set(c))a(d)};return{collect(c,d,f,{timeoutMs:u,signal:p,onAnswer:g}){if(c.length===0||p?.aborted)return Promise.resolve(!1);let m=[...new Set(c)];return s(m),new Promise(w=>{let v=new Set,_=new Map,O=0,j=!1,E=!1,K=D=>{let F=_.get(D);F&&(_.delete(D),F.close(),a(D))},I=D=>{if(!E){E=!0,clearTimeout(b),p?.removeEventListener("abort",U);for(let F of[..._.keys()])K(F);w(D)}},U=()=>I(j),b=setTimeout(()=>I(j),u);p?.addEventListener("abort",U);for(let D of m){let F=!1;O++;let C=e.subscribe([D],d,{maxWait:u,alreadyHaveEvent:y=>v.has(y),onevent:y=>{E||(v.add(y.id),j=!0,f(y))},oneose:()=>queueMicrotask(()=>{if(!E){let y=F;K(D),y||(j=!0,g?.(D))}--O===0&&I(j)}),onclose:()=>F=!0});_.set(D,C)}})},subscribe(c,d,f){if(c.length===0)return()=>{};let u=[...new Set(c)],p=!1;s(u);let g=e.subscribe(u,d,{onevent:m=>{p||f(m)}});return()=>{p||(p=!0,g.close(),l(u))}},disconnect(c){for(let d of c)o(d);e.close(c)}}}var Oa=/^(localhost|.*\.(local|localhost|onion)|127\..*|10\..*|192\.168\..*|169\.254\..*|172\.(1[6-9]|2\d|3[01])\..*|\[.*\])$/;function q(t,{publicOnly:e=!1}={}){let n=new Set;for(let i of t){let r;try{r=new URL(i.trim())}catch{continue}r.protocol!=="wss:"&&(e||r.protocol!=="ws:")||e&&Oa.test(r.hostname)||(r.hash="",n.add(r.pathname==="/"&&!r.search?r.origin:r.href))}return[...n]}var Da=50,$a=200,Za=100,bi=300*1e3,Ua=200,za=5,qa=12,Fa=4;function we(t,e){return e?t.created_at!==e.created_at?t.created_at>e.created_at:t.id<e.id:!0}function Va(t){let e={};try{let r=JSON.parse(t.content);r&&typeof r=="object"&&(e=r)}catch{}let n=r=>{let o=e[r];return typeof o=="string"&&o.trim()?o.trim():void 0},i=n("display_name")??n("name");return{name:i&&ut(i.replace(/\s+/g," "),Ua),picture:n("picture"),nip05:n("nip05"),lud16:n("lud16"),lud06:n("lud06")}}var Me=t=>so(t,"read").slice(0,za),Yt=t=>so(t,"write").slice(0,Fa),so=(t,e)=>q(t.tags.filter(([n,i,r])=>n==="r"&&i&&r!==e).map(([,n])=>n),{publicOnly:!0});async function ao(t,e,n,i){let r;return await t.collect(q(n),{kinds:[10002],authors:[e]},o=>{we(o,r)&&(r=o)},i),r}var Kt=class{#t=new Map;add(e,n){let i=this.#t.get(e)??new Set;return this.#t.set(e,i.add(n)),()=>{i.delete(n),i.size===0&&this.#t.get(e)===i&&this.#t.delete(e)}}call(e,n){for(let i of[...this.#t.get(e)??[]])i(n)}},Gt=class{#t;#i;#n=new Map;#e=new Map;#r=new Set;#d=new Kt;#a=new Kt;#o=new Map;#l=new Map;#s=new Map;#c=new Map;#u=new Map;constructor(e,n){this.#t=e,this.#i=n}get(e){return this.#b(e),this.#n.get(e)?.profile}watch(e,n){let i=this.#d.add(e,n),r=this.get(e);return r&&n(r),i}watchRelayList(e,n){let i=this.#a.add(e,n),r=this.relayList(e);return r&&n(r),i}relayList(e){return this.#b(e),this.#e.get(e)}load(e,n=[],i={}){let{force:r=!1,fast:o=!1,preferRelays:s=!1}=i;this.#b(e);let a=this.#o.get(e);if(a){let l=this.#p(a,e,n,r,o);if(l)return l}else if(!r){let l=this.#y(e,o);if(l!==void 0)return Promise.resolve(l)}return this.#g(e,n,o,s)}#p({promise:e,batch:n},i,r,o,s){if(!n.started){s||n.thorough.add(i);for(let d of r)n.relays.add(d);return e}let a=n.thorough.has(i);if(o||!s&&!a)return;let l=n.preferRelays&&!a?[]:qe,c=new Set(q([...l,...n.relays]));return q(r).every(d=>c.has(d))?e:void 0}#y(e,n){let i=this.#n.has(e)||this.#e.has(e),r=this.#i&&i?216e5:bi,o=n?Math.max(this.#l.get(e)??-1/0,this.#s.get(e)??-1/0):this.#s.get(e)??-1/0;if(Date.now()-o<r)return!0;let s=this.#c.get(e);if(s&&(n||s.thorough)&&Date.now()-s.at<bi)return!1}#g(e,n,i,r){let o=r&&n.length>0,s=o?q(n).sort().join(","):"",a=this.#m(s,o);a.pubkeys.add(e),i||a.thorough.add(e);for(let c of n)a.relays.add(c);let l=a.settled.finally(()=>{this.#o.get(e)?.batch===a&&this.#o.delete(e)}).then(c=>{let d=a.thorough.has(e);if(!c.has(e))return this.#h(e,d),!1;let f=Date.now();return this.#l.set(e,f),d&&this.#s.set(e,f),!0});return this.#o.set(e,{promise:l,batch:a}),l}#h(e,n){let i=Date.now(),r=this.#c.get(e);!n&&r?.thorough&&i-r.at<bi||this.#c.set(e,{at:i,thorough:n})}#b(e){if(this.#r.has(e))return;this.#r.add(e);let n=this.#i?.getProfile(e);if(!(!n||Date.now()-n.cachedAt>=216e5)){if(n.profile){let i={id:n.profile.id,pubkey:e,created_at:n.profile.createdAt,kind:0,tags:[],content:"",sig:""};we(i,this.#n.get(e)?.event)&&this.#n.set(e,{event:i,profile:n.profile.value})}if(n.list){let i={id:n.list.id,pubkey:e,created_at:n.list.createdAt,kind:10002,tags:n.list.tags,content:"",sig:""};we(i,this.#e.get(e))&&this.#e.set(e,i)}this.#l.set(e,n.cachedAt),n.thorough&&this.#s.set(e,n.cachedAt)}}#m(e,n){let i=this.#u.get(e);if(i)return i;let r={key:e,pubkeys:new Set,thorough:new Set,relays:new Set,preferRelays:n,started:!1,settled:Promise.resolve(new Set)};return r.settled=new Promise(o=>setTimeout(o,Da)).then(()=>(r.started=!0,this.#u.get(e)===r&&this.#u.delete(e),this.#f([...r.pubkeys],new Set(r.thorough),[...r.relays],r.preferRelays))),this.#u.set(e,r),r}async#f(e,n,i,r){let o=new Set,s=new Set,a=new Set,l=new Set,c,d=E=>{E.kind===0&&s.add(E.pubkey),E.kind===10002&&a.add(E.pubkey),this.#v(E),s.has(E.pubkey)&&(l.add(E.pubkey),c??=setTimeout(()=>{c=void 0,this.#x([...l],new Set),l.clear()},Za))},f=()=>(clearTimeout(c),this.#x(e.filter(E=>s.has(E)||a.has(E)&&!this.#n.has(E)),n),s),u=new Set,p=[],g=e,m=q([...qe,...i]);if(r&&i.length>0){let E=q(i),K=e.some(I=>n.has(I));await this.#w(E,e,!K,d);for(let I of E)for(let U of e)o.add(`${I} ${U}`);if(g=e.filter(I=>!this.#n.has(I)||n.has(I)),g.length===0)return f();m=q(qe.filter(I=>!E.includes(I)))}let w=E=>n.has(E)||!this.#n.has(E),v,_=()=>{v=void 0;let E=new Map;for(let I of g){if(!w(I))continue;let U=this.#e.get(I);for(let b of U?Me(U):[])m.includes(b)||o.has(`${b} ${I}`)||E.set(b,[...E.get(b)??[],I])}let K=[...E].sort((I,U)=>U[1].length-I[1].length);for(let[I,U]of K)if(!(!u.has(I)&&u.size>=qa)){u.add(I);for(let b of U)o.add(`${I} ${b}`);p.push(this.#t.collect([I],{kinds:[0,10002],authors:U},d,{timeoutMs:8e3}))}},O=()=>v??=setTimeout(_,$a);g.some(E=>this.#e.has(E)&&w(E))&&O();let j=g.some(E=>n.has(E));return await this.#w(m,g,!j,E=>{d(E),E.kind===10002&&w(E.pubkey)&&O()}),clearTimeout(v),_(),await Promise.all(p),f()}async#w(e,n,i,r){if(e.length===0||n.length===0)return;let o=i?new AbortController:void 0,s,a=()=>{!o||s||!n.every(l=>this.#n.has(l))||(s=setTimeout(()=>o.abort(),300))};try{await this.#t.collect(e,{kinds:[0,10002],authors:n},l=>{r(l),a()},{timeoutMs:8e3,signal:o?.signal})}finally{clearTimeout(s)}}#x(e,n){if(!this.#i)return;let i=Date.now(),r=[];for(let o of e){let s=this.#n.get(o),a=this.#e.get(o);if(!s&&!a)continue;let l=i-(this.#s.get(o)??-1/0)<216e5;r.push([o,{...s?{profile:{id:s.event.id,createdAt:s.event.created_at,value:s.profile}}:{},...a?{list:{id:a.id,createdAt:a.created_at,tags:a.tags.filter(c=>c[0]==="r")}}:{},thorough:n.has(o)||l,cachedAt:i}])}this.#i.setProfiles(r)}idOf(e){return this.#b(e),this.#n.get(e)?.event.id}offer(e){if(!e||typeof e!="object"||e.kind!==0&&e.kind!==10002)return!1;let{id:n,pubkey:i,created_at:r,kind:o,tags:s,content:a,sig:l}=e,c={id:n,pubkey:i,created_at:r,kind:o,tags:s,content:a,sig:l};try{if(!Ie(c))return!1}catch{return!1}return this.#v(c),!0}#v(e){if(e.kind===10002){if(!we(e,this.#e.get(e.pubkey)))return;this.#e.set(e.pubkey,e),this.#a.call(e.pubkey,e);return}if(e.kind!==0||!we(e,this.#n.get(e.pubkey)?.event))return;let n=Va(e);this.#n.set(e.pubkey,{event:e,profile:n}),this.#d.call(e.pubkey,n)}};var wi;function ne(){if(!wi){let t=new Lt,e=oo();wi={client:e,profiles:new Gt(e,t),cache:t}}return wi}var mt="anyzap-login",co=["nip07","nosskey","nip46"],xi=class{look={language:"en",theme:"light"};#t;#i;#n=()=>{};constructor(){let e=ja();e&&Bn(this.#d(e.pubkey,e.method))}async open(e){let n=ze()!==void 0,i=await this.#e();if(e?.aborted||!n&&ze())return;let r=()=>i.close();e?.addEventListener("abort",r),await i.openAccount(),e?.removeEventListener("abort",r)}#e(){let{language:e,theme:n}=this.look;if(this.#t&&this.#i?.language===e&&this.#i.theme===n)return this.#t;let i=this.#r({language:e,theme:n},this.#t);return this.#i={language:e,theme:n},this.#t=i,i.catch(()=>{this.#t===i&&(this.#t=void 0)}),i}async#r({language:e,theme:n},i){let{createKeytten:r}=await to(),o=await i?.catch(()=>{});this.#n(),o?.destroy();let s=r({appName:"anyzap",methods:co,permissions:["sign_event:9734"],storagePrefix:"anyzap:",locale:e,theme:n,colors:{background:"#fff",accent:"#0f0f0f",dark:{background:"#1a1b1e",accent:"#f1f1f2"}},getProfile:async c=>{let{profiles:d}=ne();await d.load(c,[],{fast:!0});let{name:f,picture:u}=d.get(c)??{};return{name:f,picture:De(u)}}}),{status:a}=await s.restore(),l=a==="failed";return this.#n=s.session.subscribe(({isAuthenticated:c,method:d,pubkey:f})=>{let u=ze()!==void 0,p=c&&fo(d)?{pubkey:f,method:d}:void 0;Bn(p&&this.#d(p.pubkey,p.method)),(p||u)&&!l&&Ka(p),l=!1}),s}#d(e,n){return{pubkey:e,waiting:()=>{let{approveInApp:i,approveInNosskey:r}=Ye(this.look.language);return n==="nip46"?i:n==="nosskey"?r:void 0},signEvent:async(i,r)=>{let o=await this.#e();if(o.session.value.pubkey!==e)throw new Error("no longer logged in");return(await o.core.createAuthService(r).getEventSigner()).signEvent(i)}}}},Wa,lo=()=>Wa??=new xi,fo=t=>co.includes(t);function ja(){try{let{pubkey:t,method:e}=JSON.parse(sessionStorage.getItem(mt)??localStorage.getItem(mt)??"{}");return/^[0-9a-f]{64}$/.test(t)&&fo(e)?{pubkey:t,method:e}:void 0}catch{return}}function Ka(t){let e=JSON.stringify(t??{});try{sessionStorage.setItem(mt,e),t?localStorage.setItem(mt,e):localStorage.removeItem(mt)}catch{}}var vi=39735;function Te(t,e){let n=t.trim().replace(/^nostr:/i,"");if(/^https?:/i.test(n)){if(!e)throw new P("noRecipient");return ho("page",Qa(n),e)}if(/^wss?:/i.test(n)){if(!e)throw new Error("The recipient of a relay has to be looked up first");return ho("relay",Ai(n),e)}let i=Cn(n),r={label:ke(n),link:`https://njump.me/${n}`},o=[9735];switch(i.type){case"npub":case"nprofile":{let s=i.type==="npub"?i.data:i.data.pubkey,a=i.type==="npub"?[]:i.data.relays??[],l={...r,type:"profile",pubkey:s,relayHints:a};if(!e||e===s)return{...l,receiptFilter:{kinds:o,"#p":[s]}};let c=`0:${s}:`,d=`${vi}:${e}:${Ee(s)}`;return{...l,address:c,strictAddress:d,receiptFilter:{kinds:o,"#a":[c,d]}}}case"note":return{...r,type:"event",eventId:i.data,relayHints:[],receiptFilter:{kinds:o,"#e":[i.data]}};case"nevent":{let{id:s,author:a,kind:l,relays:c=[]}=i.data;return{...r,type:"event",eventId:s,pubkey:a,kind:l,relayHints:c,receiptFilter:{kinds:o,"#e":[s]}}}case"naddr":{let{kind:s,pubkey:a,identifier:l,relays:c=[]}=i.data,d=`${s}:${a}:${l}`;return{...r,type:"address",pubkey:a,address:d,kind:s,relayHints:c,receiptFilter:{kinds:o,"#a":[d]}}}default:throw new Error(`Unsupported identifier: ${i.type}`)}}var Ga=t=>t.replace(/^(https|wss):\/\//,"$1//").replaceAll(":","%3A");function ho(t,e,n){let i=`${vi}:${n}:${e}`,r=`${vi}:${n}:${Ga(e)}`;return{...Xt(e),type:t,pubkey:n,address:i,strictAddress:r,url:e,relayHints:[],receiptFilter:{kinds:[9735],"#a":[i,r]}}}var Ya=36,Xa=24,Xt=t=>{let e=t.replace(/^\w+:\/\//,""),[n]=e.split(/[/?#]/,1);return{label:zt(n,Ya,Xa)+Ja(e.slice(n.length)),link:`https://${e}`}};function Ja(t){try{let e=decodeURI(t);return/[\p{C}\p{Z}]/u.test(e)?t:e}catch{return t}}function Jt(t){return/^wss?:/i.test(t.trim())?{type:"relay",...Xt(Ai(t.trim()))}:Te(t,"0".repeat(64))}async function Qt(t,e){return e||!/^wss?:/i.test(t.trim())?Te(t,e):{...Te(t,await Ei(Ai(t.trim()))),isContact:!0}}async function Ei(t,e=15e3){let n;try{n=await(await fetch(t.replace(/^wss:/,"https:"),{headers:{accept:"application/nostr+json"},signal:AbortSignal.timeout(e),credentials:"omit"})).json()}catch{throw new P("relayUnreachable")}let i=n?.pubkey;if(typeof i!="string"||!/^[0-9a-f]{64}$/i.test(i))throw new P("noRelayContact");return i.toLowerCase()}function en(t){let e=Te(t);if(e.type!=="profile"||!e.pubkey)throw new Error("Not an npub");return e.pubkey}function uo(t){let e=t.match(/^39735:[0-9a-f]{64}:((?:https|wss):\/\/.+)$/)?.[1];if(e)try{return Xt(new URL(e).href.replace(/\/$/,""))}catch{return}let n=t.match(/^39735:[0-9a-f]{64}:(https|wss)\/\/(.+)$/);if(n){let[,r,o]=n,s=o.replace(/^\[([0-9a-f.]|%3A)+\]/i,a=>a.replace(/%3A/gi,":")).replace(/^([^/?#@\\]+)%3A(\d+)(?=[/?#\\]|$)/i,"$1:$2");try{let a=new URL(`${r}://${s}`);return a.pathname=a.pathname.replace(/%3A/gi,":"),Xt(a.href.replace(/\/$/,""))}catch{return}}let i=t.match(/^39735:[0-9a-f]{64}:(npub1[02-9ac-hj-np-z]+)$/)?.[1];if(i)try{if(Cn(i).type==="npub")return{label:ke(i),link:`https://njump.me/${i}`}}catch{return}}function Ai(t){let e=new URL(t);if(e.protocol!=="wss:"&&e.protocol!=="ws:")throw new Error("Not a relay");return`wss://${e.host}${e.pathname.replace(/\/+/g,"/").replace(/\/$/,"")}`}function Qa(t){let e=new URL(t);if(e.protocol!=="https:"&&e.protocol!=="http:")throw new Error("Not a web page");if(/^((m|www|mobile)\.)?(x|twitter)\.com$/.test(e.hostname)){let[,a,l]=e.pathname.match(/^\/([^/]+)\/status\/(\d+)\/?$/)??[];if(a)return`https://x.com/${a.toLowerCase()}/status/${l}`}let n=ec(e);if(n&&/^[\w-]{11}$/.test(n))return`https://www.youtube.com/watch?v=${n}`;let i=e.hostname.replace(/^(?:(?:m|mobile)\.)+/,"")+(e.port&&`:${e.port}`),r=e.pathname.replace(/\/+/g,"/").replace(/\/$/,""),o=new URLSearchParams(e.search);for(let a of[...o.keys()])/^(utm_.*|fbclid|gclid|mc_cid)$/i.test(a)&&o.delete(a);o.sort();let s=o.toString();return`https://${i}${r}${s&&`?${s}`}`}function ec({hostname:t,pathname:e,searchParams:n}){if(t==="youtu.be")return e.split("/")[1];if(/^((www|m)\.)?youtube\.com$/.test(t))return e==="/watch"?n.get("v"):e.startsWith("/shorts/")?e.split("/")[2]:void 0}var ke=t=>t.length>20?`${t.slice(0,12)}...${t.slice(-4)}`:t;var et=class{target;event;#t;#i;#n;#e;#r;#d;#a;#o;#l;#s;#c=!1;constructor(e){this.#t=e,this.#i=e.client,this.#n=e.listener,this.#e=e.signal,this.#e.addEventListener("abort",()=>this.#r?.()),this.#s=this.#u(e.force)}async settled(){let e=await this.#s;if(!this.#l)throw new P(this.#o?"walletUnreachable":"noAddress");return{target:this.target,pubkey:e,provider:await this.#l}}retry(){return this.#c?(this.#s=this.#u(!0),!0):!this.#a||!this.#o||this.#l?!1:(this.#g(this.#a,this.#d),!0)}#u(e){this.#c=!1;let n=this.#p(e);return n.catch(i=>{this.#c=!0,this.#m(i)}),n}async#p(e){let{profiles:n,pubkey:i,relays:r}=this.#t,o=this.target=await this.#t.target,s=q(o.relayHints,{publicOnly:!0}).slice(0,3),a=q([...r,...s]),l=r.length>0?a:q([...pe,...s]);o.isContact&&!this.#e.aborted&&this.#n.onDoubt?.("contact");let c=nc(this.#t.event,o);c&&(this.event=c);let d=c?Promise.resolve(c):this.#h(o,l,a);i&&o.type==="relay"&&this.#n.onDoubt&&this.#y(o.url,i);let f=i;if(!f){let m=await d,w=m?eo(m):[],[v]=w;v&&w.length===1?(f=v.pubkey,v.relay&&(a=[...a,...q([v.relay],{publicOnly:!0})])):(f=m?.pubkey??(o.type==="event"?void 0:o.pubkey),w.length>1&&!this.#e.aborted&&this.#n.onSplit?.(w.length))}if(!f)throw new P("noPost");if(this.#e.aborted)return f;this.#n.onPubkey?.(f),this.#r?.();let u=[n.watch(f,m=>{this.#d=f,this.#a=m,this.#n.onProfile?.(m,f),this.#g(m,f)}),n.watchRelayList(f,m=>this.#n.onRelayList?.(m,f))];this.#r=()=>u.forEach(m=>m());let[,p]=await Promise.all([d,n.load(f,a,{force:e,fast:this.#t.fast,preferRelays:this.#t.preferRelays})]),g=this.#t.profileId!==void 0&&n.idOf(f)===this.#t.profileId;if(e&&!p&&!g)throw this.#o=void 0,this.#l=void 0,new P("noProfile");if(!this.#a)throw new P("noProfile");if(!gt(this.#a))throw new P("noAddress");return f}async#y(e,n){let i=await Ei(e,5e3).catch(()=>{});this.#e.aborted||this.#n.onDoubt?.(i===n?void 0:i?"otherAdmin":"unknownAdmin")}#g(e,n){let i=gt(e);if(i&&i.url===this.#o&&this.#l||(this.#o=i?.url,this.#l=void 0,this.#n.onProvider(void 0,n),!i))return;let r=jr(i,{force:this.#t.force,cache:this.#t.cache});this.#l=r,r.then(o=>{this.#l===r&&!this.#e.aborted&&this.#n.onProvider(o,n)},o=>{this.#l===r&&(this.#l=void 0,this.#m(o))})}async#h(e,n,i){let{type:r,eventId:o,address:s,kind:a,pubkey:l}=e;if(r!=="event"&&r!=="address")return;let c=o?{ids:[o]}:{kinds:[a],authors:[l],"#d":[s.split(":").slice(2).join(":")]};if(await this.#b(n,c),this.event||!l||this.#t.pubkey||this.#e.aborted)return this.event;let d=new Set(n),f=async g=>{let m=Me(g).filter(w=>!d.has(w));for(let w of m)d.add(w);await this.#b(m,c)},u=o?this.#t.profiles.relayList(l):void 0;if(u&&await f(u),this.event||this.#e.aborted)return this.event;let p=await ao(this.#i,l,[...qe,...i],{timeoutMs:3e3,signal:this.#e});return p&&(this.#t.profiles.offer(p),await f(p)),this.event}async#b(e,n){if(this.#e.aborted)return;let i=new AbortController,r=()=>i.abort();this.#e.addEventListener("abort",r),await this.#i.collect(e,n,o=>{we(o,this.event)&&(this.event=o),n.ids&&r()},{timeoutMs:n.ids?8e3:3e3,signal:i.signal}),this.#e.removeEventListener("abort",r)}#m(e){this.#e.aborted||this.#n.onError?.(e)}};function nc(t,e){if(!t||typeof t!="object")return;let{id:n,pubkey:i,created_at:r,kind:o,tags:s,content:a,sig:l}=t,c={id:n,pubkey:i,created_at:r,kind:o,tags:s,content:a,sig:l};try{if(!Ie(c))return}catch{return}if(e.type==="event")return c.id===e.eventId?c:void 0;if(e.type==="address"){let d=e.address.split(":").slice(2).join(":");return c.kind===e.kind&&c.pubkey===e.pubkey&&(W(c,"d")??"")===d?c:void 0}}var ic=100,go=300,tt=class{#t;#i;#n;#e;#r=new Map;#d=new Map;#a=new Map;#o=new Set;#l=new Map;#s;constructor(e,n,i,r){this.#t=e,this.#i=r,this.#n=n,this.#e=i,i.addEventListener("abort",()=>{clearTimeout(this.#s);for(let o of this.#l.keys())o.abort()},{once:!0})}watch(e,n){let i=uo(e);if(i){n({text:i.label,url:i.link});return}let r=this.#a.get(e);if(r){r.push(n);let s=this.#r.get(e),a=this.#d.get(e);s?n(mo(s)):a&&n({text:a.text,url:a.url});return}this.#a.set(e,[n]);let o=this.#i?.getReference(e,216e5);if(o){this.#d.set(e,o),n({text:o.text,url:o.url});return}this.#e.aborted||(this.#o.size===0&&(this.#s=setTimeout(()=>this.#c(),ic)),this.#o.add(e))}addRelays(e){let n=e.filter(r=>!this.#n.includes(r));if(n.length===0||this.#e.aborted)return;this.#n=[...this.#n,...n];let i=[...this.#a.keys()].filter(r=>!this.#r.has(r)&&!this.#d.has(r)&&!this.#o.has(r));this.#u(i,n)}#c(){if(this.#e.aborted)return;let e=[...this.#o];this.#o.clear(),this.#u(e,this.#n)}#u(e,n){let i={timeoutMs:8e3,signal:this.#e},r=e.filter(s=>/^[0-9a-f]{64}$/.test(s));r.length>0&&this.#p(r,n);let o=e.map(s=>s.match(/^(\d+):([0-9a-f]{64}):(.*)$/s)).filter(s=>s!==null);if(o.length>0){let s=c=>[...new Set(o.map(d=>d[c]))],a={kinds:s(1).map(Number),authors:s(2),"#d":s(3)},l=c=>this.#g(`${c.kind}:${c.pubkey}:${W(c,"d")??""}`,c);this.#t.collect(n,a,l,i)}}#p(e,n){let i=new AbortController;this.#l.set(i,e);let r={timeoutMs:8e3,signal:i.signal};this.#t.collect(n,{ids:e},o=>this.#g(o.id,o),r).finally(()=>this.#l.delete(i))}#y(){for(let[e,n]of this.#l)n.every(i=>this.#r.has(i))&&e.abort()}#g(e,n){if(this.#e.aborted||!this.#a.has(e))return;let i=this.#r.get(e),r=this.#d.get(e);if(!i&&r&&(i={...n,id:r.id,created_at:r.createdAt}),!we(n,i))return;this.#r.set(e,n),this.#y();let o=mo(n);this.#i?.setReference(e,{...o,id:n.id,createdAt:n.created_at});for(let s of this.#a.get(e)??[])s(o)}};function yo(t){let[e,n,...i]=t.split(":");try{return`https://njump.me/${n?_n({kind:Number(e),pubkey:n,identifier:i.join(":")}):Pn({id:t})}`}catch{return}}function mo(t){let{id:e,kind:n,pubkey:i}=t,r=W(t,"d"),s=n>=3e4&&n<4e4&&r!==void 0&&new TextEncoder().encode(r).length<=255?_n({kind:n,pubkey:i,identifier:r}):Pn({id:e,kind:n,author:i});return{text:rc(t),url:`https://njump.me/${s}`}}function rc(t){if(t.kind===40)try{let{name:n}=JSON.parse(t.content);if(typeof n=="string")return ut(n,go)}catch{}let e=t.kind===1?void 0:W(t,"title")??W(t,"name")??W(t,"alt");return ut(e||t.content,go)||`kind ${t.kind}`}var tn=`/*
 * For the widget in the page and for the dialog: the cards of the Zaps, their colors, and the
 * main button.
 *
 * Sizes are in px, because rem would follow the page that the widget is in, and many pages change
 * what a rem is.
 */

.look {
  --button: #0f0f0f;
  --on-button: #fff;
  --bolt: #ffca28;
  /* Behind a Zap without a color. Works on light and on dark. */
  --plain: rgb(128 132 140 / 0.16);
  --plain-line: rgb(128 132 140 / 0.55);
  --caution: #8a4b00;

  &.dark {
    --button: #fff;
    --on-button: #0f0f0f;
    --bolt: #c98500;
    --caution: #ffb95e;
  }
}

*,
*::before {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

p {
  margin: 0;
}

button {
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
}

/* Said by screen readers, and shown to nobody else. */
.said {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* The main button */

.zap-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 8px 16px 8px 13px;
  border-radius: 6px;
  background: var(--button);
  color: var(--on-button);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  text-decoration: none;

  & .bolt {
    color: var(--bolt);
  }

  &:hover {
    opacity: 0.85;
  }

  &:focus-visible {
    outline-color: var(--button);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.busy {
    cursor: progress;
  }
}

/* A list of Zaps */

.cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  overflow: hidden;
  border-radius: 6px;
  background: var(--body, var(--plain));
  color: var(--on-body, inherit);
  font-size: 15px;
  line-height: 1.55;

  &.is-unverified {
    outline: 1px dashed var(--plain-line);
    outline-offset: -1px;
  }
}

.card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 11px;
  min-height: 52px;
  padding: 7px 14px 7px 11px;
  background: var(--top, transparent);
  color: var(--on-top, inherit);
}

/* The picture and the name stay side by side. In a narrow place, the amount goes below them. */
.from {
  display: flex;
  flex: 1 1 140px;
  align-items: center;
  gap: 11px;
  min-width: 0;

  & > a:first-child {
    display: block;
    flex-shrink: 0;
    border-radius: 50%;
  }
}

.avatar {
  display: block;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #fff;
  object-fit: cover;
}

.sender {
  flex: 1;
  min-width: 0;
  line-height: 1.3;
}

.sender-name {
  display: block;
  width: fit-content;
  max-width: 100%;
  overflow: hidden;
  color: inherit;
  font-weight: 700;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;

  &:is(a):hover {
    text-decoration: underline;
  }

  &.skeleton {
    width: 110px;
  }
}

.sender-details {
  display: flex;
  gap: 8px;
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;

  & > :not(.unverified) {
    opacity: 0.9;
  }
}

time,
.unverified {
  flex-shrink: 0;
}

.sender-id {
  overflow: hidden;
  text-overflow: ellipsis;

  &:empty {
    display: none;
  }
}

.unverified {
  color: var(--caution);
  font-weight: 700;
  cursor: help;
}

.amount {
  /* A number that is wider than the card would be cut off, so then it may break. */
  max-width: 100%;
  margin-left: auto;
  font-size: 22px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: -0.01em;
  text-align: end;
  overflow-wrap: anywhere;

  & small {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0;
  }
}

.comment {
  /* Holds the longest comment that this form takes. Longer ones from elsewhere scroll. */
  max-height: 340px;
  padding: 8px 14px 10px;
  overflow-y: auto;
  overflow-wrap: anywhere;
  font-weight: 500;
  white-space: pre-wrap;
  /* No last line of a single letter, where the browser can. */
  text-wrap: pretty;
}

.reference {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 14px;
  border-top: 1px solid color-mix(in srgb, currentColor 22%, transparent);
  color: inherit;
  font-size: 13px;
  text-decoration: none;

  & span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:hover span {
    text-decoration: underline;
  }

  &:focus-visible {
    outline-offset: -3px;
  }
}

/* The largest Zaps take more room. */

.card.big {
  & .avatar {
    width: 44px;
    height: 44px;
  }

  & .amount {
    font-size: 29px;

    & small {
      font-size: 13px;
    }
  }

  & .comment {
    padding: 11px 16px 14px;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.5;
  }
}

/* The smallest, and those that nobody vouches for, take less. */

.card:not([class*="zap-amount-"], .big) {
  & .card-top {
    padding-bottom: 5px;
  }

  & .avatar {
    width: 32px;
    height: 32px;
    margin: 0 2px;
  }

  & .amount {
    font-size: 17px;
    font-weight: 700;
  }

  & .comment {
    padding: 0 14px 10px 58px;
    font-weight: 400;
  }
}

/*
 * The colors by amount, with white or black text on them. All of these are those of nostr-zap-view
 * and must stay as they are.
 */

.zap-amount-100 {
  --top: #1565c0;
  --body: #1e88e5;
  --on-top: #fff;
  --on-body: #fff;
}

.zap-amount-200 {
  --top: #00b8d4;
  --body: #00e5ff;
  --on-top: #000;
  --on-body: #000;
}

.zap-amount-500 {
  --top: #00bfa5;
  --body: #1de9b6;
  --on-top: #000;
  --on-body: #000;
}

.zap-amount-1k {
  --top: #ffb300;
  --body: #ffca28;
  --on-top: #000;
  --on-body: #000;
}

.zap-amount-2k {
  --top: #e65100;
  --body: #f57c00;
  --on-top: #fff;
  --on-body: #fff;
}

.zap-amount-5k {
  --top: #c2185b;
  --body: #e91e63;
  --on-top: #fff;
  --on-body: #fff;
}

.zap-amount-10k {
  --top: #d00000;
  --body: #e62117;
  --on-top: #fff;
  --on-body: #fff;
}

.skeleton {
  border-radius: 3px;
  background: var(--plain-line);
  color: transparent !important;
  animation: skeleton 1.6s ease-in-out infinite alternate;
}

@keyframes skeleton {
  to {
    opacity: 0.4;
  }
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
  }
}
`;var bo=`:host {
  all: initial;
}

.dialog {
  --ink: #0f0f0f;
  --paper: #fff;
  --soft: #5b5f66;
  --line: #dcdde0;
  --field: #f3f4f5;
  --edge: #85888f;
  --error: #c00000;
  --good: #e2f4ea;
  --caution-soft: #fff6e5;

  width: 400px;
  max-width: calc(100vw - 16px);
  /* Hangs from the top, so that what appears further down doesn't move the buttons above it. */
  --above: max(8px, min(9dvh, 80px));
  max-height: min(740px, calc(100dvh - var(--above) - 8px));
  margin: var(--above) auto auto;
  padding: 0;
  border: none;
  border-radius: 14px;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
  color-scheme: light;
  font: 15px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Noto Sans JP",
    "Yu Gothic UI", Meiryo, sans-serif;
  text-align: start;

  &.dark {
    --ink: #f1f1f2;
    --paper: #1a1b1e;
    --soft: #a9adb4;
    --line: #36383d;
    --field: #292b30;
    --edge: #7d818a;
    --error: #ff9a90;
    --good: #143d2a;
    --caution-soft: #3a2c12;

    color-scheme: dark;
  }

  &[open] {
    display: flex;
    flex-direction: column;
  }

  &.is-list {
    height: 100dvh;
  }

  &::backdrop {
    background: rgb(0 0 0 / 0.55);
  }
}

input,
select,
textarea {
  font: inherit;
  color: inherit;
}

:focus-visible {
  outline-color: var(--ink);
}

/* Header */

header {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  min-height: 64px;
  padding: 10px 8px;
}

.heading {
  flex: 1;
  min-width: 0;
  padding: 0 10px;

  .back-button:not([hidden]) + & {
    padding-left: 0;
  }
}

.dialog-title {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  line-height: 1.35;
}

.dialog-title:not(.said),
.zapped {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zapped {
  color: var(--soft);
  font-size: 13px;

  & a {
    color: inherit;
    text-decoration: none;
  }

  & a:hover {
    text-decoration: underline;
  }
}

.close-button,
.back-button {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  align-self: flex-start;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 8px;
  font-size: 20px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline-offset: -2px;
  }
}

/* Under every view, and out of the way of what it holds */

.site-link {
  flex-shrink: 0;
  /* Into the space that the view above leaves at its end. */
  margin-top: -6px;
  color: var(--soft);
  font-size: 11px;
  line-height: 24px;
  text-align: center;

  & a {
    display: inline-block;
    padding: 0 10px;
    color: inherit;
    text-decoration: none;
  }

  & a:hover {
    text-decoration: underline;
  }

  /* On a short screen, such as a phone on its side, the form and the QR code need the room. */
  @media (max-height: 500px) {
    display: none;
  }
}

/* Views */

/* The dialog is as high as what it holds. "flex: 1" would start from 0%, which some versions of
   Safari take for 0 there, and then only the header is left. */
.view {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  outline: none;
}

.footer {
  padding: 10px 14px 14px;
  border-top: 1px solid var(--line);
}

.wide {
  width: 100%;
  min-height: 50px;
  border-radius: 8px;
  font-size: 17px;
}

.list-button {
  min-height: 46px;
  margin-top: -4px;
  padding: 8px 14px;
  border: 1.5px solid var(--edge);
  font-size: 15px;
  font-weight: 700;

  &:hover {
    background: var(--field);
  }
}

.secondary-button {
  min-height: 46px;
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--field);
  font-weight: 700;

  &:hover {
    background: var(--line);
  }

  &:disabled {
    opacity: 0.5;
    cursor: progress;
  }
}

.notice {
  margin: 0 14px 12px;
  padding: 10px 14px;
  border-radius: 6px;
  background: var(--good);
  font-weight: 700;
  text-align: center;

  &:empty {
    margin: 0;
    padding: 0;
  }
}

/* The list */

.dialog-list {
  flex: 1 1 auto;
  grid-auto-rows: max-content;
  align-content: start;
  padding: 4px 14px 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;

  &:focus-visible {
    outline-offset: -2px;
  }

  /* The bolt and the words under it stand in the middle of the free space. */
  &.is-empty {
    align-content: center;
  }
}

.card.just-arrived {
  animation: just-arrived 3s ease-out;
}

@keyframes just-arrived {
  0%,
  60% {
    box-shadow: 0 0 0 2px var(--paper), 0 0 0 5px var(--ink);
  }
}

.list-end {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 10px;
  text-align: center;

  &:only-child {
    min-height: 240px;
  }

  &.empty {
    gap: 2px;
    font-weight: 700;
  }

  & .waiting-bolt {
    width: 56px;
    margin-bottom: 16px;
  }

  & .invitation {
    color: var(--soft);
    font-size: 14px;
    font-weight: 400;
  }
}

.loading-spinner {
  width: 26px;
  height: 26px;
  border: 3px solid var(--line);
  border-top-color: var(--ink);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Sending */

.send-view,
.invoice-view {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 14px;
  padding: 4px 18px 18px;
  overflow-y: auto;
  overscroll-behavior: contain;

  & > * {
    flex-shrink: 0;
  }
}

.recipient {
  display: flex;
  align-items: center;
  gap: 11px;
  line-height: 1.35;

  & .avatar {
    width: 40px;
    height: 40px;
  }

  & > div {
    flex: 1;
    min-width: 0;
  }

  & small {
    display: block;
    color: var(--soft);
    font-size: 12px;
  }
}

.recipient-name {
  display: -webkit-box;
  width: fit-content;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: inherit;
  font-weight: 700;
  overflow-wrap: anywhere;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &.skeleton {
    width: 140px;
  }
}

.recipient-address {
  min-height: 17px;
  color: var(--soft);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.about {
  /* Nothing above: the form scrolls, and what is above its edge can't be reached. */
  margin-bottom: -2px;

  & strong {
    display: block;
    overflow-wrap: anywhere;
  }
}

.fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

/* The Zap as it will look, which is also where it is written */

.card.draft {
  border-radius: 10px;

  & .card-top {
    display: block;
    padding: 12px 16px 14px;
  }

  & .you {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 11px;
    line-height: 1.3;

    /* A long name is cut. The button for the login goes below instead, where it has no room. */
    & .sender {
      flex-basis: 70px;
    }

    &.is-nobody .sender {
      flex-basis: auto;
    }

    & .sender-name:focus-visible {
      outline-offset: -2px;
    }
  }

  & .sender-hint {
    display: block;
    font-size: 12px;
    opacity: 0.9;
  }

  & .show-me {
    max-width: 100%;
    min-height: 36px;
    padding: 6px 12px;
    border: 1.5px solid currentColor;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 700;

    &:hover {
      background: rgb(128 132 140 / 0.25);
    }

    &[aria-disabled="true"] {
      opacity: 0.6;
      cursor: progress;
    }
  }

  & .avatar {
    width: 36px;
    height: 36px;
    margin: 0;
  }

  & .comment {
    display: block;
    width: 100%;
    min-height: 78px;
    max-height: 200px;
    padding: 13px 16px 14px;
    border: none;
    border-radius: 0;
    background: none;
    /* An iPhone zooms in on smaller text than this. */
    font-size: 16px;
    resize: none;

    &::placeholder {
      color: inherit;
      opacity: 0.85;
    }

    &:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -5px;
    }
  }
}

.card.draft.big .comment {
  font-size: 19px;
}

.sats {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin-top: 8px;
  font-size: 46px;
  font-weight: 900;
  line-height: 1.1;
  letter-spacing: -0.02em;
  cursor: text;

  & small {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0;
  }

  &.is-long {
    font-size: 28px;
  }
}

/* The input is as wide as what is in it, because the invisible copy next to it is. */
.typed {
  display: inline-grid;
  min-width: 1.2em;
  max-width: calc(100% - 50px);
  border-bottom: 2px dashed color-mix(in srgb, currentColor 60%, transparent);

  &:focus-within {
    border-bottom-style: solid;
    border-bottom-color: currentColor;
  }

  & > * {
    grid-area: 1 / 1;
    min-width: 0;
    padding: 0 2px 2px 0;
    font-variant-numeric: tabular-nums;
  }

  & span {
    visibility: hidden;
    white-space: pre;
  }

  & input {
    width: 0;
    min-width: 100%;
    border: none;
    border-radius: 0;
    background: none;
    letter-spacing: inherit;
    line-height: inherit;

    &:focus-visible {
      outline: none;
    }

    &::selection {
      background: var(--on-top, var(--ink));
      color: var(--top, var(--paper));
    }
  }
}

/* The scale. Each stop is a radio button, so a finger that scrolls past can't change the amount. */

.scale {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--stops), minmax(0, 1fr));
  margin: 0;
  padding: 0;
  border: none;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}

.stop {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 50px;
  color: var(--soft);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &::before {
    content: "";
    position: absolute;
    top: 11px;
    right: 0;
    left: 0;
    height: 10px;
    background: var(--top, var(--line));
  }

  &:first-of-type::before {
    border-radius: 5px 0 0 5px;
  }

  &:last-of-type::before {
    border-radius: 0 5px 5px 0;
  }

  & input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  & span {
    padding: 0 5px 1px;
    border-radius: 4px;
  }

  &:hover {
    color: var(--ink);
  }

  & input:checked + span {
    color: var(--ink);
    font-weight: 900;
  }

  & input:focus-visible + span {
    outline: 2px solid var(--ink);
  }
}

.knob {
  position: absolute;
  top: 2px;
  left: calc((var(--at) + 0.5) * 100% / var(--stops));
  width: 28px;
  height: 28px;
  margin-left: -14px;
  border: 7px solid var(--top, var(--edge));
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 1.5px var(--paper), 0 2px 7px rgb(0 0 0 / 0.4);
  pointer-events: none;
  transition: left 0.12s;
}

.check {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 32px;
  cursor: pointer;

  & input {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--ink);
  }
}

.consent {
  display: grid;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 8px;
  border-left: 5px solid #ffb300;
  background: var(--caution-soft);
  font-size: 14px;

  & .check {
    font-weight: 700;
  }
}

.fine {
  display: grid;
  gap: 4px;
  color: var(--soft);
  font-size: 13px;
  line-height: 1.55;
}

.error {
  color: var(--error);
  font-weight: 700;
  overflow-wrap: anywhere;

  &:empty {
    display: none;
  }
}

/* Paying */

.invoice-view {
  gap: 10px;
}

.due {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 12px;
  padding: 12px 16px;
  background: var(--top, var(--plain));
  color: var(--on-top, inherit);

  & .amount {
    margin: 0;
    font-size: 29px;
  }

  & .payee {
    min-width: 0;
    font-size: 13px;
    overflow-wrap: anywhere;
  }
}

.qr {
  align-self: center;
  width: min(256px, 100%);
  padding: 4px;
  border-radius: 8px;
  background: #fff;
  color: #000;
  cursor: pointer;

  & svg {
    display: block;
    width: 100%;
  }
}

.status {
  font-size: 13.5px;
}

.invoice-view .zap-button {
  min-height: 48px;
  border-radius: 8px;
}

.pay-row {
  display: flex;
  gap: 8px;

  & > select {
    flex: 1 1 172px;
  }

  /* On the smallest screens the name in the select gives way, and not this. */
  & > a {
    flex: 1 1 140px;
    padding: 8px 10px;
    white-space: nowrap;
  }

  & .secondary-button {
    display: grid;
    place-items: center;
    color: inherit;
    text-decoration: none;
  }
}

select {
  width: 100%;
  min-width: 0;
  min-height: 48px;
  padding: 8px 10px;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--paper);
  font-size: 16px;
}
`;var nn=`/* The small bolt where no Zap has arrived yet. Its gray stands out from light and from dark. */

.waiting-bolt {
  display: block;
  flex-shrink: 0;

  & .body {
    fill: #7f828a;
    stroke: #7f828a;
    stroke-linejoin: round;
    stroke-width: 11;
  }

  & .face {
    fill: #fff;
    animation: look-around 6s ease-in-out var(--loops, infinite);
  }

  & .eyes {
    transform-origin: 33.5px 32px;
    animation: blink 6s ease-in-out var(--loops, infinite);
  }

  & .mouth {
    fill: none;
    stroke: #fff;
    stroke-linecap: round;
    stroke-width: 1.6;
  }
}

@keyframes blink {
  0%,
  44%,
  48%,
  90%,
  94%,
  100% {
    transform: none;
  }

  46%,
  92% {
    transform: scaleY(0.18);
  }
}

@keyframes look-around {
  0%,
  18%,
  72%,
  100% {
    transform: none;
  }

  26%,
  42% {
    transform: translateX(-2px);
  }

  52%,
  66% {
    transform: translateX(2px);
  }
}
`;var cc=.18,lc=.4;function wo(t){if(!t.startsWith("rgb")){let s=h("span",{hidden:!0});s.style.color=`color-mix(in srgb, ${t}, ${t})`,document.documentElement.append(s),t=getComputedStyle(s).color.replace("color(srgb",""),s.remove()}let e=t.startsWith("rgb")?255:1,[n=0,i=0,r=0,o=1]=(t.match(/[\d.]+(?:e-?\d+)?/gi)??[]).map(Number);return{luminance:wn([n,i,r].map(s=>s/e)),alpha:o}}function dc(t){for(let e=t;e;e=e.parentElement){let{backgroundColor:n,backgroundImage:i}=getComputedStyle(e);if(i!=="none")return;let{luminance:r,alpha:o}=wo(n);if(o>.5)return r}}function rn(t){let e=wo(getComputedStyle(t).color).luminance;return e<=cc?"light":e>lc||e>(dc(t)??1)?"dark":"light"}function xo(t){let e=h("span",{class:"theme-sensor"});return e.setAttribute("aria-hidden","true"),e.addEventListener("transitionend",t),e}var vo="http://www.w3.org/2000/svg";function yt(t,e,n=!1){let i=document.createElementNS(vo,"svg");i.setAttribute("class",`icon ${t}`),i.setAttribute("viewBox","0 0 24 24"),i.setAttribute("aria-hidden","true");let r=document.createElementNS(vo,"path");return r.setAttribute("d",e),r.setAttribute(n?"fill":"stroke","none"),r.setAttribute(n?"stroke":"fill","currentColor"),n&&r.setAttribute("stroke-width","2.4"),i.append(r),i}var nt=()=>yt("bolt","M13.5 1.5 4 13.6h6.2L8.8 22.5 20 9.6h-7z"),Eo=()=>yt("cross","m5 5 14 14M19 5 5 19",!0),Ao=()=>yt("arrow-left","M20 12H5m7-7-7 7 7 7",!0),So=()=>yt("chevron-down","m5 9 7 7 7-7",!0),To=()=>yt("arrow-turn","M5 4v11h13m-5-5 5 5-5 5",!0);var Be=(t=>(t[t.Border=-1]="Border",t[t.Data=0]="Data",t[t.Function=1]="Function",t[t.Position=2]="Position",t[t.Timing=3]="Timing",t[t.Alignment=4]="Alignment",t))(Be||{}),fc=[0,1],Ro=[1,0],Lo=[2,3],Co=[3,2],hc={L:fc,M:Ro,Q:Lo,H:Co},uc=/^\d*$/,pc=/^[A-Z0-9 $%*+./:-]*$/,Si="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:",Li=1,Ci=40,ko=3,gc=3,on=40,mc=10,Po=[[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],[-1,13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]],_o=[[-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],[-1,1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],[-1,1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]],Ti=class{constructor(e,n,i,r){if(this.version=e,this.ecc=n,e<Li||e>Ci)throw new RangeError("Version value out of range");if(r<-1||r>7)throw new RangeError("Mask value out of range");this.size=e*4+17;let o=Array.from({length:this.size}).fill(!1);for(let a=0;a<this.size;a++)this.modules.push(o.slice()),this.types.push(o.map(()=>0));this.drawFunctionPatterns();let s=this.addEccAndInterleave(i);if(this.drawCodewords(s),r===-1){let a=1e9;for(let l=0;l<8;l++){this.applyMask(l),this.drawFormatBits(l);let c=this.getPenaltyScore();c<a&&(r=l,a=c),this.applyMask(l)}}this.mask=r,this.applyMask(r),this.drawFormatBits(r)}size;mask;modules=[];types=[];getModule(e,n){return e>=0&&e<this.size&&n>=0&&n<this.size&&this.modules[n][e]}drawFunctionPatterns(){for(let i=0;i<this.size;i++)this.setFunctionModule(6,i,i%2===0,Be.Timing),this.setFunctionModule(i,6,i%2===0,Be.Timing);this.drawFinderPattern(3,3),this.drawFinderPattern(this.size-4,3),this.drawFinderPattern(3,this.size-4);let e=this.getAlignmentPatternPositions(),n=e.length;for(let i=0;i<n;i++)for(let r=0;r<n;r++)i===0&&r===0||i===0&&r===n-1||i===n-1&&r===0||this.drawAlignmentPattern(e[i],e[r]);this.drawFormatBits(0),this.drawVersion()}drawFormatBits(e){let n=this.ecc[1]<<3|e,i=n;for(let o=0;o<10;o++)i=i<<1^(i>>>9)*1335;let r=(n<<10|i)^21522;for(let o=0;o<=5;o++)this.setFunctionModule(8,o,xe(r,o));this.setFunctionModule(8,7,xe(r,6)),this.setFunctionModule(8,8,xe(r,7)),this.setFunctionModule(7,8,xe(r,8));for(let o=9;o<15;o++)this.setFunctionModule(14-o,8,xe(r,o));for(let o=0;o<8;o++)this.setFunctionModule(this.size-1-o,8,xe(r,o));for(let o=8;o<15;o++)this.setFunctionModule(8,this.size-15+o,xe(r,o));this.setFunctionModule(8,this.size-8,!0)}drawVersion(){if(this.version<7)return;let e=this.version;for(let i=0;i<12;i++)e=e<<1^(e>>>11)*7973;let n=this.version<<12|e;for(let i=0;i<18;i++){let r=xe(n,i),o=this.size-11+i%3,s=Math.floor(i/3);this.setFunctionModule(o,s,r),this.setFunctionModule(s,o,r)}}drawFinderPattern(e,n){for(let i=-4;i<=4;i++)for(let r=-4;r<=4;r++){let o=Math.max(Math.abs(r),Math.abs(i)),s=e+r,a=n+i;s>=0&&s<this.size&&a>=0&&a<this.size&&this.setFunctionModule(s,a,o!==2&&o!==4,Be.Position)}}drawAlignmentPattern(e,n){for(let i=-2;i<=2;i++)for(let r=-2;r<=2;r++)this.setFunctionModule(e+r,n+i,Math.max(Math.abs(r),Math.abs(i))!==1,Be.Alignment)}setFunctionModule(e,n,i,r=Be.Function){this.modules[n][e]=i,this.types[n][e]=r}addEccAndInterleave(e){let n=this.version,i=this.ecc;if(e.length!==sn(n,i))throw new RangeError("Invalid argument");let r=_o[i[0]][n],o=Po[i[0]][n],s=Math.floor(ki(n)/8),a=r-s%r,l=Math.floor(s/r),c=[],d=Tc(o);for(let u=0,p=0;u<r;u++){let g=e.slice(p,p+l-o+(u<a?0:1));p+=g.length;let m=kc(g,d);u<a&&g.push(0),c.push(g.concat(m))}let f=[];for(let u=0;u<c[0].length;u++)c.forEach((p,g)=>{(u!==l-o||g>=a)&&f.push(p[u])});return f}drawCodewords(e){if(e.length!==Math.floor(ki(this.version)/8))throw new RangeError("Invalid argument");let n=0;for(let i=this.size-1;i>=1;i-=2){i===6&&(i=5);for(let r=0;r<this.size;r++)for(let o=0;o<2;o++){let s=i-o,l=(i+1&2)===0?this.size-1-r:r;!this.types[l][s]&&n<e.length*8&&(this.modules[l][s]=xe(e[n>>>3],7-(n&7)),n++)}}}applyMask(e){if(e<0||e>7)throw new RangeError("Mask value out of range");for(let n=0;n<this.size;n++)for(let i=0;i<this.size;i++){let r;switch(e){case 0:r=(i+n)%2===0;break;case 1:r=n%2===0;break;case 2:r=i%3===0;break;case 3:r=(i+n)%3===0;break;case 4:r=(Math.floor(i/3)+Math.floor(n/2))%2===0;break;case 5:r=i*n%2+i*n%3===0;break;case 6:r=(i*n%2+i*n%3)%2===0;break;case 7:r=((i+n)%2+i*n%3)%2===0;break;default:throw new Error("Unreachable")}!this.types[n][i]&&r&&(this.modules[n][i]=!this.modules[n][i])}}getPenaltyScore(){let e=0;for(let o=0;o<this.size;o++){let s=!1,a=0,l=[0,0,0,0,0,0,0];for(let c=0;c<this.size;c++)this.modules[o][c]===s?(a++,a===5?e+=ko:a>5&&e++):(this.finderPenaltyAddHistory(a,l),s||(e+=this.finderPenaltyCountPatterns(l)*on),s=this.modules[o][c],a=1);e+=this.finderPenaltyTerminateAndCount(s,a,l)*on}for(let o=0;o<this.size;o++){let s=!1,a=0,l=[0,0,0,0,0,0,0];for(let c=0;c<this.size;c++)this.modules[c][o]===s?(a++,a===5?e+=ko:a>5&&e++):(this.finderPenaltyAddHistory(a,l),s||(e+=this.finderPenaltyCountPatterns(l)*on),s=this.modules[c][o],a=1);e+=this.finderPenaltyTerminateAndCount(s,a,l)*on}for(let o=0;o<this.size-1;o++)for(let s=0;s<this.size-1;s++){let a=this.modules[o][s];a===this.modules[o][s+1]&&a===this.modules[o+1][s]&&a===this.modules[o+1][s+1]&&(e+=gc)}let n=0;for(let o of this.modules)n=o.reduce((s,a)=>s+(a?1:0),n);let i=this.size*this.size,r=Math.ceil(Math.abs(n*20-i*10)/i)-1;return e+=r*mc,e}getAlignmentPatternPositions(){if(this.version===1)return[];{let e=Math.floor(this.version/7)+2,n=this.version===32?26:Math.ceil((this.version*4+4)/(e*2-2))*2,i=[6];for(let r=this.size-7;i.length<e;r-=n)i.splice(1,0,r);return i}}finderPenaltyCountPatterns(e){let n=e[1],i=n>0&&e[2]===n&&e[3]===n*3&&e[4]===n&&e[5]===n;return(i&&e[0]>=n*4&&e[6]>=n?1:0)+(i&&e[6]>=n*4&&e[0]>=n?1:0)}finderPenaltyTerminateAndCount(e,n,i){return e&&(this.finderPenaltyAddHistory(n,i),n=0),n+=this.size,this.finderPenaltyAddHistory(n,i),this.finderPenaltyCountPatterns(i)}finderPenaltyAddHistory(e,n){n[0]===0&&(e+=this.size),n.pop(),n.unshift(e)}};function ve(t,e,n){if(e<0||e>31||t>>>e)throw new RangeError("Value out of range");for(let i=e-1;i>=0;i--)n.push(t>>>i&1)}function xe(t,e){return(t>>>e&1)!==0}var bt=class{constructor(e,n,i){if(this.mode=e,this.numChars=n,this.bitData=i,n<0)throw new RangeError("Invalid argument");this.bitData=i.slice()}getData(){return this.bitData.slice()}},yc=[1,10,12,14],bc=[2,9,11,13],wc=[4,8,16,16];function Io(t,e){return t[Math.floor((e+7)/17)+1]}function No(t){let e=[];for(let n of t)ve(n,8,e);return new bt(wc,t.length,e)}function xc(t){if(!Mo(t))throw new RangeError("String contains non-numeric characters");let e=[];for(let n=0;n<t.length;){let i=Math.min(t.length-n,3);ve(Number.parseInt(t.substring(n,n+i),10),i*3+1,e),n+=i}return new bt(yc,t.length,e)}function vc(t){if(!Bo(t))throw new RangeError("String contains unencodable characters in alphanumeric mode");let e=[],n;for(n=0;n+2<=t.length;n+=2){let i=Si.indexOf(t.charAt(n))*45;i+=Si.indexOf(t.charAt(n+1)),ve(i,11,e)}return n<t.length&&ve(Si.indexOf(t.charAt(n)),6,e),new bt(bc,t.length,e)}function Ec(t){return t===""?[]:Mo(t)?[xc(t)]:Bo(t)?[vc(t)]:[No(Sc(t))]}function Mo(t){return uc.test(t)}function Bo(t){return pc.test(t)}function Ac(t,e){let n=0;for(let i of t){let r=Io(i.mode,e);if(i.numChars>=1<<r)return Number.POSITIVE_INFINITY;n+=4+r+i.bitData.length}return n}function Sc(t){t=encodeURI(t);let e=[];for(let n=0;n<t.length;n++)t.charAt(n)!=="%"?e.push(t.charCodeAt(n)):(e.push(Number.parseInt(t.substring(n+1,n+3),16)),n+=2);return e}function ki(t){if(t<Li||t>Ci)throw new RangeError("Version number out of range");let e=(16*t+128)*t+64;if(t>=2){let n=Math.floor(t/7)+2;e-=(25*n-10)*n-55,t>=7&&(e-=36)}return e}function sn(t,e){return Math.floor(ki(t)/8)-Po[e[0]][t]*_o[e[0]][t]}function Tc(t){if(t<1||t>255)throw new RangeError("Degree out of range");let e=[];for(let i=0;i<t-1;i++)e.push(0);e.push(1);let n=1;for(let i=0;i<t;i++){for(let r=0;r<e.length;r++)e[r]=Ri(e[r],n),r+1<e.length&&(e[r]^=e[r+1]);n=Ri(n,2)}return e}function kc(t,e){let n=e.map(i=>0);for(let i of t){let r=i^n.shift();n.push(0),e.forEach((o,s)=>n[s]^=Ri(o,r))}return n}function Ri(t,e){if(t>>>8||e>>>8)throw new RangeError("Byte out of range");let n=0;for(let i=7;i>=0;i--)n=n<<1^(n>>>7)*285,n^=(e>>>i&1)*t;return n}function Rc(t,e,n=1,i=40,r=-1,o=!0){if(!(Li<=n&&n<=i&&i<=Ci)||r<-1||r>7)throw new RangeError("Invalid value");let s,a;for(s=n;;s++){let f=sn(s,e)*8,u=Ac(t,s);if(u<=f){a=u;break}if(s>=i)throw new RangeError("Data too long")}for(let f of[Ro,Lo,Co])o&&a<=sn(s,f)*8&&(e=f);let l=[];for(let f of t){ve(f.mode[0],4,l),ve(f.numChars,Io(f.mode,s),l);for(let u of f.getData())l.push(u)}let c=sn(s,e)*8;ve(0,Math.min(4,c-l.length),l),ve(0,(8-l.length%8)%8,l);for(let f=236;l.length<c;f^=253)ve(f,8,l);let d=Array.from({length:Math.ceil(l.length/8)},()=>0);return l.forEach((f,u)=>d[u>>>3]|=f<<7-(u&7)),new Ti(s,e,d,r)}function Oo(t,e){let{ecc:n="L",boostEcc:i=!1,minVersion:r=1,maxVersion:o=40,maskPattern:s=-1,border:a=1}=e||{},l=typeof t=="string"?Ec(t):Array.isArray(t)?[No(t)]:void 0;if(!l)throw new Error(`uqr only supports encoding string and binary data, but got: ${typeof t}`);let c=Rc(l,hc[n],r,o,s,i),d=Lc({version:c.version,maskPattern:c.mask,size:c.size,data:c.modules,types:c.types},a);return e?.invert&&(d.data=d.data.map(f=>f.map(u=>!u))),e?.onEncoded?.(d),d}function Lc(t,e=1){if(!e)return t;let{size:n}=t,i=n+e*2;t.size=i,t.data.forEach(o=>{for(let s=0;s<e;s++)o.unshift(!1),o.push(!1)});for(let o=0;o<e;o++)t.data.unshift(Array.from({length:i},s=>!1)),t.data.push(Array.from({length:i},s=>!1));let r=Be.Border;t.types.forEach(o=>{for(let s=0;s<e;s++)o.unshift(r),o.push(r)});for(let o=0;o<e;o++)t.types.unshift(Array.from({length:i},s=>r)),t.types.push(Array.from({length:i},s=>r));return t}function Ho(t){let{data:e,size:n}=Oo(t,{border:2}),i=e.flatMap((a,l)=>a.map((c,d)=>c?`M${d} ${l}h1v1h-1z`:"")).join(""),r="http://www.w3.org/2000/svg",o=document.createElementNS(r,"svg");o.setAttribute("viewBox",`0 0 ${n} ${n}`),o.setAttribute("shape-rendering","crispEdges");let s=document.createElementNS(r,"path");return s.setAttribute("d",i),o.append(s),o}var Do="anyzap.wallet",Cc=1e3,an=class{#t=h("span",{class:"number"});#i=h("small");#n=h("div",{class:"payee"});#e=h("div",{},this.#n,h("div",{class:"amount"},this.#t,this.#i));#r=h("div",{class:"qr",onclick:()=>this.#L()});#d=h("button",{type:"button",class:"secondary-button",onclick:()=>this.#L()});#a=h("button",{type:"button",class:"zap-button",onclick:()=>this.#E()});#o=h("option",{value:Hn});#l=h("select",{name:"wallet"},this.#o);#s=h("a");#c=h("div",{class:"pay-row"},this.#l,this.#s);#u=h("p",{class:"status",role:"status"});#p;#y;#g;#h;#b;#m=0;#f;#w;element=h("div",{class:"invoice-view"},this.#e,this.#r,this.#u,this.#a,this.#c,this.#d);constructor(e,n,i){this.#p=e,this.#y=n,this.#g=i,this.#r.setAttribute("aria-hidden","true"),this.#a.textContent=e.browserWallet,this.#s.textContent=e.openWallet,this.#l.append(...Dn.map(([o,s])=>h("option",{value:s},o))),this.#l.setAttribute("aria-label",e.wallet);let r=Pc(Do);Dn.some(([,o])=>o===r)&&(this.#l.value=r),this.#l.addEventListener("change",()=>this.#A()),this.#s.addEventListener("click",()=>_c(Do,this.#l.value)),this.#s.addEventListener("pointerenter",()=>this.#A()),this.#s.addEventListener("focus",()=>{this.#A(),this.#s.hidden&&this.#a.focus()})}show(e){this.#x(),this.#h=e,this.#v();let n=e.msats/1e3;this.#t.textContent=re(n),this.#i.textContent=` ${J(n)}`,this.#e.className=["card due",...Fe(n,this.#y)].join(" "),this.#n.textContent=this.#p.payTo(e.payee),this.#r.replaceChildren(Ho(`lightning:${e.bolt11}`.toUpperCase())),this.#d.textContent=this.#p.copy,this.#u.textContent=this.#p.waiting,this.#A()}refresh(){!this.#h||!this.#c.hidden||!this.#a.hidden||!window.webln||(this.#f=setTimeout(()=>{this.#f=void 0,this.#v()},Cc),this.#v(),this.#A())}clear(){this.#x(),this.#h=void 0}#x(){clearTimeout(this.#f),clearTimeout(this.#w),this.#f=void 0}#v(){let e=this.#b!==void 0&&this.#b===this.#h;this.#a.disabled=e||this.#m>0||this.#f!==void 0}#A(){let e=!!window.webln,n=matchMedia("(any-pointer: coarse)").matches;this.#a.hidden=!e,this.#c.hidden=!n,this.#d.className=n||e?"secondary-button":"zap-button",this.#o.textContent=e?this.#p.otherWallet:this.#p.defaultWallet,this.#s.hidden=e&&this.#l.value===Hn,this.#s.className=e?"secondary-button":"zap-button",this.#s.href=this.#l.value+(this.#h?.bolt11??"")}async#L(){let e=this.#h;if(!e)return;let n;try{await navigator.clipboard.writeText(e.bolt11),n=this.#p.copied}catch{n=this.#p.copyFailed}e===this.#h&&(this.#d.textContent=n,clearTimeout(this.#w),this.#w=setTimeout(()=>this.#d.textContent=this.#p.copy,2e3))}async#E(){let{webln:e}=window,n=this.#h;if(!(!e||!n)){this.#b=n,this.#v(),this.#u.textContent=this.#p.waiting;try{if(await e.enable(),n!==this.#h)return;this.#m++;try{await e.sendPayment(n.bolt11)}finally{this.#m--}n===this.#h&&this.#g()}catch{n===this.#h&&(this.#u.textContent=this.#p.browserWalletFailed)}finally{this.#b===n&&(this.#b=void 0),this.#v()}}}};function Pc(t){try{return localStorage.getItem(t)}catch{return null}}function _c(t,e){try{localStorage.setItem(t,e)}catch{}}var $o=/^(?:([\w.+-]+)@)?([\w_-]+(\.[\w_-]+)+)$/;var Ic;try{Ic=fetch}catch{}function Bc({ttlMs:t=3e5,timeoutMs:e=5e3}={}){let n=new Map;return async(i,r)=>{let o=i?.match($o);if(!o)return;let[s,a="_",l]=o,c=`https://${l}/.well-known/nostr.json?name=${encodeURIComponent(a)}`,d=n.get(c);if(!d||d.expiresAt<=Date.now()){let f={pubkey:Oc(c,a,e),expiresAt:1/0};n.set(c,f),f.pubkey.then(u=>{u===void 0?n.delete(c):f.expiresAt=Date.now()+t}),d=f}return await d.pubkey===r?s.replace(/^_@/,"@"):void 0}}var Zo=Bc();async function Oc(t,e,n){try{let i=await fetch(t,{redirect:"manual",credentials:"omit",signal:AbortSignal.timeout(n)});if(i.status!==200)return;let{names:r}=await i.json(),o=r[e];return typeof o=="string"?o:void 0}catch{return}}var wt='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="%23b9bcc2" d="M0 0h48v48H0z"/><circle cx="24" cy="19" r="8" fill="%23fff"/><path d="M8 48c0-13 8-19 16-19s16 6 16 19z" fill="%23fff"/></svg>%0A';function Re(t){let e=h("img",{class:"avatar",src:wt,alt:"",width:t,height:t,loading:"lazy",referrerPolicy:"no-referrer"});return e.addEventListener("error",()=>{e.src!==wt&&(e.src=wt)}),e}function Le(t,e){t.src=De(e)??wt}var it=class{receipt;element;#t;#i;constructor(e,n){this.receipt=e,this.#t=n;let{sender:i,comment:r,msats:o,createdAt:s}=e,a=ot(o),{text:l,language:c}=n,d=Re(44),f=i?Dc(Uo(i),d):d,u=h(i?"a":"span",{class:"sender-name"}),p=h("span",{class:"sender-id"});i?(f.tabIndex=-1,f.setAttribute("aria-hidden","true"),Object.assign(u,{href:Uo(i),target:"_blank",rel:"noopener noreferrer"}),this.#e(i,d,u,p)):u.textContent=l.anonymousSender;let g=new Date(s*1e3),m=h("time",{dateTime:g.toISOString(),title:g.toLocaleString()},Bi(s,c));this.#i=h("span",{class:"unverified",title:l.unverifiedHint,hidden:!0},l.unverified),this.element=h("li",{class:"card"},h("div",{class:"card-top"},h("div",{class:"from"},f,h("div",{class:"sender"},u,h("div",{class:"sender-details"},m,this.#i,p))),h("div",{class:"amount"},h("span",{class:"number"},a),h("small",{},` ${J(a)}`))),r?h("p",{class:"comment"},r):void 0,this.#n())}setVerified(e){this.#i.hidden=e!==!1,this.element.className=["card",...e?Fe(this.receipt.msats/1e3,this.#t.amountColors):[],...e===!1?["is-unverified"]:[]].join(" ")}#n(){let{references:e,text:n}=this.#t,i=this.receipt.zappedAddress??this.receipt.zappedEventId;if(!e||!i)return;let r=h("span",{},n.openPost),o=h("a",{class:"reference",target:"_blank",rel:"noopener noreferrer"},To(),r),s=({text:l,url:c})=>{o.href=c,r.textContent=l},a=yo(i);return a&&(o.href=a),e.watch(i,s),o}#e(e,n,i,r){let{profiles:o,relays:s,signal:a,text:l,checkNames:c}=this.#t;i.classList.add("skeleton"),i.textContent="...";let d=g=>{i.classList.remove("skeleton"),i.textContent=g??l.nameless,i.title=g??"",g||(r.textContent=ke(Ee(e)))},f,u,p=o.watch(e,g=>{let{nip05:m}=g;m!==f&&(u=void 0),r.textContent="",d(g.name),u&&(r.textContent=u),Le(n,g.picture),!(!c||m===f)&&(f=m,Zo(m,e).then(w=>{a.aborted||m!==f||(w?r.textContent=u=w:f=void 0)}))});a.addEventListener("abort",p),o.load(e,s,{fast:!0,preferRelays:s.length>0}).then(()=>{o.get(e)||d(void 0)})}},Uo=t=>`https://njump.me/${rr({pubkey:t})}`;function Dc(t,e){return h("a",{href:t,target:"_blank",rel:"noopener noreferrer"},e)}var $c="http://www.w3.org/2000/svg";function rt(t,e,...n){let i=document.createElementNS($c,t);for(let[r,o]of Object.entries(e))i.setAttribute(r,o);return i.append(...n),i}var zo=t=>rt("circle",{cx:t,cy:"32",r:"2.5"});function cn(){return rt("svg",{class:"waiting-bolt",viewBox:"11 8 45 54","aria-hidden":"true"},rt("path",{class:"body",d:"M35 14 17 36h14l-3 20 22-26H35z"}),rt("g",{class:"face"},rt("g",{class:"eyes"},zo("28"),zo("39")),rt("path",{class:"mouth",d:"M31.5 36.5q2 2 4 0"})))}function ln({empty:[t,e]}){return[h("div",{},t),h("div",{class:"invitation"},e)]}var dn=class{#t;#i=[];#n=h("li",{class:"list-end"});#e;#r;#d="";#a=!1;#o=!1;element=h("ul",{class:"cards dialog-list",tabIndex:0},this.#n);constructor(e){this.#t=e,this.element.setAttribute("aria-label",e.text.received),this.element.setAttribute("role","list"),this.#e=new IntersectionObserver(n=>{n.some(i=>i.isIntersecting)&&this.#s()},{root:this.element,rootMargin:"400px"}),e.signal.addEventListener("abort",()=>this.#e.disconnect())}start(e){if(!e?.seeded){this.#s();return}e.isDone?this.#c(this.#i.length===0?"empty":"nothing"):this.#e.observe(this.#n)}resume(){this.#a?this.#o=!0:this.#s()}add(e){let n=new it(e,this.#t),i=this.#i.findIndex(({receipt:r})=>r.createdAt<e.createdAt);i===-1&&(i=this.#i.length),this.element.insertBefore(n.element,this.#i[i]?.element??this.#n),this.#i.splice(i,0,n),this.#l(n),this.#n.classList.contains("empty")&&this.#c("nothing")}setPayee(e){this.#r=e,this.#i.forEach(n=>this.#l(n))}#l(e){let n=this.#r;e.setVerified(n===void 0?void 0:n!==null&&Vt(e.receipt,n))}highlight(e){let n=this.#i.find(({receipt:{id:i}})=>i===e.id);n&&(n.element.classList.add("just-arrived"),n.element.scrollIntoView({block:"nearest"}))}async#s(){if(this.#a)return;this.#a=!0,this.#o=!1,this.#e.unobserve(this.#n),this.#c("loading");let e=await this.#t.feed.loadMore().catch(n=>(this.#d=Ne(n,this.#t.text),"failed"));if(this.#a=!1,!this.#t.signal.aborted){if(this.#o)return this.#s();(e==="more"||e==="end")&&this.#t.onPageLoaded?.(e),e==="more"?this.#e.observe(this.#n):e==="unreachable"?this.#c("unreachable"):e==="failed"?this.#c("failed"):this.#c(this.#i.length===0?"empty":"nothing")}}#c(e){let{text:n}=this.#t;this.#n.className=`list-end ${e}`,this.#n.hidden=e==="nothing",this.element.classList.toggle("is-empty",e==="empty");let i={loading:[h("div",{class:"loading-spinner",role:"img",label:n.loading})],nothing:[],failed:[h("div",{role:"alert"},this.#d)],empty:[cn(),...ln(n)],unreachable:[h("div",{role:"alert"},n.unreachable),h("button",{type:"button",class:"secondary-button",onclick:()=>{this.#s()}},n.retry)]};this.#n.replaceChildren(...i[e])}};var fn=class{#t;#i=h("span",{});#n=h("small",{},"sats");input=h("input",{type:"text",name:"amount",inputMode:"numeric",autocomplete:"off",maxLength:14});element;constructor(e,n){this.#t=n;let{input:i}=this;i.setAttribute("aria-label",e),this.#i.setAttribute("aria-hidden","true"),this.element=h("label",{class:"sats"},h("span",{class:"typed"},this.#i,i),this.#n),i.addEventListener("input",r=>{r.isComposing||this.#e(),this.#r(),n()}),i.addEventListener("compositionend",()=>{this.#e(),this.#r(),n()})}get sats(){return Mi(this.input.value)}set sats(e){this.input.value=re(e),this.#r(),this.#t()}#e(){let{input:e}=this,{sats:n}=this;if(Number.isNaN(n))return;let i=(e.value.slice(e.selectionEnd??e.value.length).normalize("NFKC").match(/\d/g)??[]).length,r=re(n);if(r===e.value)return;let o=r.length;for(let s=i;s>0&&o>0;o--)/\d/.test(r[o-1])&&s--;e.value=r,e.setSelectionRange(o,o)}#r(){this.#i.textContent=this.input.value,this.#n.textContent=J(this.sats),this.element.classList.toggle("is-long",this.input.value.length>7)}};var Zc=8;function Uc(t){let e=X.findIndex(r=>t<r);if(e===0)return 0;if(e===-1)return X.length-1;let[n,i]=[X[e-1],X[e]];return e-1+Math.log(t/n)/Math.log(i/n)}var zc=t=>t>=1e3?`${t/1e3}k`:String(t),hn=class{#t;#i;#n;#e=h("span",{class:"knob"});element;constructor(e,n,i){this.#t=i,this.#i=n,this.#n=X.map(r=>{let o=h("input",{type:"radio",name:"scale",value:String(r),label:`${re(r)} ${J(r)}`});return o.addEventListener("change",()=>i(r)),o}),this.element=h("fieldset",{class:"scale"},h("legend",{class:"said"},e),...this.#n.map((r,o)=>h("label",{class:`stop ${this.#r(X[o])}`},r,h("span",{},zc(X[o])))),this.#e),this.element.style.setProperty("--stops",String(X.length)),this.#d()}show(e){this.#n.forEach((n,i)=>n.checked=X[i]===e),this.#e.hidden=!(e>0),!this.#e.hidden&&(this.#e.className=`knob ${this.#r(e)}`,this.#e.style.setProperty("--at",String(Uc(e))))}#r(e){return this.#i&&lt.find(([n])=>e>=n)?.[1]||""}#d(){let{element:e}=this,n,i=!1;e.addEventListener("pointerdown",r=>{n=r.isPrimary&&r.button===0?r.clientX:void 0,i=!1}),e.addEventListener("pointermove",r=>{if(n===void 0||!r.isPrimary)return;if(r.buttons===0)return void(n=void 0);if(!i&&Math.abs(r.clientX-n)<Zc)return;i=!0,e.setPointerCapture(r.pointerId);let{left:o,width:s}=e.getBoundingClientRect(),a=Math.floor((r.clientX-o)/s*X.length),l=X[Math.min(Math.max(a,0),X.length-1)];this.#n[X.indexOf(l)].checked||this.#t(l)});for(let r of["pointerup","pointercancel"])e.addEventListener(r,()=>{n=void 0,setTimeout(()=>i=!1)});e.addEventListener("click",r=>{i&&r.detail>0&&r.preventDefault()},{capture:!0})}};var qc=3e4,Pi,un=class{#t;#i=Re(36);#n=h("b",{class:"sender-name",tabIndex:-1});#e=h("span",{class:"sender-hint"});#r=h("button",{type:"button",class:"show-me",onclick:()=>{this.#h()}});element;#d=!0;#a=!1;#o=!1;#l;#s;#c=!1;#u;#p;constructor(e){this.#t=e,this.element=h("div",{class:"you"},this.#i,h("div",{class:"sender"},this.#n,this.#e),this.#r),e.signal.addEventListener("abort",()=>this.#u?.()),this.#f()}update(e){let n=this.#t.account(),i=n?n.pubkey:this.#t.allowExtension?Pi:void 0,r=this.#t.allowExtension&&!!window.nostr?.getPublicKey;e===this.#d&&r===this.#a&&i===this.#s||(this.#d=e,this.#a=r,i!==this.#s&&this.#y(i),this.#f())}showExtension(e){Pi=e,this.update(this.#d)}#y(e){let{profiles:n,relays:i,signal:r}=this.#t;this.#s=e,this.#u?.(),this.#u=void 0,!(!e||r.aborted)&&(this.#c=!0,this.#u=n.watch(e,()=>this.#f()),n.load(e,i,{fast:!0,preferRelays:i.length>0}).then(()=>{e===this.#s&&(this.#c=!1,this.#f())}))}get#g(){let e=this.#a||!!this.#t.account();if(!(this.#d&&e))return this.#s?this.#t.logIn?"change":void 0:this.#a?"showName":this.#t.logIn?"logIn":void 0}async#h(){let e=this.#g;if(!(this.#o||!e)){this.#m(!0);try{await(e==="showName"?this.#b():this.#t.logIn()),this.#l=void 0}catch{this.#l=e}this.#m(!1),this.#f()}}async#b(){let e=async()=>{let i=await window.nostr.getPublicKey();if(!/^[0-9a-f]{64}$/.test(i))throw new Error("no public key");if(Pi)return;let r=this.#r.getRootNode().activeElement===this.#r;this.showExtension(i),r&&this.#n.focus()},n=new Promise((i,r)=>setTimeout(r,qc));await Promise.race([e(),n])}#m(e){this.#o=e,this.#r.setAttribute("aria-disabled",String(e))}#f(){let{text:e,profiles:n}=this.#t,i=this.#d?void 0:this.#s,r=i?n.get(i):void 0,o=i!==void 0&&!r&&this.#c,s=this.#g,a=this.#d?e.anonymousSender:e.you;this.#n.textContent=o?"...":i?r?.name??e.nameless:a,this.#n.title=r?.name??"",this.#n.classList.toggle("skeleton",o),this.#e.textContent=i&&!r?.name?ke(Ee(i)):s==="showName"?e.extensionAccount:e.preview;let l=s==="logIn";this.#e.hidden=l,this.element.classList.toggle("is-nobody",l),this.#r.hidden=!s;let c=s!==void 0&&s===this.#l;this.#r.textContent=s?c?e.retry:e[s]:"",s==="change"&&!c?this.#r.setAttribute("aria-label",e.changeAccount):this.#r.removeAttribute("aria-label"),r?.picture!==this.#p&&(this.#p=r?.picture,Le(this.#i,r?.picture))}};var pn=class{#t;#i;#n=Re(40);#e=h("a",{class:"recipient-name skeleton",target:"_blank",rel:"noopener noreferrer"},"...");#r=h("div",{class:"recipient-address"});recipient;#d;#a;#o=h("textarea",{class:"comment",name:"comment",rows:2,maxLength:300});#l;#s;#c=h("input",{type:"checkbox",name:"anonymous"});#u=h("label",{class:"check",hidden:!0},this.#c);#p=h("input",{type:"checkbox",name:"confirm"});#y=h("div",{class:"consent",hidden:!0});#g;#h=h("p",{class:"error",role:"alert"});#b=h("span");#m=h("button",{type:"submit",class:"zap-button wide",disabled:!0},nt(),this.#b);#f=h("p",{hidden:!0});#w=h("p",{role:"status"});#x;#v=!1;#A;#L;#E=!1;#C;#T=!1;#k=!1;element;constructor(e){this.#t=e;let n=this.#i=e.text;this.recipient=h("div",{class:"recipient"},this.#n,h("div",{},h("small",{},n.sendTo),this.#e,this.#r)),this.#a=new fn(n.amount,()=>this.#S()),this.#s=new hn(n.pickAmount,e.amountColors,i=>{this.#k=!0,this.#a.sats=i}),this.#o.placeholder=n.comment,this.#o.setAttribute("aria-label",n.comment),this.#d=new un({...e,logIn:e.logIn?()=>this.#B():void 0}),this.#l=h("div",{class:"card draft"},h("div",{class:"card-top"},this.#d.element,this.#a.element),this.#o),this.#u.append(n.anonymous),this.#c.checked=e.anonymous,this.#c.addEventListener("change",()=>this.#S()),this.#p.addEventListener("change",()=>this.#S()),this.#o.addEventListener("input",()=>this.#H()),this.#g=h("div",{class:"fields"},this.#l,this.#s.element,this.#u,this.#y),this.element=h("form",{class:"send-view",noValidate:!0},e.about,this.#g,this.#h,this.#m,h("button",{type:"button",class:"wide list-button",onclick:()=>e.onList()},n.seeReceived),h("div",{class:"fine"},this.#f,this.#w)),this.element.addEventListener("input",()=>this.#k=!0),this.element.addEventListener("submit",i=>{i.preventDefault(),this.#R()}),this.#a.sats=On,this.refresh()}async#R(){if(this.#m.disabled)return;let e=this.#O();e&&(this.#E=!0,this.#h.textContent="",this.#S(),await this.#t.onSubmit(e),this.#E=!1,this.#C=void 0,this.#S(),this.#h.textContent&&this.#m.focus())}async#B(){if(!this.#t.logIn)return;let e=this.#t.account()?.pubkey;await this.#t.logIn();let n=this.#t.account()?.pubkey;n&&n!==e&&!this.#E&&(this.#c.checked=!1),this.refresh(),this.#S()}refresh(){if(this.#E)return;let e=!!(this.#t.account()??(this.#t.allowExtension&&window.nostr));if(e===this.#T){this.#d.update(this.#I);return}this.#T=e,e&&this.#k&&(this.#c.checked=!0),this.#u.hidden=!e,this.#S()}showProgress(e){this.#C=e,this.#S()}showExtension(e){this.#d.showExtension(e)}reset(){this.#a.sats=On,this.#o.value="",this.#o.style.height="",this.#k=!1}setRecipient(e){this.#L=e,this.#e.href=`https://njump.me/${e}`}setProfile(e){this.#e.classList.remove("skeleton"),this.#e.textContent=e.name??this.#i.nameless,this.#e.title=e.name??"",Le(this.#n,e.picture)}setProvider(e){this.#A=e,this.#r.textContent=e?.label??"",e&&(this.#h.textContent=""),this.#S()}showSplit(e){this.#f.textContent=this.#i.split(e),this.#f.hidden=!1}awaitCheck(){this.#v=!0,this.#S()}setDoubt(e){let{doubts:n,confirmContact:i}=this.#i;if(this.#v=!1,e!==this.#x&&(this.#p.checked=!1),this.#x=e,this.#y.hidden=!e,e){let r=h("label",{class:"check"},this.#p,i);this.#y.replaceChildren(h("p",{},n[e]),r)}this.#S()}focus(){return window.matchMedia("(hover: hover) and (pointer: fine)").matches?(this.#a.input.select(),this.#a.input.focus(),!0):!1}showError(e){this.#e.classList.remove("skeleton"),this.#e.textContent==="..."&&(this.#e.textContent=this.#L?this.#i.nameless:""),!this.#A&&this.#L&&(this.#r.textContent=ke(this.#L)),this.#h.textContent=e}clearError(){this.#h.textContent=""}#O(){let{sats:e}=this.#a,{minMsats:n,maxMsats:i}=this.#A??{minMsats:1e3,maxMsats:1/0};if(!Number.isInteger(e)||!Number.isSafeInteger(e*1e3)||e<1){this.showError(this.#i.wholeSats);return}if(e*1e3<n||e*1e3>i){let r=re(Math.ceil(n/1e3)),o=re(Math.floor(i/1e3));this.showError(this.#i.range(r,o));return}return{msats:e*1e3,comment:this.#o.value.trim(),anonymous:this.#I}}get#I(){return!this.#T||this.#c.checked}#H(){this.#o.clientWidth!==0&&(this.#o.style.height="auto",this.#o.style.height=`${this.#o.scrollHeight}px`)}#S(){let{sats:e}=this.#a;this.#s.show(e),this.#l.className=["card draft",...Fe(e,this.#t.amountColors)].join(" "),this.#H();let n=!this.#y.hidden&&!this.#p.checked;this.#m.disabled=this.#E||!this.#A||this.#v||n,this.#m.classList.toggle("busy",this.#E),this.#g.inert=this.#E;let{gettingInvoice:i,checkingRecipient:r,zapAmount:o,zap:s,publicNamed:a,publicAnonymous:l}=this.#i;this.#d.update(this.#I);let c=this.#I?l:a;this.#w.textContent!==c&&(this.#w.textContent=c);let d=e>0?o(re(e)):s,f=this.#v&&this.#A!==void 0;this.#b.textContent=this.#E?this.#C??i:f?r:d}};var qo=/^[0-9a-f]{64}$/i,gn,Oe=class{#t=new AbortController;#i=h("div");#n;#e=h("button",{type:"button",class:"back-button"},Ao());#r=h("button",{type:"button",class:"zap-button wide"},nt());#d=h("h2",{id:"title"});#a=h("p",{class:"notice",role:"status"});#o;#l;#s;#c;#u;#p;#y;#g;#h;#b;#m;#f;#w;#x;#v;#A;#L;#E;#C=0;#T;#k;#R=!1;#B;#O;constructor(e,{place:n=document.body,onReceipt:i}={}){let r=this.#p=e.to?en(e.to):void 0,o=Jt(e.target);if(e.signer&&typeof e.signer.signEvent!="function")throw new Error("Invalid signer");let s=e.signer?.pubkey;if(s!==void 0&&!qo.test(s))throw new Error("Invalid signer pubkey");let{client:a,profiles:l,cache:c}=ne(),{signal:d}=this.#t,f=Ut(e.lang),u=this.#s=Ye(f),p=e.theme??rn(n);gn?.close(),this.#x=e.signer?{pubkey:s?.toLowerCase(),signEvent:b=>e.signer.signEvent(b)}:void 0,this.#v=!this.#x&&e.login!==!1;let g=this.#v?lo():void 0;g&&(g.look={language:f,theme:p});let m=Gc(e.target,r),w=Qt(e.target,r),v=q(e.relays??[]);this.#c=v.length>0?v:pe,this.#u=m?Ct(m.receiptFilter,v,r):void 0;let _=this.#u?c.getFeed(this.#u,3e5):void 0;this.#B=_,this.#O=this.#c.some(b=>!_?.relays.includes(b)),this.#g=new Wt(a,this.#c,d);let O=e.amountColors??!0;this.#h=new Xe(a,w,this.#c,b=>{this.#q(b),i?.(b)},_);let j=o.type==="profile"?new tt(a,this.#c,d,c):void 0;this.#m=new dn({feed:this.#h,profiles:l,relays:v,references:j,checkNames:!0,amountColors:O,text:u,language:f,signal:d,onPageLoaded:()=>this.#U()}),this.#f=new pn({text:u,anonymous:e.anonymous??!1,amountColors:O,profiles:l,relays:v,signal:d,account:()=>this.#$(),allowExtension:!this.#x,logIn:g?()=>g.open((this.#k=new AbortController).signal):void 0,onSubmit:b=>this.#z(b),onList:()=>this.#S("list"),about:this.#I(e.heading,o,r!==void 0)});let E=e.signer?.getPublicKey;if(this.#x&&!this.#x.pubkey&&E){let b=this.#x;Promise.resolve().then(()=>E.call(e.signer)).then(D=>{d.aborted||b.pubkey||typeof D!="string"||!qo.test(D)||(b.pubkey=D.toLowerCase(),this.#f.refresh())},()=>{})}r&&o.type==="relay"&&this.#f.awaitCheck(),this.#w=new an(u,O,()=>{this.#N("list"),this.#f.reset(),this.#M(u.sent),this.#P()});let{profile:K}=e,I=K?.kind===0&&l.offer(K);this.#b=new et({client:a,profiles:l,cache:c,target:w,event:e.event,profileId:I?K.id:void 0,pubkey:r,relays:v,force:!0,signal:d,listener:{onPubkey:b=>{this.#y=b,this.#f.setRecipient(Ee(b))},onProfile:b=>this.#f.setProfile(b),onProvider:(b,D)=>{this.#f.setProvider(b),this.#m.setPayee(b&&{pubkey:D,signer:b.nostrPubkey}),b&&this.#U()},onRelayList:(b,D)=>{if(v.length>0)return;let F=Yt(b);this.#g.setInbox(D,F),this.#h.addRelays(F)&&(this.#R?this.#m.resume():this.#O=!0),j?.addRelays(Me(b))},onSplit:b=>this.#f.showSplit(b),onDoubt:b=>this.#f.setDoubt(b),onError:b=>{this.#f.setProvider(void 0),this.#f.showError(Ne(b,u)),this.#m.setPayee(null)}}}),this.#o={list:h("div",{class:"view"},this.#m.element,h("div",{class:"footer"},this.#r)),send:h("div",{class:"view"},this.#f.element),invoice:h("div",{class:"view"},this.#w.element)};for(let b of Object.values(this.#o))b.tabIndex=-1;let U=u.titleTo(o.label);this.#l={list:{title:e.heading?.trim()||u.received,below:h("p",{class:"zapped"},Fo(o))},send:{title:U,isHidden:!0,below:this.#f.recipient},invoice:{title:u.payment,below:h("p",{class:"zapped"},U)}},this.#n=this.#H(p,f),xt(this.#n,e.color),this.#N(e.view??"send"),this.#L=setInterval(()=>{this.#f.refresh(),this.#w.refresh()},300),this.#v&&d.addEventListener("abort",or(()=>this.#f.refresh())),gn=this,document.body.append(this.#i),this.#n.showModal(),this.#P(),this.#o.list.hidden||this.#Z()}close(){this.#n.close(),this.#_()}#I(e,n,i){let r=e?.trim(),o=n.type==="profile"&&!i;if(!(!r&&o))return h("div",{class:"about"},r?h("strong",{},r):void 0,o?void 0:h("p",{class:"zapped"},Fo(n,this.#s.titleTo(n.label))))}#H(e,n){let i=h("button",{type:"button",class:"close-button",label:this.#s.close},Eo());this.#e.setAttribute("aria-label",this.#s.back),this.#r.append(this.#s.zap);let r=h("dialog",{class:`look dialog ${e}`,lang:n},h("header",{},this.#e,h("div",{class:"heading"},this.#d,...Object.values(this.#l).map(({below:c})=>c)),i),this.#a,...Object.values(this.#o),Kc());r.setAttribute("aria-labelledby","title"),this.#i.attachShadow({mode:"open"}).append(h("style",{},tn+nn+bo),r);let{signal:o}=this.#t;i.addEventListener("click",()=>this.close()),this.#e.addEventListener("click",()=>this.#S("send")),this.#r.addEventListener("click",()=>{this.#b.retry()&&(this.#g.reset(),this.#f.clearError()),this.#N("send"),this.#P()});let s=performance.now(),a=!1;r.addEventListener("pointerdown",c=>{a=c.target===r&&performance.now()-s>500}),r.addEventListener("click",c=>{c.target===r&&a&&this.close()}),r.addEventListener("close",()=>this.#_()),window.addEventListener("popstate",()=>this.close(),{signal:o});let l=0;return document.addEventListener("visibilitychange",()=>{document.visibilityState==="hidden"?l=Date.now():this.#h.isListening&&this.#h.listen({reconnect:Date.now()-l>3e3})},{signal:o}),r}#S(e){this.#o.invoice.hidden||this.#D(void 0),this.#C++,this.#T?.abort(),this.#k?.abort(),this.#N(e),this.#P()}#N(e){for(let[r,o]of Object.entries(this.#o))o.hidden=r!==e;for(let[r,{below:o}]of Object.entries(this.#l))o.hidden=r!==e;let{title:n,isHidden:i}=this.#l[e];this.#d.textContent=n,this.#d.className=`dialog-title${i?" said":""}`,this.#n.classList.toggle("is-list",e==="list"),this.#e.hidden=e!=="invoice",e!=="list"&&this.#M(""),e!=="invoice"&&this.#w.clear(),e==="send"&&this.#g.prepare(),e==="list"&&this.#n.open&&this.#Z()}#Z(){if(this.#R)return;this.#R=!0;let e=this.#B;for(let i of e?.receipts??[])this.#m.add(i);let n=e&&!this.#O&&(e.isDone||e.receipts.length>0);this.#m.start(n?{seeded:!0,isDone:e.isDone}:void 0),this.#h.isListening||this.#h.listen(e?{since:Math.floor(e.cachedAt/1e3)-gi}:void 0)}#M(e){this.#a.textContent=e}#U(){if(!this.#u||!this.#R)return;let e=this.#h.snapshot();if(!e)return;let n=this.#y??this.#p;ne().cache.setFeed(this.#u,{...e,recipient:n},e.cachedAt)}#D(e){this.#A=e,clearInterval(this.#E),e||this.#R?this.#h.expectFrom(e?.recipient):this.#h.stopListening(),e&&(this.#E=setInterval(()=>this.#h.listen(),1e4))}#$(){return this.#x??(this.#v?ze():void 0)}async#z({msats:e,comment:n,anonymous:i}){let r=++this.#C;this.#k?.abort();let o=this.#$(),s=()=>r!==this.#C||this.#t.signal.aborted;try{let{target:a,pubkey:l,provider:c}=await this.#b.settled(),d=await this.#g.relays();if(s())return;let f=async g=>{let m=Yr({target:a,recipient:l,address:g,kind:this.#b.event?.kind??a.kind,msats:e,comment:n,relays:d,lnurl:c.lnurl});if(!i&&!this.#x&&this.#$()?.pubkey!==o?.pubkey)throw new P("notSigned");let w;if(i)w=Xr(m);else{this.#f.showProgress(o?.waiting?.());let{signal:v}=this.#T=new AbortController,_=new Promise(O=>v.addEventListener("abort",()=>O(void 0)));w=await Promise.race([Jr(m,o,v),_]),w&&!o&&this.#f.showExtension(w.pubkey),w&&this.#x&&!this.#x.pubkey&&(this.#x.pubkey=w.pubkey,this.#f.refresh())}if(!(!w||s()))return this.#f.showProgress(void 0),Kr(c,w,e)},u=!!(a.strictAddress&&Fr(c)),p;try{p=await f(u?a.strictAddress:a.address)}catch(g){if(g instanceof P&&g.code==="notAZap"&&!u&&a.strictAddress&&!s())p=await f(a.strictAddress),p&&Vr(c);else throw g}if(!p||s())return;this.#D({bolt11:p.toLowerCase(),providerKey:c.nostrPubkey,recipient:l}),this.#N("invoice"),this.#w.show({bolt11:p,msats:e,payee:c.label}),this.#P()}catch(a){s()||this.#f.showError(Ne(a,this.#s))}}#q(e){this.#u&&ne().cache.addReceipt(this.#u,e),this.#m.add(e);let n=this.#A;if(!(!n||e.invoice!==n.bolt11||e.signer!==n.providerKey)){if(this.#D(void 0),!this.#o.send.hidden){this.#M(this.#s.arrived);return}this.#o.invoice.hidden||(this.#N("list"),this.#f.reset()),this.#M(this.#s.arrived),this.#m.highlight(e),this.#P()}}#P(){!this.#o.send.hidden&&this.#f.focus()||(this.#o.list.hidden?Object.values(this.#o).find(e=>!e.hidden)?.focus():this.#m.element.focus())}#_(){this.#t.signal.aborted||(gn===this&&(gn=void 0),clearInterval(this.#E),clearInterval(this.#L),this.#w.clear(),this.#t.abort(),this.#T?.abort(),this.#k?.abort(),this.#h.close(),this.#i.remove())}};function Kc(){return h("p",{class:"site-link"},h("a",{href:sr,target:"_blank",rel:"noopener noreferrer"},"anyzap v1.3.0"))}function Fo({label:t,link:e},n=t){return h("a",{href:e,target:"_blank",rel:"noopener noreferrer",title:t},n)}function Gc(t,e){if(!(/^wss?:/i.test(t.trim())&&!e))try{return Te(t,e)}catch{return}}var Vo=`/* The widget in somebody else's page. It takes that page's font and text color. */

:host {
  display: block;
}

:host([hidden]) {
  display: none !important;
}

.look {
  font-size: 15px;
  font-style: normal;
  font-weight: 400;
  line-height: 1.4;
  letter-spacing: normal;
  text-align: start;
  text-indent: 0;
  text-shadow: none;
  text-transform: none;
  white-space: normal;
  word-break: normal;

  /* The page named its look itself, so its text color may not fit. */
  &.is-named {
    color: #0f0f0f;

    &.dark {
      color: #f1f1f2;
    }
  }
}

.theme-sensor {
  position: absolute;
  transition: color 1ms;
}

/* The list */

.list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 12px;
  overflow-wrap: anywhere;

  & strong {
    font-size: 18px;
    font-weight: 900;
  }
}

/* As high as two cards, so that the page doesn't move if there is nothing to show after all. */
.waiting,
.message,
.empty {
  height: 110px;
}

.waiting {
  display: grid;
  gap: 6px;

  & span {
    border-radius: 6px;
    background: var(--plain);
    animation: skeleton 1.6s ease-in-out infinite alternate;
  }
}

.message,
.empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 20px;
  height: auto;
  min-height: 110px;
  padding: 12px 16px;
  border-radius: 6px;
  background: var(--plain);
  font-weight: 700;
  text-align: center;
  overflow-wrap: anywhere;
}

.empty {
  & .waiting-bolt {
    /* Somebody may be reading next to it, so it rests after a while. */
    --loops: 3;

    width: 42px;
  }

  & .invitation {
    font-size: 14px;
    font-weight: 400;
    opacity: 0.75;
  }
}

.list-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;

  & > * {
    margin-top: 6px;
  }
}

.more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 20px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 700;

  &:hover {
    background: var(--plain);
  }

  &.quiet {
    font-weight: 400;
    text-decoration: underline;
  }

  &[aria-disabled="true"] {
    opacity: 0.65;
    cursor: progress;
  }
}

/* One row */

.row {
  display: flex;
  align-items: center;
  gap: 8px;

  & .zap-button {
    flex-shrink: 0;
    min-height: 34px;
    padding: 6px 12px 6px 9px;
    border-radius: 5px;
    font-size: 14px;
  }
}

/* What doesn't fit wraps to a second line, which is cut off. So the row never pushes the page down. */
.supporters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
  height: 34px;
  padding: 0;
  border-radius: 5px;
  overflow: hidden;
  text-align: start;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 9px 0 5px;
  border-radius: 5px;
  background: var(--top, var(--plain));
  color: var(--on-top, inherit);
  font-size: 14px;
  font-weight: 800;
  white-space: nowrap;

  & .avatar {
    width: 24px;
    height: 24px;
  }
}
`;var mn=(t,e)=>t.length===e.length&&t.every(({id:n},i)=>n===e[i]);var yn=class{#t;#i=new Map;#n=h("ul",{class:"cards",hidden:!0});#e=h("div",{class:"waiting"},h("span"),h("span"));#r=h("p",{hidden:!0});#d=h("span");#a=So();#o=h("button",{type:"button",class:"more",hidden:!0,onclick:()=>this.#g()},this.#d,this.#a);#l;#s=h("p",{class:"said",role:"status"});element;#c=5;#u=[];#p;#y;constructor(e){this.#t=e;let{text:n}=e.card;this.#n.setAttribute("aria-label",n.received),this.#n.setAttribute("role","list"),this.#l=h("button",{type:"button",class:"more quiet",hidden:!0,onclick:()=>e.onOpen()},n.openUnverified),this.element=h("div",{},this.#n,this.#e,h("div",{class:"list-foot"},this.#r,this.#o,this.#l),this.#s)}get limit(){return this.#c}update(e){this.#p=e;let{text:n}=this.#t.card,{verified:i,hasUnverified:r,state:o,failure:s}=e,a=i.slice(0,this.#c);mn(a,this.#u)||(this.#h(a),this.#u=a.map(({id:g})=>g));let l=o==="unreachable"||o==="failed",c=o==="unreachable"?n.unreachable:o==="failed"?s:"";if(this.#n.hidden=a.length===0,this.#e.hidden=a.length>0,a.length>0)this.#e.className!==""&&(this.#e.className="",this.#e.replaceChildren());else if(o==="loading")this.#e.className!=="waiting"&&(this.#e.className="waiting",this.#e.replaceChildren(h("span"),h("span")));else if(l||r){let g=l?c:n.noneVerified;(this.#e.className!=="message"||this.#e.textContent!==g)&&(this.#e.className="message",this.#e.replaceChildren(g))}else this.#e.className!=="empty"&&(this.#e.className="empty",this.#e.replaceChildren(cn(),h("div",{},...ln(n))));this.#r.hidden=!l||a.length===0,this.#r.textContent=this.#r.hidden?"":c;let d=o==="loading",f=this.#o.matches(":focus"),u=o==="unreachable";if(d||(this.#o.hidden=!(u||o==="more"||i.length>a.length)),this.#o.setAttribute("aria-disabled",String(d)),this.#d.textContent=d?n.loading:u?n.retry:n.more,this.#a.toggleAttribute("hidden",d||u),this.#l.hidden=!r||!this.#o.hidden&&a.length>0,d||this.#y===void 0)return;let p=this.#n.children[this.#y];this.#y=void 0,this.#s.textContent=n.showing(a.length),f&&this.#o.hidden&&(p?.querySelector("a")??this.#l).focus()}#g(){let e=this.#p;if(!e||e.state==="loading")return;this.#y=this.#n.childElementCount;let{verified:n,state:i}=e;if(i==="unreachable")return this.#t.onMore();this.#c=Math.min(this.#c,n.length)+10,n.length>this.#c||i==="end"?this.update(e):this.#t.onMore()}#h(e){let n=e.map(i=>this.#i.get(i.id)??this.#b(i));for(let[i,{element:r}]of n.entries()){let o=this.#n.children[i];o!==r&&this.#n.insertBefore(r,o??null)}for(;this.#n.childElementCount>n.length;)this.#n.lastElementChild.remove()}#b(e){let n=new it(e,this.#t.card);return n.setVerified(!0),this.#i.set(e.id,n),n}};var bn=class{limit=10;element;#t;#i=new Map;#n;#e=[];constructor(e,n){this.#t=e,this.#n=h("span",{class:"said"},e.text.openList),this.element=h("button",{type:"button",class:"supporters",hidden:!0,onclick:n})}update({verified:e}){let n=e.slice(0,this.limit);mn(n,this.#e)||(this.#e=n.map(({id:i})=>i),this.element.replaceChildren(...n.map(i=>this.#r(i)),this.#n)),this.element.hidden=e.length===0}#r({id:e,sender:n,msats:i}){let r=this.#i.get(e);if(r)return r;let{profiles:o,relays:s,amountColors:a,text:l,signal:c}=this.#t,d=Re(24),f=a&&lt.find(([g])=>i/1e3>=g)?.[1],u=h("span",{class:`chip ${f||""}`},d,ot(i),h("span",{class:"said"},` ${J(ot(i))}`)),p=g=>{d.alt=g,u.title=g};if(p(n?l.nameless:l.anonymousSender),n){let g=o.watch(n,m=>{p(m.name??l.nameless),Le(d,m.picture)});c.addEventListener("abort",g),o.load(n,s,{fast:!0,preferRelays:s.length>0})}return this.#i.set(e,u),u}};function Wo(){customElements.get($e)||customElements.define($e,class extends HTMLElement{static observedAttributes=Oi;#t;#i=!1;#n;constructor(){super();let t=this;for(let e of["signer","login"]){if(!Object.hasOwn(this,e))continue;let n=t[e];delete t[e],Object.assign(this,{[e]:n})}}get signer(){return this.#n}set signer(t){this.#n=t}get login(){return xn(this)}set login(t){String(t)==="false"?this.setAttribute("login","false"):this.removeAttribute("login")}connectedCallback(){this.#e()}open(t){return this.#i&&this.#r(),this.#t?.open(t)}disconnectedCallback(){this.#e()}attributeChangedCallback(t,e,n){e!==n&&this.#e()}#e(){this.#i||(this.#i=!0,queueMicrotask(()=>{this.#i&&this.#r()}))}#r(){if(this.#i=!1,this.#t?.close(),this.#t=void 0,!!this.isConnected)try{let t=this.shadowRoot??this.attachShadow({mode:"open"});this.#t=new Ii(this,t,vt(this))}catch(t){console.error("[anyzap]",t)}}})}var Ii=class{#t;#i;#n;#e;#r=new AbortController;#d;#a;#o;#l;#s;#c;#u;#p;#y;#g=[];#h;#b=!1;#m=!1;#f;#w=[];#x=new Set;#v;#A=()=>{};#L=new Promise(e=>this.#A=e);#E="loading";#C="";#T=!1;#k;#R=!1;constructor(e,n,i){this.#t=e,this.#i=i,this.#n=Ut(i.lang);let r=this.#e=Ye(this.#n);this.#o=q(i.relays??[]),this.#a=this.#o.length>0?this.#o:pe;let o=e.getAttribute("show"),s=o==="row",a=this.#I(s?r.zapShort:r.zap,o==="button"?i.view:"send"),l=()=>this.#B("list"),c=h("div",{lang:this.#n});o==="button"?c.append(a):s?(this.#d=new bn(this.#H(),l),c.append(h("div",{class:"row"},this.#d.element,a))):(this.#d=new yn({card:this.#H(),onMore:()=>{this.#$()},onOpen:l}),c.append(h("div",{class:"list-head"},h("strong",{},r.received),a),this.#d.element));let d=()=>c.className=`look ${this.#O}${i.theme?" is-named":""}`;d(),c.append(xo(d)),xt(c,i.color),n.replaceChildren(h("style",{},tn+nn+Vo),c),this.#d&&this.#S()}close(){this.#r.abort()}open(e=this.#i.view){let{signer:n,login:i}=this.#t,r=this.#h?.target?.type==="event"?this.#h.event:void 0,o={...this.#i,view:e,event:r,signer:n??void 0,login:i};return new Oe(o,{place:this.#t,onReceipt:s=>this.#q(s)})}#B(e){try{this.open(e)}catch(n){console.error("[anyzap]",n)}}get#O(){return this.#i.theme??rn(this.#t)}#I(e,n){let i=h("slot"),r=h("span",{},e),o=nt(),s=()=>{let a=this.#t.textContent?.trim();r.hidden=!!a,o.toggleAttribute("hidden",!!a?.includes("\u26A1"))};return i.addEventListener("slotchange",s),s(),h("button",{type:"button",class:"zap-button",onclick:()=>this.#B(n)},o,r,i)}#H(){let{client:e,profiles:n,cache:i}=ne(),{signal:r}=this.#r;return Jt(this.#i.target).type==="profile"&&(this.#l=new tt(e,this.#a,r,i)),{profiles:n,relays:this.#o,references:this.#l,checkNames:!1,amountColors:this.#i.amountColors??!0,text:this.#e,language:this.#n,signal:r}}#S(){let e=new IntersectionObserver(n=>{n.some(i=>i.isIntersecting)&&(e.disconnect(),this.#N())},{rootMargin:"200px"});e.observe(this.#t),this.#r.signal.addEventListener("abort",()=>e.disconnect())}#N(){let{profiles:e,cache:n}=ne(),{target:i,to:r}=this.#i,o=this.#u=r?en(r):void 0,s=tl(i,o);this.#p=Qt(i,o),this.#c=s?Ct(s.receiptFilter,this.#o,o):void 0;let a=this.#c?n.getFeed(this.#c,864e5):void 0;if(a){for(let m of[...a.receipts,...a.shown??[]])this.#z(m)&&this.#w.push(m);this.#w.sort((m,w)=>w.createdAt-m.createdAt);let l=o??a.recipient??(s&&s.type!=="event"?s.pubkey:void 0),c=l?e.get(l):void 0,d=c?gt(c):void 0,f=d?Wr(d,n):void 0,u=a.payee?.pubkey===(o??a.payee?.pubkey)?a.payee:void 0,p=l&&f?{pubkey:l,signer:f.nostrPubkey}:u,g=Date.now()-a.cachedAt<3e5;if(g&&(this.#y=a),g&&!a.isPartial){if(p){this.#v=p,this.#A(),this.#E=a.isDone?"end":"more",this.#T=!0,this.#_();return}this.#f=a.isDone?"end":"more",this.#M();return}p&&(this.#v=p,this.#A(),this.#T=!0,this.#m=!0,this.#_())}this.#Z(this.#y),this.#M(),this.#$(!0)}#Z(e){if(this.#s)return this.#s;let{client:n}=ne(),i=this.#s=new Xe(n,this.#p,this.#a,r=>this.#q(r),e);return this.#r.signal.addEventListener("abort",()=>i.close()),i.addRelays(this.#g),i}#M(){if(this.#b)return;this.#b=!0;let{client:e,profiles:n,cache:i}=ne(),{signal:r}=this.#r,o=this.#o.length>0;this.#h=new et({client:e,profiles:n,cache:i,target:this.#p,pubkey:this.#u,relays:this.#o,force:!1,fast:o,preferRelays:o,signal:r,listener:{onProvider:(s,a)=>{s&&this.#U({pubkey:a,signer:s.nostrPubkey})},onRelayList:s=>{this.#o.length>0||(this.#l?.addRelays(Me(s)),this.#g=Yt(s),this.#s?.addRelays(this.#g)&&(this.#E==="loading"?this.#R=!0:this.#$(!0)))},onError:()=>this.#U(null)}})}#U(e){this.#v=e,this.#A(),this.#f!==void 0&&(this.#E=this.#f,this.#f=void 0,this.#T=!0),e&&this.#D(),this.#_()}#D({isReading:e=!1}={}){if(!this.#c||!this.#s||!e&&this.#E!=="more"&&this.#E!=="end")return;let n=this.#s.snapshot();if(!n)return;let i=this.#v?.pubkey??this.#u,r=this.#v??void 0,o=r?this.#P.slice(0,this.#d.limit):void 0;ne().cache.setFeed(this.#c,{...n,receipts:this.#w,recipient:i,payee:r,shown:o},n.cachedAt)}async#$(e=!1){let n=this.#s??this.#Z(this.#y);this.#y=void 0,this.#f=void 0,this.#M();let{signal:i}=this.#r;this.#E="loading",this.#_();let r="more";for(let s=0;s<3&&!(!e&&!this.#R&&this.#P.length>this.#d.limit);s++){if(e=this.#R=!1,r=await n.loadMore().catch(a=>(this.#C=Ne(a,this.#e),"failed")),this.#w.length>0&&await this.#L,i.aborted)return;if((r==="more"||r==="end")&&this.#D({isReading:!0}),!this.#R&&(r!=="more"||!this.#v))break}let o=r==="end"&&this.#R?"more":r;this.#E=o==="unreachable"&&this.#m&&this.#w.length>0&&this.#v?"more":o,this.#T=!0,this.#D(),this.#_()}#z(e){let n=`${e.signer} ${e.invoice}`;return this.#x.has(e.id)||this.#x.has(n)?!1:(this.#x.add(e.id),this.#x.add(n),!0)}#q(e){if(this.#r.signal.aborted||!this.#z(e))return;let n=this.#w.findIndex(({createdAt:i})=>i<e.createdAt);this.#w.splice(n<0?this.#w.length:n,0,e),this.#c&&ne().cache.addReceipt(this.#c,e),this.#_()}get#P(){let e=this.#v;return e?this.#w.filter(n=>Vt(n,e)):[]}#_(){let e=this.#P;if(!this.#T){if(e.length===0||this.#k)return;this.#k=setTimeout(()=>{this.#T=!0,this.#_()},1500),this.#r.signal.addEventListener("abort",()=>clearTimeout(this.#k));return}this.#d?.update({verified:e,hasUnverified:this.#v!==void 0&&e.length<this.#w.length,state:this.#E,failure:this.#C})}};function tl(t,e){if(!(/^wss?:/i.test(t.trim())&&!e))try{return Te(t,e)}catch{return}}var jo=Symbol.for("anyzap");function $u(t){return new Oe(t)}function nl(t){let e=t.composedPath().find(n=>n instanceof Element&&Hi(n));if(e)try{new Oe(vt(e),{place:e.parentElement??document.body}),t.preventDefault()}catch(n){console.error("[anyzap]",n)}}function il(){if(typeof document>"u")return;let t=document;t[jo]||(t[jo]=!0,document.addEventListener("click",nl,{capture:!0}),Wo())}il();export{$u as openZapDialog};
