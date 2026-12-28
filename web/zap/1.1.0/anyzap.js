/*! anyzap | MIT License | (c) 2024 Lokuyow | https://github.com/Lokuyow/anyzap
Includes parts of nostr-components (MIT, (c) 2025 saiy2k), and the libraries named in THIRD_PARTY_LICENSES.txt */
function h(t,e={},...n){let r=document.createElement(t),{class:o,label:i,...s}=e;return o&&(r.className=o),i&&r.setAttribute("aria-label",i),Object.assign(r,s),r.append(...n.filter(a=>a!==void 0)),r}var sr=new Intl.NumberFormat(void 0,{numberingSystem:"latn"}),hi=sr.formatToParts(1e6).find(({type:t})=>t==="group")?.value??",",Z=t=>sr.format(t);function ar(t){let e=t.normalize("NFKC").replaceAll(hi,"").replace(/\s/g,"");return/^\d+$/.test(e)?Number(e):NaN}var cr=t=>Z(Math.floor(t/1e3)),fi=[["year",365*24*3600],["month",720*3600],["day",24*3600],["hour",3600],["minute",60]];function lr(t,e){let n=Math.max(0,Date.now()/1e3-t),[r,o]=fi.find(([,s])=>n>=s)??["second",1];return new Intl.RelativeTimeFormat(e,{style:"short",numeric:"auto"}).format(r==="second"?0:-Math.floor(n/o),r)}function Se(t){if(t)try{let e=new URL(t);return e.protocol==="https:"||e.protocol==="http:"?e.href:void 0}catch{return}}function Jt(t){let[e=0,n=0,r=0]=t.map(o=>o<=.04045?o/12.92:((o+.055)/1.055)**2.4);return .2126*e+.7152*n+.0722*r}var pi=.179;function st(t,e){let n=e?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];if(!n)return;let r=n.length===3?[...n].map(i=>i+i).join(""):n,o=Jt([0,2,4].map(i=>parseInt(r.slice(i,i+2),16)/255));t.style.setProperty("--button",`#${r}`),t.style.setProperty("--on-button",o>pi?"#000":"#fff"),t.style.setProperty("--bolt","currentColor")}var Ve="any-zap",dr=["target","to","relays","show","view","heading","color","theme","amount-colors","anonymous","lang"];function ur(t){return t.localName===Ve?!1:t.hasAttribute("data-anyzap-target")?!0:t.hasAttribute("data-nzv-id")?!t.hasAttribute("data-zap-view-id"):t.hasAttribute("data-npub")&&!window.nostrZap}function at(t){let e=t.localName===Ve;if(!e&&!t.hasAttribute("data-anyzap-target"))return mi(t);let n=a=>hr(t,e?a:`data-anyzap-${a}`),r=n("target");if(!r)throw new Error("The element names nothing to zap");let o=n("view"),i=n("theme"),s=t.getAttribute(e?"anonymous":"data-anyzap-anonymous");return{target:r==="page"?bi():r,to:n("to"),relays:n("relays")?.split(","),heading:n("heading"),view:gi(o)?o:"list",amountColors:n("amount-colors")!=="false",anonymous:s!==null&&s!=="false",lang:n("lang"),color:n("color"),theme:i==="light"||i==="dark"?i:void 0}}function mi(t){let e=o=>hr(t,`data-${o}`),n=e("nzv-id"),r=n??e("naddr")??e("note-id")??e("npub");if(!r)throw new Error("The element names nothing to zap");return{target:r,to:e("npub"),relays:(e("relay-urls")??e("relays"))?.split(","),heading:e("title"),view:n?"list":"send",amountColors:e("zap-color-mode")?.toLowerCase()!=="false",anonymous:e("anon")==="true",color:e("button-color")}}var hr=(t,e)=>t.getAttribute(e)?.trim()||void 0,gi=t=>t==="list"||t==="send";function bi(){return[document.querySelector('link[rel="canonical"][href]')?.href,document.querySelector('meta[property="og:url"]')?.content].map(Se).find(e=>e!==void 0)??document.location.href}function Qt(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function Te(t,e=""){if(!Number.isSafeInteger(t)||t<0){let n=e&&`"${e}" `;throw new Error(`${n}expected integer >= 0, got ${t}`)}}function _(t,e,n=""){let r=Qt(t),o=t?.length,i=e!==void 0;if(!r||i&&o!==e){let s=n&&`"${n}" `,a=i?` of length ${e}`:"",c=r?`length=${o}`:`type=${typeof t}`;throw new Error(s+"expected Uint8Array"+a+", got "+c)}return t}function en(t,e=!0){if(t.destroyed)throw new Error("Hash instance has been destroyed");if(e&&t.finished)throw new Error("Hash#digest() has already been called")}function pr(t,e){_(t,void 0,"digestInto() output");let n=e.outputLen;if(t.length<n)throw new Error('"digestInto() output" expected to be of length >='+n)}function We(...t){for(let e=0;e<t.length;e++)t[e].fill(0)}function ct(t){return new DataView(t.buffer,t.byteOffset,t.byteLength)}function J(t,e){return t<<32-e|t>>>e}var mr=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",yi=Array.from({length:256},(t,e)=>e.toString(16).padStart(2,"0"));function I(t){if(_(t),mr)return t.toHex();let e="";for(let n=0;n<t.length;n++)e+=yi[t[n]];return e}var oe={_0:48,_9:57,A:65,F:70,a:97,f:102};function fr(t){if(t>=oe._0&&t<=oe._9)return t-oe._0;if(t>=oe.A&&t<=oe.F)return t-(oe.A-10);if(t>=oe.a&&t<=oe.f)return t-(oe.a-10)}function M(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);if(mr)return Uint8Array.fromHex(t);let e=t.length,n=e/2;if(e%2)throw new Error("hex string expected, got unpadded hex of length "+e);let r=new Uint8Array(n);for(let o=0,i=0;o<n;o++,i+=2){let s=fr(t.charCodeAt(i)),a=fr(t.charCodeAt(i+1));if(s===void 0||a===void 0){let c=t[i]+t[i+1];throw new Error('hex string expected, got non-hex character "'+c+'" at index '+i)}r[o]=s*16+a}return r}function te(...t){let e=0;for(let r=0;r<t.length;r++){let o=t[r];_(o),e+=o.length}let n=new Uint8Array(e);for(let r=0,o=0;r<t.length;r++){let i=t[r];n.set(i,o),o+=i.length}return n}function gr(t,e={}){let n=(o,i)=>t(i).update(o).digest(),r=t(void 0);return n.outputLen=r.outputLen,n.blockLen=r.blockLen,n.create=o=>t(o),Object.assign(n,e),Object.freeze(n)}function je(t=32){let e=typeof globalThis=="object"?globalThis.crypto:null;if(typeof e?.getRandomValues!="function")throw new Error("crypto.getRandomValues must be defined");return e.getRandomValues(new Uint8Array(t))}var br=t=>({oid:Uint8Array.from([6,9,96,134,72,1,101,3,4,2,t])});function vr(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function Er(t,e){return Array.isArray(e)?e.length===0?!0:t?e.every(n=>typeof n=="string"):e.every(n=>Number.isSafeInteger(n)):!1}function wi(t){if(typeof t!="function")throw new Error("function expected");return!0}function Fe(t,e){if(typeof e!="string")throw new Error(`${t}: string expected`);return!0}function kr(t){if(!Number.isSafeInteger(t))throw new Error(`invalid integer: ${t}`)}function tn(t){if(!Array.isArray(t))throw new Error("array expected")}function Ar(t,e){if(!Er(!0,e))throw new Error(`${t}: array of strings expected`)}function Sr(t,e){if(!Er(!1,e))throw new Error(`${t}: array of numbers expected`)}function xi(...t){let e=i=>i,n=(i,s)=>a=>i(s(a)),r=t.map(i=>i.encode).reduceRight(n,e),o=t.map(i=>i.decode).reduce(n,e);return{encode:r,decode:o}}function vi(t){let e=typeof t=="string"?t.split(""):t,n=e.length;Ar("alphabet",e);let r=new Map(e.map((o,i)=>[o,i]));return{encode:o=>(tn(o),o.map(i=>{if(!Number.isSafeInteger(i)||i<0||i>=n)throw new Error(`alphabet.encode: digit index outside alphabet "${i}". Allowed: ${t}`);return e[i]})),decode:o=>(tn(o),o.map(i=>{Fe("alphabet.decode",i);let s=r.get(i);if(s===void 0)throw new Error(`Unknown letter: "${i}". Allowed: ${t}`);return s}))}}function Ei(t=""){return Fe("join",t),{encode:e=>(Ar("join.decode",e),e.join(t)),decode:e=>(Fe("join.decode",e),e.split(t))}}var Tr=(t,e)=>e===0?t:Tr(e,t%e),dt=(t,e)=>t+(e-Tr(t,e)),lt=(()=>{let t=[];for(let e=0;e<40;e++)t.push(2**e);return t})();function nn(t,e,n,r){if(tn(t),e<=0||e>32)throw new Error(`convertRadix2: wrong from=${e}`);if(n<=0||n>32)throw new Error(`convertRadix2: wrong to=${n}`);if(dt(e,n)>32)throw new Error(`convertRadix2: carry overflow from=${e} to=${n} carryBits=${dt(e,n)}`);let o=0,i=0,s=lt[e],a=lt[n]-1,c=[];for(let l of t){if(kr(l),l>=s)throw new Error(`convertRadix2: invalid data word=${l} from=${e}`);if(o=o<<e|l,i+e>32)throw new Error(`convertRadix2: carry overflow pos=${i} from=${e}`);for(i+=e;i>=n;i-=n)c.push((o>>i-n&a)>>>0);let d=lt[i];if(d===void 0)throw new Error("invalid carry");o&=d-1}if(o=o<<n-i&a,!r&&i>=e)throw new Error("Excess padding");if(!r&&o>0)throw new Error(`Non-zero padding: ${o}`);return r&&i>0&&c.push(o>>>0),c}function ki(t,e=!1){if(kr(t),t<=0||t>32)throw new Error("radix2: bits should be in (0..32]");if(dt(8,t)>32||dt(t,8)>32)throw new Error("radix2: carry overflow");return{encode:n=>{if(!vr(n))throw new Error("radix2.encode input should be Uint8Array");return nn(Array.from(n),8,t,!e)},decode:n=>(Sr("radix2.decode",n),Uint8Array.from(nn(n,t,8,e)))}}function yr(t){return wi(t),function(...e){try{return t.apply(null,e)}catch{}}}var rn=xi(vi("qpzry9x8gf2tvdw0s3jn54khce6mua7l"),Ei("")),wr=[996825010,642813549,513874426,1027748829,705979059];function Ke(t){let e=t>>25,n=(t&33554431)<<5;for(let r=0;r<wr.length;r++)(e>>r&1)===1&&(n^=wr[r]);return n}function xr(t,e,n=1){let r=t.length,o=1;for(let i=0;i<r;i++){let s=t.charCodeAt(i);if(s<33||s>126)throw new Error(`Invalid prefix (${t})`);o=Ke(o)^s>>5}o=Ke(o);for(let i=0;i<r;i++)o=Ke(o)^t.charCodeAt(i)&31;for(let i of e)o=Ke(o)^i;for(let i=0;i<6;i++)o=Ke(o);return o^=n,rn.encode(nn([o%lt[30]],30,5,!1))}function Ai(t){let e=t==="bech32"?1:734539939,n=ki(5),r=n.decode,o=n.encode,i=yr(r);function s(u,f,p=90){Fe("bech32.encode prefix",u),vr(f)&&(f=Array.from(f)),Sr("bech32.encode",f);let m=u.length;if(m===0)throw new TypeError(`Invalid prefix length ${m}`);let b=m+7+f.length;if(p!==!1&&b>p)throw new TypeError(`Length ${b} exceeds limit ${p}`);let E=u.toLowerCase(),O=xr(E,f,e);return`${E}1${rn.encode(f)}${O}`}function a(u,f=90){Fe("bech32.decode input",u);let p=u.length;if(p<8||f!==!1&&p>f)throw new TypeError(`invalid string length: ${p} (${u}). Expected (8..${f})`);let m=u.toLowerCase();if(u!==m&&u!==u.toUpperCase())throw new Error("String must be lowercase or uppercase");let b=m.lastIndexOf("1");if(b===0||b===-1)throw new Error('Letter "1" must be present between prefix and data only');let E=m.slice(0,b),O=m.slice(b+1);if(O.length<6)throw new Error("Data must be at least 6 characters long");let x=rn.decode(O).slice(0,-6),z=xr(E,x,e);if(!O.endsWith(z))throw new Error(`Invalid checksum in ${u}: expected "${z}"`);return{prefix:E,words:x}}let c=yr(a);function l(u){let{prefix:f,words:p}=a(u,!1);return{prefix:f,words:p,bytes:r(p)}}function d(u,f){return s(u,o(f))}return{encode:s,decode:a,encodeFromBytes:d,decodeToBytes:l,decodeUnsafe:c,fromWords:r,fromWordsUnsafe:i,toWords:o}}var ne=Ai("bech32");var ut=new TextDecoder("utf-8"),ht=new TextEncoder;var Rr=5e3;function Si(t){let e=new Uint8Array(4);return e[0]=t>>24&255,e[1]=t>>16&255,e[2]=t>>8&255,e[3]=t&255,e}function Lr(t){let{prefix:e,words:n}=ne.decode(t,Rr),r=new Uint8Array(ne.fromWords(n));switch(e){case"nprofile":{let o=on(r);if(!o[0]?.[0])throw new Error("missing TLV 0 for nprofile");if(o[0][0].length!==32)throw new Error("TLV 0 should be 32 bytes");return{type:"nprofile",data:{pubkey:I(o[0][0]),relays:o[1]?o[1].map(i=>ut.decode(i)):[]}}}case"nevent":{let o=on(r);if(!o[0]?.[0])throw new Error("missing TLV 0 for nevent");if(o[0][0].length!==32)throw new Error("TLV 0 should be 32 bytes");if(o[2]&&o[2][0].length!==32)throw new Error("TLV 2 should be 32 bytes");if(o[3]&&o[3][0].length!==4)throw new Error("TLV 3 should be 4 bytes");return{type:"nevent",data:{id:I(o[0][0]),relays:o[1]?o[1].map(i=>ut.decode(i)):[],author:o[2]?.[0]?I(o[2][0]):void 0,kind:o[3]?.[0]?parseInt(I(o[3][0]),16):void 0}}}case"naddr":{let o=on(r);if(!o[0]?.[0])throw new Error("missing TLV 0 for naddr");if(!o[2]?.[0])throw new Error("missing TLV 2 for naddr");if(o[2][0].length!==32)throw new Error("TLV 2 should be 32 bytes");if(!o[3]?.[0])throw new Error("missing TLV 3 for naddr");if(o[3][0].length!==4)throw new Error("TLV 3 should be 4 bytes");return{type:"naddr",data:{identifier:ut.decode(o[0][0]),pubkey:I(o[2][0]),kind:parseInt(I(o[3][0]),16),relays:o[1]?o[1].map(i=>ut.decode(i)):[]}}}case"nsec":return{type:e,data:r};case"npub":case"note":return{type:e,data:I(r)};default:throw new Error(`unknown prefix ${e}`)}}function on(t){let e={},n=t;for(;n.length>0;){if(n.length<2)throw new Error("not enough data to read TLV");let r=n[0],o=n[1],i=n.slice(2,2+o);if(n=n.slice(2+o),i.length<o)throw new Error(`not enough data to read on TLV ${r}`);e[r]=e[r]||[],e[r].push(i)}return e}function Re(t){return Ti("npub",M(t))}function ft(t,e){let n=ne.toWords(e);return ne.encode(t,n,Rr)}function Ti(t,e){return ft(t,e)}function Cr(t){let e=cn({0:[M(t.pubkey)],1:(t.relays||[]).map(n=>ht.encode(n))});return ft("nprofile",e)}function sn(t){let e;t.kind!==void 0&&(e=Si(t.kind));let n=cn({0:[M(t.id)],1:(t.relays||[]).map(r=>ht.encode(r)),2:t.author?[M(t.author)]:[],3:e?[new Uint8Array(e)]:[]});return ft("nevent",n)}function an(t){let e=new ArrayBuffer(4);new DataView(e).setUint32(0,t.kind,!1);let n=cn({0:[ht.encode(t.identifier)],1:(t.relays||[]).map(r=>ht.encode(r)),2:[M(t.pubkey)],3:[new Uint8Array(e)]});return ft("naddr",n)}function cn(t){let e=[];return Object.entries(t).reverse().forEach(([n,r])=>{r.forEach(o=>{if(o.length>255)throw new Error(`TLV ${n} value is too long (${o.length} bytes, max 255)`);let i=new Uint8Array(o.length+2);i.set([parseInt(n)],0),i.set([o.length],1),i.set(o,2),e.push(i)})}),te(...e)}var ln,dn=new Set,q=()=>ln;function un(t){let e=t?.pubkey===ln?.pubkey;if(ln=t,!e)for(let n of[...dn])n()}function Br(t){return dn.add(t),()=>{dn.delete(t)}}var re=["wss://relay.damus.io","wss://nos.lol","wss://relay.ditto.pub"],pt=["wss://directory.yabu.me","wss://purplepag.es","wss://indexer.coracle.social","wss://user.kindpag.es","wss://profiles.nostr1.com"];var W=[21,100,200,500,1e3,2e3,5e3,1e4],hn=100,Ge=[[1e4,"zap-amount-10k"],[5e3,"zap-amount-5k"],[2e3,"zap-amount-2k"],[1e3,"zap-amount-1k"],[500,"zap-amount-500"],[200,"zap-amount-200"],[100,"zap-amount-100"]],Ri=5e3;function Le(t,e){let n=e?Ge.find(([r])=>t>=r)?.[1]:void 0;return[...n?[n]:[],...t>=Ri?["big"]:[]]}var fn="lightning:",pn=[["Blixt","blixtwallet:lightning:"],["BlueWallet","bluewallet:lightning:"],["Muun","muun:"],["Phoenix","phoenix:lightning:"],["ZEUS","zeusln:"]];function Nr(t,e,n){return t&e^~t&n}function Pr(t,e,n){return t&e^t&n^e&n}var mt=class{blockLen;outputLen;padOffset;isLE;buffer;view;finished=!1;length=0;pos=0;destroyed=!1;constructor(e,n,r,o){this.blockLen=e,this.outputLen=n,this.padOffset=r,this.isLE=o,this.buffer=new Uint8Array(e),this.view=ct(this.buffer)}update(e){en(this),_(e);let{view:n,buffer:r,blockLen:o}=this,i=e.length;for(let s=0;s<i;){let a=Math.min(o-this.pos,i-s);if(a===o){let c=ct(e);for(;o<=i-s;s+=o)this.process(c,s);continue}r.set(e.subarray(s,s+a),this.pos),this.pos+=a,s+=a,this.pos===o&&(this.process(n,0),this.pos=0)}return this.length+=e.length,this.roundClean(),this}digestInto(e){en(this),pr(e,this),this.finished=!0;let{buffer:n,view:r,blockLen:o,isLE:i}=this,{pos:s}=this;n[s++]=128,We(this.buffer.subarray(s)),this.padOffset>o-s&&(this.process(r,0),s=0);for(let u=s;u<o;u++)n[u]=0;r.setBigUint64(o-8,BigInt(this.length*8),i),this.process(r,0);let a=ct(e),c=this.outputLen;if(c%4)throw new Error("_sha2: outputLen must be aligned to 32bit");let l=c/4,d=this.get();if(l>d.length)throw new Error("_sha2: outputLen bigger than state");for(let u=0;u<l;u++)a.setUint32(4*u,d[u],i)}digest(){let{buffer:e,outputLen:n}=this;this.digestInto(e);let r=e.slice(0,n);return this.destroy(),r}_cloneInto(e){e||=new this.constructor,e.set(...this.get());let{blockLen:n,buffer:r,length:o,finished:i,destroyed:s,pos:a}=this;return e.destroyed=s,e.finished=i,e.length=o,e.pos=a,o%n&&e.buffer.set(r),e}clone(){return this._cloneInto()}},ie=Uint32Array.from([1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]);var Li=Uint32Array.from([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]),le=new Uint32Array(64),mn=class extends mt{constructor(e){super(64,e,8,!1)}get(){let{A:e,B:n,C:r,D:o,E:i,F:s,G:a,H:c}=this;return[e,n,r,o,i,s,a,c]}set(e,n,r,o,i,s,a,c){this.A=e|0,this.B=n|0,this.C=r|0,this.D=o|0,this.E=i|0,this.F=s|0,this.G=a|0,this.H=c|0}process(e,n){for(let u=0;u<16;u++,n+=4)le[u]=e.getUint32(n,!1);for(let u=16;u<64;u++){let f=le[u-15],p=le[u-2],m=J(f,7)^J(f,18)^f>>>3,b=J(p,17)^J(p,19)^p>>>10;le[u]=b+le[u-7]+m+le[u-16]|0}let{A:r,B:o,C:i,D:s,E:a,F:c,G:l,H:d}=this;for(let u=0;u<64;u++){let f=J(a,6)^J(a,11)^J(a,25),p=d+f+Nr(a,c,l)+Li[u]+le[u]|0,b=(J(r,2)^J(r,13)^J(r,22))+Pr(r,o,i)|0;d=l,l=c,c=a,a=s+p|0,s=i,i=o,o=r,r=p+b|0}r=r+this.A|0,o=o+this.B|0,i=i+this.C|0,s=s+this.D|0,a=a+this.E|0,c=c+this.F|0,l=l+this.G|0,d=d+this.H|0,this.set(r,o,i,s,a,c,l,d)}roundClean(){We(le)}destroy(){this.set(0,0,0,0,0,0,0,0),We(this.buffer)}},gn=class extends mn{A=ie[0]|0;B=ie[1]|0;C=ie[2]|0;D=ie[3]|0;E=ie[4]|0;F=ie[5]|0;G=ie[6]|0;H=ie[7]|0;constructor(){super(32)}};var pe=gr(()=>new gn,br(1));var yn=BigInt(0),bn=BigInt(1);function wn(t,e=""){if(typeof t!="boolean"){let n=e&&`"${e}" `;throw new Error(n+"expected boolean, got type="+typeof t)}return t}function Ci(t){if(typeof t=="bigint"){if(!Ni(t))throw new Error("positive bigint expected, got "+t)}else Te(t);return t}function Ir(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);return t===""?yn:BigInt("0x"+t)}function Ce(t){return Ir(I(t))}function xn(t){return Ir(I(Bi(_(t)).reverse()))}function gt(t,e){Te(e),t=Ci(t);let n=M(t.toString(16).padStart(e*2,"0"));if(n.length!==e)throw new Error("number too large");return n}function vn(t,e){return gt(t,e).reverse()}function Bi(t){return Uint8Array.from(t)}function Mr(t){return Uint8Array.from(t,(e,n)=>{let r=e.charCodeAt(0);if(e.length!==1||r>127)throw new Error(`string contains non-ASCII character "${t[n]}" with code ${r} at position ${n}`);return r})}var Ni=t=>typeof t=="bigint"&&yn<=t;function En(t){let e;for(e=0;t>yn;t>>=bn,e+=1);return e}var bt=t=>(bn<<BigInt(t))-bn;function yt(t,e={},n={}){if(!t||typeof t!="object")throw new Error("expected valid options object");function r(i,s,a){let c=t[i];if(a&&c===void 0)return;let l=typeof c;if(l!==s||c===null)throw new Error(`param "${i}" is invalid: expected ${s}, got ${l}`)}let o=(i,s)=>Object.entries(i).forEach(([a,c])=>r(a,c,s));o(e,!1),o(n,!0)}function kn(t){let e=new WeakMap;return(n,...r)=>{let o=e.get(n);if(o!==void 0)return o;let i=t(n,...r);return e.set(n,i),i}}var $=BigInt(0),U=BigInt(1),me=BigInt(2),Hr=BigInt(3),zr=BigInt(4),Ur=BigInt(5),Pi=BigInt(7),Dr=BigInt(8),Ii=BigInt(9),$r=BigInt(16);function Q(t,e){let n=t%e;return n>=$?n:e+n}function j(t,e,n){let r=t;for(;e-- >$;)r*=r,r%=n;return r}function _r(t,e){if(t===$)throw new Error("invert: expected non-zero number");if(e<=$)throw new Error("invert: expected positive modulus, got "+e);let n=Q(t,e),r=e,o=$,i=U,s=U,a=$;for(;n!==$;){let l=r/n,d=r%n,u=o-s*l,f=i-a*l;r=n,n=d,o=s,i=a,s=u,a=f}if(r!==U)throw new Error("invert: does not exist");return Q(o,e)}function Sn(t,e,n){if(!t.eql(t.sqr(e),n))throw new Error("Cannot find square root")}function Zr(t,e){let n=(t.ORDER+U)/zr,r=t.pow(e,n);return Sn(t,r,e),r}function Mi(t,e){let n=(t.ORDER-Ur)/Dr,r=t.mul(e,me),o=t.pow(r,n),i=t.mul(e,o),s=t.mul(t.mul(i,me),o),a=t.mul(i,t.sub(s,t.ONE));return Sn(t,a,e),a}function _i(t){let e=Be(t),n=qr(t),r=n(e,e.neg(e.ONE)),o=n(e,r),i=n(e,e.neg(r)),s=(t+Pi)/$r;return(a,c)=>{let l=a.pow(c,s),d=a.mul(l,r),u=a.mul(l,o),f=a.mul(l,i),p=a.eql(a.sqr(d),c),m=a.eql(a.sqr(u),c);l=a.cmov(l,d,p),d=a.cmov(f,u,m);let b=a.eql(a.sqr(d),c),E=a.cmov(l,d,b);return Sn(a,E,c),E}}function qr(t){if(t<Hr)throw new Error("sqrt is not defined for small field");let e=t-U,n=0;for(;e%me===$;)e/=me,n++;let r=me,o=Be(t);for(;Or(o,r)===1;)if(r++>1e3)throw new Error("Cannot find square root: probably non-prime P");if(n===1)return Zr;let i=o.pow(r,e),s=(e+U)/me;return function(c,l){if(c.is0(l))return l;if(Or(c,l)!==1)throw new Error("Cannot find square root");let d=n,u=c.mul(c.ONE,i),f=c.pow(l,e),p=c.pow(l,s);for(;!c.eql(f,c.ONE);){if(c.is0(f))return c.ZERO;let m=1,b=c.sqr(f);for(;!c.eql(b,c.ONE);)if(m++,b=c.sqr(b),m===d)throw new Error("Cannot find square root");let E=U<<BigInt(d-m-1),O=c.pow(u,E);d=m,u=c.sqr(O),f=c.mul(f,u),p=c.mul(p,O)}return p}}function Oi(t){return t%zr===Hr?Zr:t%Dr===Ur?Mi:t%$r===Ii?_i(t):qr(t)}var Hi=["create","isValid","is0","neg","inv","sqrt","sqr","eql","add","sub","mul","pow","div","addN","subN","mulN","sqrN"];function Vr(t){let e={ORDER:"bigint",BYTES:"number",BITS:"number"},n=Hi.reduce((r,o)=>(r[o]="function",r),e);return yt(t,n),t}function zi(t,e,n){if(n<$)throw new Error("invalid exponent, negatives unsupported");if(n===$)return t.ONE;if(n===U)return e;let r=t.ONE,o=e;for(;n>$;)n&U&&(r=t.mul(r,o)),o=t.sqr(o),n>>=U;return r}function Tn(t,e,n=!1){let r=new Array(e.length).fill(n?t.ZERO:void 0),o=e.reduce((s,a,c)=>t.is0(a)?s:(r[c]=s,t.mul(s,a)),t.ONE),i=t.inv(o);return e.reduceRight((s,a,c)=>t.is0(a)?s:(r[c]=t.mul(s,r[c]),t.mul(s,a)),i),r}function Or(t,e){let n=(t.ORDER-U)/me,r=t.pow(e,n),o=t.eql(r,t.ONE),i=t.eql(r,t.ZERO),s=t.eql(r,t.neg(t.ONE));if(!o&&!i&&!s)throw new Error("invalid Legendre symbol result");return o?1:i?0:-1}function Ui(t,e){e!==void 0&&Te(e);let n=e!==void 0?e:t.toString(2).length,r=Math.ceil(n/8);return{nBitLength:n,nByteLength:r}}var An=class{ORDER;BITS;BYTES;isLE;ZERO=$;ONE=U;_lengths;_sqrt;_mod;constructor(e,n={}){if(e<=$)throw new Error("invalid field: expected ORDER > 0, got "+e);let r;this.isLE=!1,n!=null&&typeof n=="object"&&(typeof n.BITS=="number"&&(r=n.BITS),typeof n.sqrt=="function"&&(this.sqrt=n.sqrt),typeof n.isLE=="boolean"&&(this.isLE=n.isLE),n.allowedLengths&&(this._lengths=n.allowedLengths?.slice()),typeof n.modFromBytes=="boolean"&&(this._mod=n.modFromBytes));let{nBitLength:o,nByteLength:i}=Ui(e,r);if(i>2048)throw new Error("invalid field: expected ORDER of <= 2048 bytes");this.ORDER=e,this.BITS=o,this.BYTES=i,this._sqrt=void 0,Object.preventExtensions(this)}create(e){return Q(e,this.ORDER)}isValid(e){if(typeof e!="bigint")throw new Error("invalid field element: expected bigint, got "+typeof e);return $<=e&&e<this.ORDER}is0(e){return e===$}isValidNot0(e){return!this.is0(e)&&this.isValid(e)}isOdd(e){return(e&U)===U}neg(e){return Q(-e,this.ORDER)}eql(e,n){return e===n}sqr(e){return Q(e*e,this.ORDER)}add(e,n){return Q(e+n,this.ORDER)}sub(e,n){return Q(e-n,this.ORDER)}mul(e,n){return Q(e*n,this.ORDER)}pow(e,n){return zi(this,e,n)}div(e,n){return Q(e*_r(n,this.ORDER),this.ORDER)}sqrN(e){return e*e}addN(e,n){return e+n}subN(e,n){return e-n}mulN(e,n){return e*n}inv(e){return _r(e,this.ORDER)}sqrt(e){return this._sqrt||(this._sqrt=Oi(this.ORDER)),this._sqrt(this,e)}toBytes(e){return this.isLE?vn(e,this.BYTES):gt(e,this.BYTES)}fromBytes(e,n=!1){_(e);let{_lengths:r,BYTES:o,isLE:i,ORDER:s,_mod:a}=this;if(r){if(!r.includes(e.length)||e.length>o)throw new Error("Field.fromBytes: expected "+r+" bytes, got "+e.length);let l=new Uint8Array(o);l.set(e,i?0:l.length-e.length),e=l}if(e.length!==o)throw new Error("Field.fromBytes: expected "+o+" bytes, got "+e.length);let c=i?xn(e):Ce(e);if(a&&(c=Q(c,s)),!n&&!this.isValid(c))throw new Error("invalid field element: outside of range 0..ORDER");return c}invertBatch(e){return Tn(this,e)}cmov(e,n,r){return r?n:e}};function Be(t,e={}){return new An(t,e)}function Wr(t){if(typeof t!="bigint")throw new Error("field order must be bigint");let e=t.toString(2).length;return Math.ceil(e/8)}function Di(t){let e=Wr(t);return e+Math.ceil(e/2)}function jr(t,e,n=!1){_(t);let r=t.length,o=Wr(e),i=Di(e);if(r<16||r<i||r>1024)throw new Error("expected "+i+"-1024 bytes of input, got "+r);let s=n?xn(t):Ce(t),a=Q(s,e-U)+U;return n?vn(a,o):gt(a,o)}var Ne=BigInt(0),ge=BigInt(1);function Ye(t,e){let n=e.negate();return t?n:e}function Bn(t,e){let n=Tn(t.Fp,e.map(r=>r.Z));return e.map((r,o)=>t.fromAffine(r.toAffine(n[o])))}function Yr(t,e){if(!Number.isSafeInteger(t)||t<=0||t>e)throw new Error("invalid window size, expected [1.."+e+"], got W="+t)}function Rn(t,e){Yr(t,e);let n=Math.ceil(e/t)+1,r=2**(t-1),o=2**t,i=bt(t),s=BigInt(t);return{windows:n,windowSize:r,mask:i,maxNumber:o,shiftBy:s}}function Kr(t,e,n){let{windowSize:r,mask:o,maxNumber:i,shiftBy:s}=n,a=Number(t&o),c=t>>s;a>r&&(a-=i,c+=ge);let l=e*r,d=l+Math.abs(a)-1,u=a===0,f=a<0,p=e%2!==0;return{nextN:c,offset:d,isZero:u,isNeg:f,isNegF:p,offsetF:l}}var Ln=new WeakMap,Xr=new WeakMap;function Cn(t){return Xr.get(t)||1}function Fr(t){if(t!==Ne)throw new Error("invalid wNAF")}var wt=class{BASE;ZERO;Fn;bits;constructor(e,n){this.BASE=e.BASE,this.ZERO=e.ZERO,this.Fn=e.Fn,this.bits=n}_unsafeLadder(e,n,r=this.ZERO){let o=e;for(;n>Ne;)n&ge&&(r=r.add(o)),o=o.double(),n>>=ge;return r}precomputeWindow(e,n){let{windows:r,windowSize:o}=Rn(n,this.bits),i=[],s=e,a=s;for(let c=0;c<r;c++){a=s,i.push(a);for(let l=1;l<o;l++)a=a.add(s),i.push(a);s=a.double()}return i}wNAF(e,n,r){if(!this.Fn.isValid(r))throw new Error("invalid scalar");let o=this.ZERO,i=this.BASE,s=Rn(e,this.bits);for(let a=0;a<s.windows;a++){let{nextN:c,offset:l,isZero:d,isNeg:u,isNegF:f,offsetF:p}=Kr(r,a,s);r=c,d?i=i.add(Ye(f,n[p])):o=o.add(Ye(u,n[l]))}return Fr(r),{p:o,f:i}}wNAFUnsafe(e,n,r,o=this.ZERO){let i=Rn(e,this.bits);for(let s=0;s<i.windows&&r!==Ne;s++){let{nextN:a,offset:c,isZero:l,isNeg:d}=Kr(r,s,i);if(r=a,!l){let u=n[c];o=o.add(d?u.negate():u)}}return Fr(r),o}getPrecomputes(e,n,r){let o=Ln.get(n);return o||(o=this.precomputeWindow(n,e),e!==1&&(typeof r=="function"&&(o=r(o)),Ln.set(n,o))),o}cached(e,n,r){let o=Cn(e);return this.wNAF(o,this.getPrecomputes(o,e,r),n)}unsafe(e,n,r,o){let i=Cn(e);return i===1?this._unsafeLadder(e,n,o):this.wNAFUnsafe(i,this.getPrecomputes(i,e,r),n,o)}createCache(e,n){Yr(n,this.bits),Xr.set(e,n),Ln.delete(e)}hasCache(e){return Cn(e)!==1}};function Jr(t,e,n,r){let o=e,i=t.ZERO,s=t.ZERO;for(;n>Ne||r>Ne;)n&ge&&(i=i.add(o)),r&ge&&(s=s.add(o)),o=o.double(),n>>=ge,r>>=ge;return{p1:i,p2:s}}function Gr(t,e,n){if(e){if(e.ORDER!==t)throw new Error("Field.ORDER must match order: Fp == p, Fn == n");return Vr(e),e}else return Be(t,{isLE:n})}function Qr(t,e,n={},r){if(r===void 0&&(r=t==="edwards"),!e||typeof e!="object")throw new Error(`expected valid ${t} CURVE object`);for(let c of["p","n","h"]){let l=e[c];if(!(typeof l=="bigint"&&l>Ne))throw new Error(`CURVE.${c} must be positive bigint`)}let o=Gr(e.p,n.Fp,r),i=Gr(e.n,n.Fn,r),a=["Gx","Gy","a",t==="weierstrass"?"b":"d"];for(let c of a)if(!o.isValid(e[c]))throw new Error(`CURVE.${c} must be valid field element of CURVE.Fp`);return e=Object.freeze(Object.assign({},e)),{CURVE:e,Fp:o,Fn:i}}function Nn(t,e){return function(r){let o=t(r);return{secretKey:o,publicKey:e(o)}}}var eo=(t,e)=>(t+(t>=0?e:-e)/Zi)/e;function $i(t,e,n){let[[r,o],[i,s]]=e,a=eo(s*t,n),c=eo(-o*t,n),l=t-a*r-c*i,d=-a*o-c*s,u=l<Xe,f=d<Xe;u&&(l=-l),f&&(d=-d);let p=bt(Math.ceil(En(n)/2))+vt;if(l<Xe||l>=p||d<Xe||d>=p)throw new Error("splitScalar (endomorphism): failed, k="+t);return{k1neg:u,k1:l,k2neg:f,k2:d}}var Xe=BigInt(0),vt=BigInt(1),Zi=BigInt(2),xt=BigInt(3),qi=BigInt(4);function to(t,e={}){let n=Qr("weierstrass",t,e),{Fp:r,Fn:o}=n,i=n.CURVE,{h:s,n:a}=i;yt(e,{},{allowInfinityPoint:"boolean",clearCofactor:"function",isTorsionFree:"function",fromBytes:"function",toBytes:"function",endo:"object"});let{endo:c}=e;if(c&&(!r.is0(i.a)||typeof c.beta!="bigint"||!Array.isArray(c.basises)))throw new Error('invalid endo: expected "beta": bigint and "basises": array');let l=Wi(r,o);function d(){if(!r.isOdd)throw new Error("compression is not supported: Field does not have .isOdd()")}function u(L,g,y){let{x:v,y:k}=g.toAffine(),C=r.toBytes(v);if(wn(y,"isCompressed"),y){d();let T=!r.isOdd(k);return te(Vi(T),C)}else return te(Uint8Array.of(4),C,r.toBytes(k))}function f(L){_(L,void 0,"Point");let{publicKey:g,publicKeyUncompressed:y}=l,v=L.length,k=L[0],C=L.subarray(1);if(v===g&&(k===2||k===3)){let T=r.fromBytes(C);if(!r.isValid(T))throw new Error("bad point: is not on curve, wrong x");let A=b(T),w;try{w=r.sqrt(A)}catch(F){let H=F instanceof Error?": "+F.message:"";throw new Error("bad point: is not on curve, sqrt error"+H)}d();let S=r.isOdd(w);return(k&1)===1!==S&&(w=r.neg(w)),{x:T,y:w}}else if(v===y&&k===4){let T=r.BYTES,A=r.fromBytes(C.subarray(0,T)),w=r.fromBytes(C.subarray(T,T*2));if(!E(A,w))throw new Error("bad point: is not on curve");return{x:A,y:w}}else throw new Error(`bad point: got length ${v}, expected compressed=${g} or uncompressed=${y}`)}let p=e.toBytes||u,m=e.fromBytes||f;function b(L){let g=r.sqr(L),y=r.mul(g,L);return r.add(r.add(y,r.mul(L,i.a)),i.b)}function E(L,g){let y=r.sqr(g),v=b(L);return r.eql(y,v)}if(!E(i.Gx,i.Gy))throw new Error("bad curve params: generator point");let O=r.mul(r.pow(i.a,xt),qi),x=r.mul(r.sqr(i.b),BigInt(27));if(r.is0(r.add(O,x)))throw new Error("bad curve params: a or b");function z(L,g,y=!1){if(!r.isValid(g)||y&&r.is0(g))throw new Error(`bad point coordinate ${L}`);return g}function fe(L){if(!(L instanceof P))throw new Error("Weierstrass Point expected")}function ot(L){if(!c||!c.basises)throw new Error("no endo");return $i(L,c.basises,o.ORDER)}let it=kn((L,g)=>{let{X:y,Y:v,Z:k}=L;if(r.eql(k,r.ONE))return{x:y,y:v};let C=L.is0();g==null&&(g=C?r.ONE:r.inv(k));let T=r.mul(y,g),A=r.mul(v,g),w=r.mul(k,g);if(C)return{x:r.ZERO,y:r.ZERO};if(!r.eql(w,r.ONE))throw new Error("invZ was invalid");return{x:T,y:A}}),ui=kn(L=>{if(L.is0()){if(e.allowInfinityPoint&&!r.is0(L.Y))return;throw new Error("bad point: ZERO")}let{x:g,y}=L.toAffine();if(!r.isValid(g)||!r.isValid(y))throw new Error("bad point: x or y not field elements");if(!E(g,y))throw new Error("bad point: equation left != right");if(!L.isTorsionFree())throw new Error("bad point: not in prime-order subgroup");return!0});function or(L,g,y,v,k){return y=new P(r.mul(y.X,L),y.Y,y.Z),g=Ye(v,g),y=Ye(k,y),g.add(y)}class P{static BASE=new P(i.Gx,i.Gy,r.ONE);static ZERO=new P(r.ZERO,r.ONE,r.ZERO);static Fp=r;static Fn=o;X;Y;Z;constructor(g,y,v){this.X=z("x",g),this.Y=z("y",y,!0),this.Z=z("z",v),Object.freeze(this)}static CURVE(){return i}static fromAffine(g){let{x:y,y:v}=g||{};if(!g||!r.isValid(y)||!r.isValid(v))throw new Error("invalid affine point");if(g instanceof P)throw new Error("projective point not allowed");return r.is0(y)&&r.is0(v)?P.ZERO:new P(y,v,r.ONE)}static fromBytes(g){let y=P.fromAffine(m(_(g,void 0,"point")));return y.assertValidity(),y}static fromHex(g){return P.fromBytes(M(g))}get x(){return this.toAffine().x}get y(){return this.toAffine().y}precompute(g=8,y=!0){return qe.createCache(this,g),y||this.multiply(xt),this}assertValidity(){ui(this)}hasEvenY(){let{y:g}=this.toAffine();if(!r.isOdd)throw new Error("Field doesn't support isOdd");return!r.isOdd(g)}equals(g){fe(g);let{X:y,Y:v,Z:k}=this,{X:C,Y:T,Z:A}=g,w=r.eql(r.mul(y,A),r.mul(C,k)),S=r.eql(r.mul(v,A),r.mul(T,k));return w&&S}negate(){return new P(this.X,r.neg(this.Y),this.Z)}double(){let{a:g,b:y}=i,v=r.mul(y,xt),{X:k,Y:C,Z:T}=this,A=r.ZERO,w=r.ZERO,S=r.ZERO,R=r.mul(k,k),F=r.mul(C,C),H=r.mul(T,T),B=r.mul(k,C);return B=r.add(B,B),S=r.mul(k,T),S=r.add(S,S),A=r.mul(g,S),w=r.mul(v,H),w=r.add(A,w),A=r.sub(F,w),w=r.add(F,w),w=r.mul(A,w),A=r.mul(B,A),S=r.mul(v,S),H=r.mul(g,H),B=r.sub(R,H),B=r.mul(g,B),B=r.add(B,S),S=r.add(R,R),R=r.add(S,R),R=r.add(R,H),R=r.mul(R,B),w=r.add(w,R),H=r.mul(C,T),H=r.add(H,H),R=r.mul(H,B),A=r.sub(A,R),S=r.mul(H,F),S=r.add(S,S),S=r.add(S,S),new P(A,w,S)}add(g){fe(g);let{X:y,Y:v,Z:k}=this,{X:C,Y:T,Z:A}=g,w=r.ZERO,S=r.ZERO,R=r.ZERO,F=i.a,H=r.mul(i.b,xt),B=r.mul(y,C),Y=r.mul(v,T),X=r.mul(k,A),Ae=r.add(y,v),D=r.add(C,T);Ae=r.mul(Ae,D),D=r.add(B,Y),Ae=r.sub(Ae,D),D=r.add(y,k);let ee=r.add(C,A);return D=r.mul(D,ee),ee=r.add(B,X),D=r.sub(D,ee),ee=r.add(v,k),w=r.add(T,A),ee=r.mul(ee,w),w=r.add(Y,X),ee=r.sub(ee,w),R=r.mul(F,D),w=r.mul(H,X),R=r.add(w,R),w=r.sub(Y,R),R=r.add(Y,R),S=r.mul(w,R),Y=r.add(B,B),Y=r.add(Y,B),X=r.mul(F,X),D=r.mul(H,D),Y=r.add(Y,X),X=r.sub(B,X),X=r.mul(F,X),D=r.add(D,X),B=r.mul(Y,D),S=r.add(S,B),B=r.mul(ee,D),w=r.mul(Ae,w),w=r.sub(w,B),B=r.mul(Ae,Y),R=r.mul(ee,R),R=r.add(R,B),new P(w,S,R)}subtract(g){return this.add(g.negate())}is0(){return this.equals(P.ZERO)}multiply(g){let{endo:y}=e;if(!o.isValidNot0(g))throw new Error("invalid scalar: out of range");let v,k,C=T=>qe.cached(this,T,A=>Bn(P,A));if(y){let{k1neg:T,k1:A,k2neg:w,k2:S}=ot(g),{p:R,f:F}=C(A),{p:H,f:B}=C(S);k=F.add(B),v=or(y.beta,R,H,T,w)}else{let{p:T,f:A}=C(g);v=T,k=A}return Bn(P,[v,k])[0]}multiplyUnsafe(g){let{endo:y}=e,v=this;if(!o.isValid(g))throw new Error("invalid scalar: out of range");if(g===Xe||v.is0())return P.ZERO;if(g===vt)return v;if(qe.hasCache(this))return this.multiply(g);if(y){let{k1neg:k,k1:C,k2neg:T,k2:A}=ot(g),{p1:w,p2:S}=Jr(P,v,C,A);return or(y.beta,w,S,k,T)}else return qe.unsafe(v,g)}toAffine(g){return it(this,g)}isTorsionFree(){let{isTorsionFree:g}=e;return s===vt?!0:g?g(P,this):qe.unsafe(this,a).is0()}clearCofactor(){let{clearCofactor:g}=e;return s===vt?this:g?g(P,this):this.multiplyUnsafe(s)}isSmallOrder(){return this.multiplyUnsafe(s).is0()}toBytes(g=!0){return wn(g,"isCompressed"),this.assertValidity(),p(P,this,g)}toHex(g=!0){return I(this.toBytes(g))}toString(){return`<Point ${this.is0()?"ZERO":this.toHex()}>`}}let ir=o.BITS,qe=new wt(P,e.endo?Math.ceil(ir/2):ir);return P.BASE.precompute(8),P}function Vi(t){return Uint8Array.of(t?2:3)}function Wi(t,e){return{secretKey:e.BYTES,publicKey:1+t.BYTES,publicKeyUncompressed:1+2*t.BYTES,publicKeyHasPrefix:!0,signature:2*e.BYTES}}var At={p:BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"),n:BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141"),h:BigInt(1),a:BigInt(0),b:BigInt(7),Gx:BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"),Gy:BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8")},ji={beta:BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),basises:[[BigInt("0x3086d221a7d46bcde86c90e49284eb15"),-BigInt("0xe4437ed6010e88286f547fa90abfe4c3")],[BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8"),BigInt("0x3086d221a7d46bcde86c90e49284eb15")]]},Ki=BigInt(0),Pn=BigInt(2);function Fi(t){let e=At.p,n=BigInt(3),r=BigInt(6),o=BigInt(11),i=BigInt(22),s=BigInt(23),a=BigInt(44),c=BigInt(88),l=t*t*t%e,d=l*l*t%e,u=j(d,n,e)*d%e,f=j(u,n,e)*d%e,p=j(f,Pn,e)*l%e,m=j(p,o,e)*p%e,b=j(m,i,e)*m%e,E=j(b,a,e)*b%e,O=j(E,c,e)*E%e,x=j(O,a,e)*b%e,z=j(x,n,e)*d%e,fe=j(z,s,e)*m%e,ot=j(fe,r,e)*l%e,it=j(ot,Pn,e);if(!Et.eql(Et.sqr(it),t))throw new Error("Cannot find square root");return it}var Et=Be(At.p,{sqrt:Fi}),Pe=to(At,{Fp:Et,endo:ji});var no={};function kt(t,...e){let n=no[t];if(n===void 0){let r=pe(Mr(t));n=te(r,r),no[t]=n}return pe(te(n,...e))}var Mn=t=>t.toBytes(!0).slice(1),_n=t=>t%Pn===Ki;function In(t){let{Fn:e,BASE:n}=Pe,r=e.fromBytes(t),o=n.multiply(r);return{scalar:_n(o.y)?r:e.neg(r),bytes:Mn(o)}}function oo(t){let e=Et;if(!e.isValidNot0(t))throw new Error("invalid x: Fail if x \u2265 p");let n=e.create(t*t),r=e.create(n*t+BigInt(7)),o=e.sqrt(r);_n(o)||(o=e.neg(o));let i=Pe.fromAffine({x:t,y:o});return i.assertValidity(),i}var Je=Ce;function io(...t){return Pe.Fn.create(Je(kt("BIP0340/challenge",...t)))}function ro(t){return In(t).bytes}function Gi(t,e,n=je(32)){let{Fn:r}=Pe,o=_(t,void 0,"message"),{bytes:i,scalar:s}=In(e),a=_(n,32,"auxRand"),c=r.toBytes(s^Je(kt("BIP0340/aux",a))),l=kt("BIP0340/nonce",c,i,o),{bytes:d,scalar:u}=In(l),f=io(d,i,o),p=new Uint8Array(64);if(p.set(d,0),p.set(r.toBytes(r.create(u+f*s)),32),!so(p,o,i))throw new Error("sign: Invalid signature produced");return p}function so(t,e,n){let{Fp:r,Fn:o,BASE:i}=Pe,s=_(t,64,"signature"),a=_(e,void 0,"message"),c=_(n,32,"publicKey");try{let l=oo(Je(c)),d=Je(s.subarray(0,32));if(!r.isValidNot0(d))return!1;let u=Je(s.subarray(32,64));if(!o.isValidNot0(u))return!1;let f=io(o.toBytes(d),Mn(l),a),p=i.multiplyUnsafe(u).add(l.multiplyUnsafe(o.neg(f))),{x:m,y:b}=p.toAffine();return!(p.is0()||!_n(b)||m!==d)}catch{return!1}}var G=(()=>{let n=(r=je(48))=>jr(r,At.n);return{keygen:Nn(n,ro),getPublicKey:ro,sign:Gi,verify:so,Point:Pe,utils:{randomSecretKey:n,taggedHash:kt,lift_x:oo,pointToBytes:Mn},lengths:{secretKey:32,publicKey:32,publicKeyHasPrefix:!1,signature:64,seed:48}}})();var Wc=new TextDecoder("utf-8"),Yi=new TextEncoder;function Xi(t){if(t.length!==64)return!1;for(let e=0;e<64;e++){let n=t.charCodeAt(e);if(isNaN(n)||n<48||n>102||n>57&&n<97)return!1}return!0}var Ie=Symbol("verified"),Ji=t=>t instanceof Object;function Qi(t){if(!Ji(t)||typeof t.kind!="number"||typeof t.content!="string"||typeof t.created_at!="number"||typeof t.pubkey!="string"||!Xi(t.pubkey)||!Array.isArray(t.tags))return!1;for(let e=0;e<t.tags.length;e++){let n=t.tags[e];if(!Array.isArray(n))return!1;for(let r=0;r<n.length;r++)if(typeof n[r]!="string")return!1}return!0}var es=class{generateSecretKey(){return G.utils.randomSecretKey()}getPublicKey(t){return I(G.getPublicKey(t))}finalizeEvent(t,e){let n=t;return n.pubkey=I(G.getPublicKey(e)),n.id=On(n),n.sig=I(G.sign(M(On(n)),e)),n[Ie]=!0,n}verifyEvent(t){if(typeof t[Ie]=="boolean")return t[Ie];try{let e=On(t);if(e!==t.id)return t[Ie]=!1,!1;let n=G.verify(M(t.sig),M(e),M(t.pubkey));return t[Ie]=n,n}catch{return t[Ie]=!1,!1}}};function ts(t){if(!Qi(t))throw new Error("can't serialize event with wrong or missing properties");return JSON.stringify([0,t.pubkey,t.created_at,t.kind,t.tags,t.content])}function On(t){let e=pe(Yi.encode(ts(t)));return I(e)}var St=new es,ao=St.generateSecretKey,Kc=St.getPublicKey,co=St.finalizeEvent,Hn=St.verifyEvent;var ns={titleTo:t=>`To ${t}`,close:"Close",back:"Back",zap:"Send a Zap",zapShort:"Zap",zapAmount:t=>`Send ${t} sats`,received:"Received Zaps",openList:"Open the list of Zaps",loading:"Loading...",empty:["No Zaps yet!","Send the first Zap!"],more:"Show more",showing:t=>`Showing ${t} Zaps`,noneVerified:"No Zaps could be verified yet.",openUnverified:"See the unverified Zaps",unreachable:"Couldn't reach the relays.",retry:"Try again",anonymousSender:"anonymous",nameless:"nameless",unverified:"unverified",unverifiedHint:"This can't be shown to come from the recipient's current wallet. It may be from a wallet they used before, for somebody else, or fake.",openPost:"Open the zapped post",sendTo:"To",you:"You",preview:"This is how it will look",extensionAccount:"Extension account",showName:"Show my name",logIn:"Log in to show my name",change:"Change",changeAccount:"Change the account",amount:"Amount in sats",pickAmount:"Pick an amount",comment:"Comment (optional)",anonymous:"Zap anonymously",publicNamed:"Anyone will be able to see your name, the amount and your comment.",publicAnonymous:"Your name won't be shown. Anyone will be able to see the amount and your comment.",approveInApp:"Approve it in your signer app",approveInNosskey:"Approve it in Nosskey",split:t=>`This post asks to split Zaps between ${t} people. This Zap will go to the author alone.`,doubts:{contact:"The relay names this account as its contact. That may not be where its operator wants to receive money, so check who it is first.",otherAdmin:"This Zap goes to somebody other than the administrator that the relay names. Check who it is first.",unknownAdmin:"It couldn't be checked whether this account runs the relay. Check who it is first."},checkingRecipient:"Checking the recipient...",confirmContact:"Zap this account",gettingInvoice:"Getting an invoice...",wholeSats:"Enter a whole number of sats.",range:(t,e)=>`The recipient's wallet accepts ${t} to ${e} sats.`,payment:"Payment",payTo:t=>`to ${t}`,waiting:"Waiting for the payment... If you have paid already, you can close this. Don't pay again.",copy:"Copy invoice",copied:"Copied!",copyFailed:"Couldn't copy",browserWallet:"Pay with the browser wallet",browserWalletFailed:"The browser wallet didn't pay. You can pay with the QR code instead.",wallet:"Lightning wallet",defaultWallet:"Default wallet",otherWallet:"Another wallet",openWallet:"Open wallet",sent:"Payment sent. Waiting for the Zap to arrive...",arrived:"Your Zap has arrived",errors:{noPost:"Couldn't find the post to zap on the relays.",noRecipient:"This page doesn't say who receives its Zaps, so there is nobody to zap.",relayUnreachable:"Couldn't read the relay's information, so there is nobody to zap.",noRelayContact:"The relay doesn't say whose it is, so there is nobody to zap.",noProfile:"Couldn't find the recipient's profile on the relays.",noAddress:"The recipient has no Lightning address, so they can't receive Zaps.",walletUnreachable:"Couldn't reach the recipient's Lightning wallet.",zapsUnsupported:"The recipient's wallet doesn't support Zaps.",walletInvalid:"The recipient's wallet sent an invalid answer.",walletRefused:"The recipient's wallet refused the request.",wrongAmount:"The recipient's wallet sent an invoice for a different amount, so it isn't shown.",notSigned:"The Zap wasn't signed. Try again, or send it anonymously.",badSignature:"The signature that came back is invalid."},unknownError:"Something went wrong. Please try again."},rs={titleTo:t=>`${t} \u3078\u306EZap`,close:"\u9589\u3058\u308B",back:"\u623B\u308B",zap:"Zap\u3092\u9001\u308B",zapShort:"Zap",zapAmount:t=>`${t} sats\u3092\u9001\u308B`,received:"\u5C4A\u3044\u305FZap",openList:"Zap\u306E\u4E00\u89A7\u3092\u958B\u304F",loading:"\u8AAD\u307F\u8FBC\u307F\u4E2D...",empty:["\u307E\u3060Zap\u304C\u3042\u308A\u307E\u305B\u3093","\u6700\u521D\u306EZap\u3092\u9001\u308D\u3046\uFF01"],more:"\u3082\u3063\u3068\u898B\u308B",showing:t=>`${t}\u4EF6\u306EZap\u3092\u8868\u793A\u3057\u3066\u3044\u307E\u3059`,noneVerified:"\u78BA\u8A8D\u3067\u304D\u305FZap\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002",openUnverified:"\u672A\u78BA\u8A8D\u306EZap\u3092\u898B\u308B",unreachable:"\u30EA\u30EC\u30FC\u306B\u3064\u306A\u304C\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",retry:"\u3082\u3046\u4E00\u5EA6\u8A66\u3059",anonymousSender:"\u533F\u540D",nameless:"\u540D\u524D\u306A\u3057",unverified:"\u672A\u78BA\u8A8D",unverifiedHint:"\u53D7\u53D6\u4EBA\u304C\u4ECA\u4F7F\u3063\u3066\u3044\u308B\u30A6\u30A9\u30EC\u30C3\u30C8\u304B\u3089\u51FA\u305F\u3082\u306E\u3060\u3068\u78BA\u8A8D\u3067\u304D\u307E\u305B\u3093\u3002\u4EE5\u524D\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3084\u5225\u306E\u4EBA\u306B\u5C4A\u3044\u305F\u3082\u306E\u304B\u3001\u507D\u306EZap\u306E\u53EF\u80FD\u6027\u304C\u3042\u308A\u307E\u3059\u3002",openPost:"Zap\u3055\u308C\u305F\u6295\u7A3F\u3092\u958B\u304F",sendTo:"\u9001\u308A\u5148",you:"\u3042\u306A\u305F",preview:"\u3053\u3046\u8868\u793A\u3055\u308C\u307E\u3059",extensionAccount:"\u62E1\u5F35\u6A5F\u80FD\u306E\u30A2\u30AB\u30A6\u30F3\u30C8",showName:"\u540D\u524D\u3092\u8868\u793A",logIn:"\u30ED\u30B0\u30A4\u30F3\u3057\u3066\u540D\u524D\u3092\u51FA\u3059",change:"\u5909\u66F4",changeAccount:"\u30A2\u30AB\u30A6\u30F3\u30C8\u3092\u5909\u66F4",amount:"\u91D1\u984D\uFF08sats\uFF09",pickAmount:"\u91D1\u984D\u3092\u9078\u3076",comment:"\u30B3\u30E1\u30F3\u30C8\uFF08\u4EFB\u610F\uFF09",anonymous:"\u533F\u540D\u3067\u9001\u308B",publicNamed:"\u3042\u306A\u305F\u306E\u540D\u524D\u3001\u91D1\u984D\u3001\u30B3\u30E1\u30F3\u30C8\u306F\u8AB0\u3067\u3082\u898B\u3089\u308C\u307E\u3059\u3002",publicAnonymous:"\u540D\u524D\u306F\u51FA\u307E\u305B\u3093\u3002\u91D1\u984D\u3068\u30B3\u30E1\u30F3\u30C8\u306F\u8AB0\u3067\u3082\u898B\u3089\u308C\u307E\u3059\u3002",approveInApp:"\u7F72\u540D\u30A2\u30D7\u30EA\u3067\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044",approveInNosskey:"Nosskey\u3067\u8A31\u53EF\u3057\u3066\u304F\u3060\u3055\u3044",split:t=>`\u3053\u306E\u6295\u7A3F\u306FZap\u3092${t}\u4EBA\u3067\u5206\u3051\u308B\u8A2D\u5B9A\u3067\u3059\u304C\u3001\u3053\u306EZap\u306F\u6295\u7A3F\u8005\u3060\u3051\u306B\u5C4A\u304D\u307E\u3059\u3002`,doubts:{contact:"\u30EA\u30EC\u30FC\u304C\u9023\u7D61\u5148\u3068\u3057\u3066\u516C\u958B\u3057\u3066\u3044\u308B\u30A2\u30AB\u30A6\u30F3\u30C8\u3067\u3059\u3002\u904B\u55B6\u8005\u306E\u53D7\u53D6\u53E3\u3068\u306F\u9650\u3089\u306A\u3044\u306E\u3067\u3001\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002",otherAdmin:"\u3053\u306EZap\u306F\u3001\u30EA\u30EC\u30FC\u304C\u516C\u958B\u3057\u3066\u3044\u308B\u7BA1\u7406\u8005\u3068\u306F\u5225\u306E\u4EBA\u306B\u5C4A\u304D\u307E\u3059\u3002\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002",unknownAdmin:"\u3053\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304C\u30EA\u30EC\u30FC\u306E\u7BA1\u7406\u8005\u304B\u3069\u3046\u304B\u3092\u78BA\u304B\u3081\u3089\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u5148\u306B\u8AB0\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3092\u78BA\u304B\u3081\u3066\u304F\u3060\u3055\u3044\u3002"},checkingRecipient:"\u53D7\u53D6\u4EBA\u3092\u78BA\u8A8D\u4E2D...",confirmContact:"\u3053\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u306B\u9001\u308B",gettingInvoice:"\u30A4\u30F3\u30DC\u30A4\u30B9\u3092\u53D6\u5F97\u4E2D...",wholeSats:"sats\u3092\u6574\u6570\u3067\u5165\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",range:(t,e)=>`\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304C\u53D7\u3051\u53D6\u308C\u308B\u306E\u306F${t}\u301C${e} sats\u3067\u3059\u3002`,payment:"\u652F\u6255\u3044",payTo:t=>`\u5B9B\u5148: ${t}`,waiting:"\u652F\u6255\u3044\u3092\u5F85\u3063\u3066\u3044\u307E\u3059... \u652F\u6255\u3044\u6E08\u307F\u306A\u3089\u9589\u3058\u3066\u304B\u307E\u3044\u307E\u305B\u3093\u3002\u3082\u3046\u4E00\u5EA6\u6255\u3046\u5FC5\u8981\u306F\u3042\u308A\u307E\u305B\u3093\u3002",copy:"\u30A4\u30F3\u30DC\u30A4\u30B9\u3092\u30B3\u30D4\u30FC",copied:"\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F",copyFailed:"\u30B3\u30D4\u30FC\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F",browserWallet:"\u30D6\u30E9\u30A6\u30B6\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3067\u6255\u3046",browserWalletFailed:"\u30D6\u30E9\u30A6\u30B6\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3067\u306F\u652F\u6255\u308F\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002QR\u30B3\u30FC\u30C9\u3067\u3082\u652F\u6255\u3048\u307E\u3059\u3002",wallet:"\u30E9\u30A4\u30C8\u30CB\u30F3\u30B0\u30A6\u30A9\u30EC\u30C3\u30C8",defaultWallet:"\u6A19\u6E96\u306E\u30A6\u30A9\u30EC\u30C3\u30C8",otherWallet:"\u307B\u304B\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u3092\u9078\u3076",openWallet:"\u30A6\u30A9\u30EC\u30C3\u30C8\u3092\u958B\u304F",sent:"\u652F\u6255\u3044\u307E\u3057\u305F\u3002Zap\u304C\u5C4A\u304F\u306E\u3092\u5F85\u3063\u3066\u3044\u307E\u3059...",arrived:"Zap\u304C\u5C4A\u304D\u307E\u3057\u305F",errors:{noPost:"Zap\u3059\u308B\u6295\u7A3F\u304C\u30EA\u30EC\u30FC\u306B\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",noRecipient:"\u3053\u306E\u30DA\u30FC\u30B8\u306B\u306FZap\u306E\u53D7\u53D6\u4EBA\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u306A\u3044\u305F\u3081\u3001\u9001\u308A\u5148\u304C\u3042\u308A\u307E\u305B\u3093\u3002",relayUnreachable:"\u30EA\u30EC\u30FC\u306E\u60C5\u5831\u3092\u8AAD\u3081\u306A\u3044\u305F\u3081\u3001Zap\u306E\u9001\u308A\u5148\u304C\u5206\u304B\u308A\u307E\u305B\u3093\u3002",noRelayContact:"\u30EA\u30EC\u30FC\u304C\u7BA1\u7406\u8005\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u3092\u516C\u958B\u3057\u3066\u3044\u306A\u3044\u305F\u3081\u3001Zap\u306E\u9001\u308A\u5148\u304C\u3042\u308A\u307E\u305B\u3093\u3002",noProfile:"\u53D7\u53D6\u4EBA\u306E\u30D7\u30ED\u30D5\u30A3\u30FC\u30EB\u304C\u30EA\u30EC\u30FC\u306B\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",noAddress:"\u53D7\u53D6\u4EBA\u304C\u30E9\u30A4\u30C8\u30CB\u30F3\u30B0\u30A2\u30C9\u30EC\u30B9\u3092\u8A2D\u5B9A\u3057\u3066\u3044\u306A\u3044\u305F\u3081\u3001Zap\u3092\u9001\u308C\u307E\u305B\u3093\u3002",walletUnreachable:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306B\u3064\u306A\u304C\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",zapsUnsupported:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306FZap\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u305B\u3093\u3002",walletInvalid:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304B\u3089\u6B63\u3057\u3044\u5FDC\u7B54\u304C\u3042\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002",walletRefused:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u306B\u65AD\u3089\u308C\u307E\u3057\u305F\u3002",wrongAmount:"\u53D7\u53D6\u4EBA\u306E\u30A6\u30A9\u30EC\u30C3\u30C8\u304B\u3089\u9055\u3046\u91D1\u984D\u306E\u30A4\u30F3\u30DC\u30A4\u30B9\u304C\u5C4A\u3044\u305F\u305F\u3081\u3001\u8868\u793A\u3057\u307E\u305B\u3093\u3002",notSigned:"\u7F72\u540D\u3055\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u8A66\u3059\u304B\u3001\u533F\u540D\u3067\u9001\u3063\u3066\u304F\u3060\u3055\u3044\u3002",badSignature:"\u6B63\u3057\u3044\u7F72\u540D\u304C\u8FD4\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002"},unknownError:"\u3046\u307E\u304F\u3044\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u8A66\u3057\u3066\u304F\u3060\u3055\u3044\u3002"},os={en:ns,ja:rs};function Tt(t){let e=t?[t]:navigator.languages;for(let n of e){let r=n.toLowerCase().split("-")[0];if(r==="ja"||r==="en")return r}return"en"}var Me=t=>os[t];function Qe(t,e){if(t.length<=e)return t;let n=[...t];return n.length>e?`${n.slice(0,e-1).join("")}\u2026`:t}var Rt=(t,e,n)=>t.length>e?`${t.slice(0,e-n-1)}\u2026${t.slice(-n)}`:t;function be(t,e){if(!(t instanceof N))return e.unknownError;let n=e.errors[t.code];return t.detail?`${n} (${t.detail})`:n}var N=class extends Error{code;detail;constructor(e,n){super(n?`${e}: ${n}`:e),this.code=e,this.detail=n}},is=/^[0-9a-f]{64}$/i,ss=/^([a-z0-9._+-]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?)$/i,as=90,cs=50,lo=t=>Rt(t,as,cs);function Dn(t){let e=t.lud16?.match(ss);if(e){let[n,r,o]=e;return{url:`https://${o}/.well-known/lnurlp/${encodeURIComponent(r.toLowerCase())}`,label:lo(n)}}if(t.lud06)try{let{prefix:n,words:r}=ne.decode(t.lud06.toLowerCase(),2e3),o=new URL(new TextDecoder().decode(ne.fromWords(r)));if(n==="lnurl"&&o.protocol==="https:")return{url:o.href,label:lo(o.host)}}catch{}}var ls=t=>ne.encode("lnurl",ne.toWords(new TextEncoder().encode(t)),2e3),ds=300*1e3,zn=new Map;function uo(t){let e=zn.get(t.url);if(e&&e.expiresAt>Date.now())return e.provider;let n=us(t);return zn.set(t.url,{provider:n,expiresAt:Date.now()+ds}),n.catch(()=>zn.delete(t.url)),n}async function us(t){let e=await fo(t.url),{callback:n,allowsNostr:r,nostrPubkey:o,minSendable:i,maxSendable:s,commentAllowed:a}=e;if(r!==!0||typeof o!="string"||!is.test(o))throw new N("zapsUnsupported");if(typeof n!="string"||!ps(n))throw new N("walletInvalid");return{label:t.label,lnurl:ls(t.url),callback:n,nostrPubkey:o.toLowerCase(),minMsats:Number(i)||1e3,maxMsats:Number(s)||1/0,commentAllowed:Number(a)||0}}async function ho(t,e,n){let r=new URL(t.callback);r.searchParams.set("amount",String(n)),r.searchParams.set("nostr",JSON.stringify(e)),r.searchParams.set("lnurl",t.lnurl);let o=e.content;o&&o.length<=t.commentAllowed&&r.searchParams.set("comment",o);let{pr:i}=await fo(r.href);if(typeof i!="string")throw new N("walletInvalid");if($n(i)!==n)throw new N("wrongAmount");return i}var hs=21e6*1e8*1e3;function $n(t){let e=fs(t);return e!==void 0&&e<=hs?e:void 0}function fs(t){let e=t.match(/^lnbc(\d+)([munp]?)1[02-9ac-hj-np-z]+$/i);if(!e)return;let n=BigInt(e[1]);switch(e[2].toLowerCase()){case"m":return Number(n*100000000n);case"u":return Number(n*100000n);case"n":return Number(n*100n);case"p":return n%10n===0n?Number(n/10n):void 0;default:return Number(n*100000000000n)}}function ps(t){try{return new URL(t).protocol==="https:"}catch{return!1}}async function fo(t){let e;try{e=await(await fetch(t,{signal:AbortSignal.timeout(15e3),credentials:"omit"})).json()}catch{throw new N("walletUnreachable")}if(!e||typeof e!="object")throw new N("walletInvalid");let n=e;if(n.status==="ERROR")throw new N("walletRefused",typeof n.reason=="string"?n.reason.slice(0,200):void 0);return n}var V=(t,e)=>t.tags.find(n=>n[0]===e)?.[1];var ms=1440*60,Lt=({signer:t,recipient:e},n)=>t===n.signer&&e===n.pubkey;function po(t){let{target:e,recipient:n,kind:r,msats:o,comment:i,relays:s,lnurl:a}=t,c=[["relays",...s],["amount",String(o)],["lnurl",a],["p",n]];return e.eventId&&c.push(["e",e.eventId]),e.address&&c.push(["a",e.address]),r!==void 0&&c.push(["k",String(r)]),{kind:9734,created_at:Math.floor(Date.now()/1e3),content:i,tags:c}}function mo(t){return co({...t,tags:[...t.tags,["anon"]]},ao())}async function go(t,e,n){let r;try{r=await(e?e.signEvent(t,n):window.nostr?.signEvent(t))}catch{}if(!r)throw new N("notSigned");let{id:o,pubkey:i,created_at:s,kind:a,tags:c,content:l,sig:d}=r,u={id:o,pubkey:i,created_at:s,kind:a,tags:c,content:l,sig:d};if(!(a===t.kind&&l===t.content&&JSON.stringify(c)===JSON.stringify(t.tags))||!Hn(u))throw new N("badSignature");if(e&&i!==e.pubkey)throw new N("notSigned");return u}function bo(t,e){if(t.kind!==9735||t.created_at>Date.now()/1e3+ms)return;let n=V(t,"bolt11"),r=V(t,"description");if(!n||!r)return;let o=gs(r);if(!o)return;let i=$n(n),s=V(o,"amount");if(!i||s!==void 0&&Number(s)!==i)return;let a=V(o,"e"),c=V(o,"a");if(e.type==="profile"&&V(o,"p")===e.pubkey||e.type==="event"&&a===e.eventId||e.address!==void 0&&c===e.address)return{id:t.id,createdAt:t.created_at,signer:t.pubkey,recipient:V(o,"p"),sender:o.tags.some(d=>d[0]==="anon")?void 0:o.pubkey,comment:o.content.trim(),msats:i,invoice:n.toLowerCase(),zappedEventId:a,zappedAddress:c}}function gs(t){let e=t.replace(/[\u0000-\u001f]/g,n=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`);for(let n of new Set([t,e]))try{let r=JSON.parse(n),o=typeof r=="string"?JSON.parse(r):r;if(o.kind===9734&&Hn(o))return o}catch{}}function yo(t){let e=t.tags.filter(r=>r[0]==="zap"&&/^[0-9a-f]{64}$/.test(r[1]??"")),n=e.some(r=>r[3]);return e.filter(r=>!n||Number(r[3])>0).map(r=>({pubkey:r[1],relay:r[2]||void 0}))}var bs=600,_e=class{#t;#r;#e;#n;#s;#i=new Set;#l=new AbortController;#o=Math.floor(Date.now()/1e3);#c=1/0;#d=!1;#a;#p;constructor(e,n,r,o){this.#t=e,this.#r=n.then(i=>this.#e=i),this.#r.catch(()=>{}),this.#n=[{relays:r,hasAnswered:!1,isDone:!1}],this.#s=o}get#h(){return this.#n.flatMap(({relays:e})=>e)}addRelays(e){let n=this.#h,r=e.filter(i=>!n.includes(i));if(r.length===0||this.#l.signal.aborted)return!1;let o={relays:r,hasAnswered:!1,isDone:!1};return this.#n.push(o),this.#d&&this.#e&&this.#m(o,this.#e),this.#a&&this.listen(),!0}async loadMore(){this.#d=!0;let e=await this.#r,n=({until:r=1/0})=>r;for(;;){let r=this.#n.filter(({isDone:l})=>!l);if(r.length===0)return"end";let o=Math.max(...r.map(n));if(o<this.#c)return this.#c=o,"more";let i=r.filter(l=>n(l)===o),s=l=>Promise.all(l.map(d=>d.loading??this.#m(d,e))),a=await s(i),c=i.filter((l,d)=>!a[d]);if(c.length>0&&c.length===i.length){let l=await s(r.filter(f=>!i.includes(f))),d=c.some(({hasAnswered:f})=>f),u=this.#n.some(({hasAnswered:f})=>f);if(!l.some(Boolean)&&(d||!u))return"unreachable"}if(this.#l.signal.aborted)return"end";for(let l of c)l.isDone=!0}}#m(e,n){return e.loading=this.#f(e,n).finally(()=>e.loading=void 0),e.loading}async#f(e,{receiptFilter:n}){let{relays:r,until:o}=e,i=new Map,s=!1;if(!await this.#t.collect(r,{...n,limit:20,until:o},l=>{i.set(l.id,l.created_at),s=this.#u(l)||s},{timeoutMs:8e3,signal:this.#l.signal}))return!1;if(e.hasAnswered=!0,i.size<20)return e.isDone=!0,!0;let c=[...i.values()].sort((l,d)=>d-l)[19];return e.until=s||c!==o?c:c-1,!0}listen({reconnect:e=!1}={}){if(this.#l.signal.aborted)return;if(!this.#e){this.#r.then(()=>this.listen()).catch(()=>{});return}this.#a?.(),e&&!this.#n.some(({loading:r})=>r)&&this.#t.disconnect(this.#h);let n=this.#p?{kinds:[9735],"#p":[this.#p]}:this.#e.receiptFilter;this.#a=this.#t.subscribe(this.#h,{...n,since:this.#o-bs},r=>this.#u(r))}expectFrom(e){e!==this.#p&&(this.#p=e,this.listen())}close(){this.#l.abort(),this.#a?.()}#u(e){if(!this.#e||this.#l.signal.aborted||this.#i.has(e.id))return!1;this.#i.add(e.id);let n=bo(e,this.#e);if(!n)return!0;let r=`${n.signer} ${n.invoice}`;return this.#i.has(r)||this.#s(n),this.#i.add(r),!0}};async function wo(t,e,n,r){return n.length===0||!await ws(t,e,n,r)?re:n.some(o=>re.includes(o))?n:[...n,re[0]]}function ws(t,e,n,r){let o={kinds:[9735],"#p":[e],limit:1};return new Promise(i=>{let s=n.map(async a=>{await t.collect([a],o,()=>{},{timeoutMs:3e3,signal:r})&&i(!0)});Promise.all(s).then(()=>i(!1))})}var hl=typeof document>"u"?void 0:document.currentScript?.src,xs=0;async function xo(){try{return await import("./login.js")}catch(t){throw xs++,t}}var gl=new TextDecoder("utf-8"),vs=new TextEncoder;function He(t){try{t.indexOf("://")===-1&&(t="wss://"+t);let e=new URL(t);return e.protocol==="http:"?e.protocol="ws:":e.protocol==="https:"&&(e.protocol="wss:"),e.pathname=e.pathname.replace(/\/+/g,"/"),e.pathname.endsWith("/")&&(e.pathname=e.pathname.slice(0,-1)),(e.port==="80"&&e.protocol==="ws:"||e.port==="443"&&e.protocol==="wss:")&&(e.port=""),e.searchParams.sort(),e.hash="",e.toString()}catch{throw new Error(`Invalid URL: ${t}`)}}function Es(t){if(t.length!==64)return!1;for(let e=0;e<64;e++){let n=t.charCodeAt(e);if(isNaN(n)||n<48||n>102||n>57&&n<97)return!1}return!0}var Oe=Symbol("verified"),ks=t=>t instanceof Object;function As(t){if(!ks(t)||typeof t.kind!="number"||typeof t.content!="string"||typeof t.created_at!="number"||typeof t.pubkey!="string"||!Es(t.pubkey)||!Array.isArray(t.tags))return!1;for(let e=0;e<t.tags.length;e++){let n=t.tags[e];if(!Array.isArray(n))return!1;for(let r=0;r<n.length;r++)if(typeof n[r]!="string")return!1}return!0}var Ss=class{generateSecretKey(){return G.utils.randomSecretKey()}getPublicKey(t){return I(G.getPublicKey(t))}finalizeEvent(t,e){let n=t;return n.pubkey=I(G.getPublicKey(e)),n.id=qn(n),n.sig=I(G.sign(M(qn(n)),e)),n[Oe]=!0,n}verifyEvent(t){if(typeof t[Oe]=="boolean")return t[Oe];try{let e=qn(t);if(e!==t.id)return t[Oe]=!1,!1;let n=G.verify(M(t.sig),M(e),M(t.pubkey));return t[Oe]=n,n}catch{return t[Oe]=!1,!1}}};function Ts(t){if(!As(t))throw new Error("can't serialize event with wrong or missing properties");return JSON.stringify([0,t.pubkey,t.created_at,t.kind,t.tags,t.content])}function qn(t){let e=pe(vs.encode(Ts(t)));return I(e)}var Ct=new Ss,yl=Ct.generateSecretKey,wl=Ct.getPublicKey,xl=Ct.finalizeEvent,Rs=Ct.verifyEvent,Ls=22242;function Cs(t,e){if(t.ids&&t.ids.indexOf(e.id)===-1||t.kinds&&t.kinds.indexOf(e.kind)===-1||t.authors&&t.authors.indexOf(e.pubkey)===-1)return!1;for(let n in t)if(n[0]==="#"){let r=n.slice(1),o=t[`#${r}`];if(o&&!e.tags.find(([i,s])=>i===n.slice(1)&&o.indexOf(s)!==-1))return!1}return!(t.since&&e.created_at<t.since||t.until&&e.created_at>t.until)}function Bs(t,e){for(let n=0;n<t.length;n++)if(Cs(t[n],e))return!0;return!1}function Ns(t,e){let n=e.length+3,r=t.indexOf(`"${e}":`)+n,o=t.slice(r).indexOf('"')+r+1;return t.slice(o,o+64)}function Ps(t){let e=t.slice(0,22).indexOf('"EVENT"');if(e===-1)return null;let n=t.slice(e+7+1).indexOf('"');if(n===-1)return null;let r=e+7+1+n,o=t.slice(r+1,80).indexOf('"');if(o===-1)return null;let i=r+1+o;return t.slice(r+1,i)}function Is(t,e){return{kind:Ls,created_at:Math.floor(Date.now()/1e3),tags:[["relay",t],["challenge",e]],content:""}}var Vn=class extends Error{constructor(t,e){super(`Tried to send message '${t} on a closed connection to ${e}.`),this.name="SendingOnClosedConnection"}},vo=class{url;_connected=!1;onclose=null;onnotice=t=>console.debug(`NOTICE from ${this.url}: ${t}`);onauth;baseEoseTimeout=4400;publishTimeout=4400;pingFrequency=29e3;pingTimeout=2e4;resubscribeBackoff=[1e4,1e4,1e4,2e4,2e4,3e4,6e4];openSubs=new Map;enablePing;enableReconnect;idleTimeout=0;idleSince=Date.now();ongoingOperations=0;reconnectTimeoutHandle;pingIntervalHandle;reconnectAttempts=0;skipReconnection=!1;idleTimeoutHandle;connectionPromise;openCountRequests=new Map;openEventPublishes=new Map;ws;challenge;authPromise;serial=0;verifyEvent;_WebSocket;constructor(t,e){this.url=He(t),this.verifyEvent=e.verifyEvent,this._WebSocket=e.websocketImplementation||WebSocket,this.enablePing=e.enablePing,this.enableReconnect=e.enableReconnect||!1,e.idleTimeout&&(this.idleTimeout=e.idleTimeout)}static async connect(t,e){let n=new vo(t,e);return await n.connect(e),n}closeAllSubscriptions(t){for(let[e,n]of this.openSubs)n.close(t);this.openSubs.clear();for(let[e,n]of this.openEventPublishes)n.reject(new Error(t));this.openEventPublishes.clear();for(let[e,n]of this.openCountRequests)n.reject(new Error(t));this.openCountRequests.clear()}get connected(){return this._connected}clearIdleTimeout(){this.idleTimeoutHandle&&(clearTimeout(this.idleTimeoutHandle),this.idleTimeoutHandle=void 0)}scheduleIdleClose(){this.clearIdleTimeout(),this.idleTimeout>0&&(this.idleTimeoutHandle=setTimeout(()=>{this.ongoingOperations===0&&this.idleSince&&this.close()},this.idleTimeout))}async reconnect(){let t=this.resubscribeBackoff[Math.min(this.reconnectAttempts,this.resubscribeBackoff.length-1)];this.reconnectAttempts++,this.reconnectTimeoutHandle=setTimeout(async()=>{try{await this.connect()}catch{}},t)}handleHardClose(t){this.ws&&(this.ws.onopen=null,this.ws.onerror=null,this.ws.onclose=null),this.pingIntervalHandle&&(clearInterval(this.pingIntervalHandle),this.pingIntervalHandle=void 0),this._connected=!1,this.connectionPromise=void 0,this.idleSince=void 0,this.clearIdleTimeout(),this.enableReconnect&&!this.skipReconnection?this.reconnect():(this.onclose?.(),this.closeAllSubscriptions(t))}async connect(t){let e;return this.connectionPromise?this.connectionPromise:(this.challenge=void 0,this.authPromise=void 0,this.skipReconnection=!1,this.connectionPromise=new Promise((n,r)=>{t?.timeout&&(e=setTimeout(()=>{r("connection timed out"),this.connectionPromise=void 0,this.reconnectAttempts===0&&(this.skipReconnection=!0),this.ws?.close?.(),this.handleHardClose("relay connection timed out")},t.timeout)),t?.abort&&(t.abort.onabort=r);try{this.ws=new this._WebSocket(this.url)}catch(o){clearTimeout(e),r(o);return}this.ws.onopen=()=>{this.reconnectTimeoutHandle&&(clearTimeout(this.reconnectTimeoutHandle),this.reconnectTimeoutHandle=void 0),clearTimeout(e),this._connected=!0;let o=this.reconnectAttempts>0;this.reconnectAttempts=0;for(let i of this.openSubs.values()){i.eosed=!1;let s=o?i.lastEmitted:void 0,a;if(s!==void 0){a=i.filters.map(l=>l.since),i.filters=i.filters.map(l=>({...l}));let c=Math.min(Math.floor(Date.now()/1e3),s);for(let l of i.filters)l.since=c}if(i.fire(),a)for(let c=0;c<i.filters.length;c++){let l=a[c];l===void 0?delete i.filters[c].since:i.filters[c].since=l}}this.enablePing&&(this.pingIntervalHandle=setInterval(()=>this.pingpong(),this.pingFrequency)),n()},this.ws.onerror=()=>{clearTimeout(e),r("connection failed"),this.connectionPromise=void 0,this.reconnectAttempts===0&&(this.skipReconnection=!0),this.ws?.close?.(),this.handleHardClose("relay connection failed")},this.ws.onclose=o=>{clearTimeout(e),r(o.message||"websocket closed"),this.handleHardClose("relay connection closed")},this.ws.onmessage=this._onmessage.bind(this)}),this.connectionPromise)}waitForPingPong(){return new Promise(t=>{this.ws.once("pong",()=>t(!0)),this.ws.ping()})}waitForDummyReq(){return new Promise((t,e)=>{if(!this.connectionPromise)return e(new Error(`no connection to ${this.url}, can't ping`));try{let n=this.subscribe([{ids:["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],limit:1}],{label:"<forced-ping>",oneose:()=>{t(!0),n.close()},onclose(){t(!0)},eoseTimeout:this.pingTimeout+1e3})}catch(n){e(n)}})}async pingpong(){this.ws?.readyState===1&&(await Promise.any([this.ws&&this.ws.ping&&this.ws.once?this.waitForPingPong():this.waitForDummyReq(),new Promise(e=>setTimeout(()=>e(!1),this.pingTimeout))])||this.ws?.readyState===this._WebSocket.OPEN&&this.ws?.close())}async send(t){if(!this.connectionPromise)throw new Vn(t,this.url);this.connectionPromise.then(()=>{this.ws?.send(t)})}async auth(t){let e=this.challenge;if(!e)throw new Error("can't perform auth, no challenge was received");if(this.authPromise)return this.authPromise;let n=new Promise(async(r,o)=>{try{let i=await t(Is(this.url,e)),s=setTimeout(()=>{let a=this.openEventPublishes.get(i.id);a&&(a.reject(new Error("auth timed out")),this.openEventPublishes.delete(i.id))},this.publishTimeout);this.openEventPublishes.set(i.id,{resolve:r,reject:o,timeout:s});try{await this.send('["AUTH",'+JSON.stringify(i)+"]")}catch(a){throw clearTimeout(s),this.openEventPublishes.delete(i.id),a}}catch(i){o(i)}});return n.catch(()=>{this.authPromise===n&&(this.authPromise=void 0)}),this.authPromise=n,n}async publish(t){this.idleSince=void 0,this.clearIdleTimeout(),this.ongoingOperations++;let e=new Promise((n,r)=>{let o=setTimeout(()=>{let i=this.openEventPublishes.get(t.id);i&&(i.reject(new Error("publish timed out")),this.openEventPublishes.delete(t.id))},this.publishTimeout);this.openEventPublishes.set(t.id,{resolve:n,reject:r,timeout:o})});try{await this.send('["EVENT",'+JSON.stringify(t)+"]")}catch(n){let r=this.openEventPublishes.get(t.id);r&&(r.reject(n),this.openEventPublishes.delete(t.id))}return this.ongoingOperations--,this.ongoingOperations===0&&(this.idleSince=Date.now(),this.scheduleIdleClose()),e}async count(t,e){return(await this.countWithHLL(t,e)).count}async countWithHLL(t,e){this.serial++;let n=e?.id||"count:"+this.serial,r=new Promise((o,i)=>{this.openCountRequests.set(n,{resolve:o,reject:i})});try{await this.send('["COUNT","'+n+'",'+JSON.stringify(t).substring(1))}catch(o){let i=this.openCountRequests.get(n);i&&(i.reject(o),this.openCountRequests.delete(n))}return r}subscribe(t,e){e.label!=="<forced-ping>"&&(this.idleSince=void 0,this.clearIdleTimeout(),this.ongoingOperations++);let n=this.prepareSubscription(t,e);return n.fire(),e.abort&&(e.abort.onabort=()=>n.close(String(e.abort.reason||"<aborted>"))),n}prepareSubscription(t,e){this.serial++;let n=e.id||(e.label?e.label+":":"sub:")+this.serial,r=new Ms(this,n,t,e);return this.openSubs.set(n,r),r}close(){this.skipReconnection=!0,this.reconnectTimeoutHandle&&(clearTimeout(this.reconnectTimeoutHandle),this.reconnectTimeoutHandle=void 0),this.pingIntervalHandle&&(clearInterval(this.pingIntervalHandle),this.pingIntervalHandle=void 0),this.closeAllSubscriptions("relay connection closed by us"),this._connected=!1,this.connectionPromise=void 0,this.idleSince=void 0,this.clearIdleTimeout(),this.onclose?.(),this.ws&&(this.ws.onopen=null,this.ws.onerror=null,this.ws.onclose=null,this.ws.readyState!==this._WebSocket.CLOSING&&this.ws.readyState!==this._WebSocket.CLOSED&&this.ws.close())}_onmessage(t){let e=t.data;if(!e)return;let n=Ps(e);if(n){let r=this.openSubs.get(n);if(!r)return;let o=Ns(e,"id"),i=r.alreadyHaveEvent?.(o);if(r.receivedEvent?.(this,o),i)return}try{let r=JSON.parse(e);switch(r[0]){case"EVENT":{let o=this.openSubs.get(r[1]),i=r[2];Bs(o.filters,i)&&this.verifyEvent(i,this.url)?((!o.lastEmitted||o.lastEmitted<i.created_at)&&(o.lastEmitted=i.created_at),o.onevent(i)):o.oninvalidevent?.(i);return}case"COUNT":{let o=r[1],i=r[2],s=this.openCountRequests.get(o);s&&(s.resolve(i),this.openCountRequests.delete(o));return}case"EOSE":{let o=this.openSubs.get(r[1]);if(!o)return;o.receivedEose();return}case"OK":{let o=r[1],i=r[2],s=r[3],a=this.openEventPublishes.get(o);a&&(clearTimeout(a.timeout),i?a.resolve(s):a.reject(new Error(s)),this.openEventPublishes.delete(o));return}case"CLOSED":{let o=r[1],i=this.openSubs.get(o);if(!i){let s=this.openCountRequests.get(o);s&&(s.reject(new Error(r[2])),this.openCountRequests.delete(o));return}i.closed=!0,i.close(r[2]);return}case"NOTICE":{this.onnotice(r[1]);return}case"AUTH":{this.challenge=r[1],this.onauth&&this.auth(this.onauth).catch(o=>{o instanceof Vn||console.warn("automatic auth failed:",o)});return}default:{this.openSubs.get(r[1])?.oncustom?.(r);return}}}catch(r){try{let[o,i,s]=JSON.parse(e);console.warn(`[nostr] relay ${this.url} error processing message:`,r,s)}catch{console.warn(`[nostr] relay ${this.url} error processing message:`,r)}return}}},Ms=class{relay;id;lastEmitted;closed=!1;eosed=!1;filters;alreadyHaveEvent;receivedEvent;onevent;oninvalidevent;oneose;onclose;oncustom;eoseTimeout;eoseTimeoutHandle;constructor(t,e,n,r){if(n.length===0)throw new Error("subscription can't be created with zero filters");this.relay=t,this.filters=n,this.id=e,this.alreadyHaveEvent=r.alreadyHaveEvent,this.receivedEvent=r.receivedEvent,this.eoseTimeout=r.eoseTimeout||t.baseEoseTimeout,this.oneose=r.oneose,this.onclose=r.onclose,this.oninvalidevent=r.oninvalidevent,this.onevent=r.onevent||(o=>{console.warn(`onevent() callback not defined for subscription '${this.id}' in relay ${this.relay.url}. event received:`,o)})}fire(){this.relay.send('["REQ","'+this.id+'",'+JSON.stringify(this.filters).substring(1)).catch(()=>{clearTimeout(this.eoseTimeoutHandle),this.close("relay connection closed")}),this.eoseTimeoutHandle=setTimeout(this.receivedEose.bind(this),this.eoseTimeout)}receivedEose(){this.eosed||(clearTimeout(this.eoseTimeoutHandle),this.eosed=!0,this.oneose?.())}close(t="closed by caller"){!this.closed&&this.relay.connected&&(this.relay.send('["CLOSE",'+JSON.stringify(this.id)+"]").catch(e=>{e instanceof Vn||console.warn("sending CLOSE failed:",e)}),this.closed=!0),this.relay.openSubs.delete(this.id),this.id.startsWith("<forced-ping>")||(this.relay.ongoingOperations--,this.relay.ongoingOperations===0&&(this.relay.idleSince=Date.now(),this.relay.scheduleIdleClose())),this.onclose?.(t)}},se=256,_s=se*2,vl=new TextEncoder;function Os(t,e){switch(e){case"reactions":return{"#e":[t],kinds:[7]};case"reposts":return{"#e":[t],kinds:[6]};case"quotes":return{"#q":[t],kinds:[1,1111]};case"replies":return{"#e":[t],kinds:[1]};case"comments":return{"#E":[t],kinds:[1111]};case"followers":return{"#p":[t],kinds:[3]}}}function Hs(){return new Uint8Array(se)}function zs(t){if(t.length!==_s||!/^[0-9a-f]+$/.test(t))return;let e=new Uint8Array(se);for(let n=0;n<se;n++)e[n]=parseInt(t.slice(n*2,n*2+2),16);return e}function Us(t){if(t.length!==se)throw new Error(`invalid number of registers ${t.length}`);let e="";for(let n=0;n<se;n++)e+=t[n].toString(16).padStart(2,"0");return e}function Ds(t,e){if(t.length===0&&(t=Hs()),t.length!==se)throw new Error(`invalid number of registers ${t.length}`);if(e.length!==se)throw new Error(`invalid number of registers ${e.length}`);for(let n=0;n<se;n++)e[n]>t[n]&&(t[n]=e[n]);return t}var $s=class{relays=new Map;seenOn=new Map;trackRelays=!1;verifyEvent;enablePing;enableReconnect;idleTimeout=2e4;automaticallyAuth;onRelayConnectionFailure;onRelayConnectionSuccess;allowConnectingToRelay;maxWaitForConnection;_WebSocket;constructor(t){this.verifyEvent=t.verifyEvent,this._WebSocket=t.websocketImplementation,this.enablePing=t.enablePing,this.enableReconnect=t.enableReconnect||!1,t.idleTimeout&&(this.idleTimeout=t.idleTimeout),this.automaticallyAuth=t.automaticallyAuth,this.onRelayConnectionFailure=t.onRelayConnectionFailure,this.onRelayConnectionSuccess=t.onRelayConnectionSuccess,this.allowConnectingToRelay=t.allowConnectingToRelay,this.maxWaitForConnection=t.maxWaitForConnection||3e3}async ensureRelay(t,e){t=He(t);let n=this.relays.get(t);if(n||(n=new vo(t,{verifyEvent:this.verifyEvent,websocketImplementation:this._WebSocket,enablePing:this.enablePing,enableReconnect:this.enableReconnect,idleTimeout:this.idleTimeout}),n.onclose=()=>{this.relays.delete(t)},this.relays.set(t,n)),this.automaticallyAuth){let r=this.automaticallyAuth(t);r&&(n.onauth=r)}try{await n.connect({timeout:e?.connectionTimeout,abort:e?.abort})}catch(r){throw this.relays.delete(t),r}return n}close(t){t.map(He).forEach(e=>{this.relays.get(e)?.close(),this.relays.delete(e)})}subscribe(t,e,n){let r=[],o=[];for(let i=0;i<t.length;i++){let s=He(t[i]);r.find(a=>a.url===s)||o.indexOf(s)===-1&&(o.push(s),r.push({url:s,filter:e}))}return this.subscribeMap(r,n)}subscribeMany(t,e,n){return this.subscribe(t,e,n)}subscribeMap(t,e){let n=new Map;for(let p of t){let{url:m,filter:b}=p;n.has(m)||n.set(m,[]),n.get(m).push(b)}let r=Array.from(n.entries()).map(([p,m])=>({url:p,filters:m}));this.trackRelays&&(e.receivedEvent=(p,m)=>{let b=this.seenOn.get(m);b||(b=new Set,this.seenOn.set(m,b)),b.add(p)});let o=new Set,i=[],s=[],a=p=>{s[p]||(s[p]=!0,s.filter(m=>m).length===r.length&&(e.oneose?.(),a=()=>{}))},c=[],l=(p,m,b)=>{c[p]||(a(p),c[p]={url:m,reason:b},c.filter(E=>E).length===r.length&&(e.onclose?.(c),l=()=>{}))},d=p=>e.alreadyHaveEvent?.(p)?!0:o.has(p),u=function(p){o.add(p.id),e.onevent?.call(this,p)},f=Promise.all(r.map(async({url:p,filters:m},b)=>{if(this.allowConnectingToRelay?.(p,["read",m])===!1){l(b,p,"connection skipped by allowConnectingToRelay");return}let E;try{E=await this.ensureRelay(p,{connectionTimeout:this.maxWaitForConnection<(e.maxWait||0)?Math.max(e.maxWait*.8,e.maxWait-1e3):this.maxWaitForConnection,abort:e.abort})}catch(x){this.onRelayConnectionFailure?.(p),l(b,p,x?.message||String(x));return}this.onRelayConnectionSuccess?.(p);let O=E.subscribe(m,{...e,oneose:()=>a(b),onclose:x=>{x.startsWith("auth-required: ")&&e.onauth?E.auth(e.onauth).then(()=>{E.subscribe(m,{...e,oneose:()=>a(b),onclose:z=>{l(b,p,z)},onevent:e.onevent&&u,alreadyHaveEvent:d,eoseTimeout:e.maxWait,abort:e.abort})}).catch(z=>{l(b,p,`auth was required and attempted, but failed with: ${z}`)}):l(b,p,x)},onevent:e.onevent&&u,alreadyHaveEvent:d,eoseTimeout:e.maxWait,abort:e.abort});i.push(O)}));return{async close(p){await f,i.forEach(m=>{m.close(p)})}}}subscribeEose(t,e,n){let r;return r=this.subscribe(t,e,{...n,oneose(){let o="closed automatically on eose";r?r.close(o):n.onclose?.(t.map(i=>({url:i,reason:o})))}}),r}subscribeManyEose(t,e,n){return this.subscribeEose(t,e,n)}async querySync(t,e,n){return new Promise(async r=>{let o=[];this.subscribeEose(t,e,{...n,onevent(i){o.push(i)},onclose(i){r(o)}})})}async get(t,e,n){e.limit=1;let r=await this.querySync(t,e,n);return r.sort((o,i)=>i.created_at-o.created_at),r[0]||null}async countMany(t,e,n,r){let o=Os(e,n),i=[];for(let l=0;l<t.length;l++){let d=He(t[l]);i.indexOf(d)===-1&&i.push(d)}let s=await Promise.all(i.map(async l=>{if(this.allowConnectingToRelay?.(l,["read",[o]])===!1)return null;let d;try{d=await this.ensureRelay(l,{connectionTimeout:this.maxWaitForConnection<(r?.maxWait||0)?Math.max(r.maxWait*.8,r.maxWait-1e3):this.maxWaitForConnection,abort:r?.abort})}catch{return this.onRelayConnectionFailure?.(l),null}return this.onRelayConnectionSuccess?.(l),d.countWithHLL([o],{id:r?.id}).catch(()=>null)})),a=0,c;for(let l of s){if(!l||(l.count>a&&(a=l.count),!l.hll||l.hll.length!==512))continue;let d=zs(l.hll);d&&(c=Ds(c||new Uint8Array(0),d))}return c?{count:a,hll:Us(c)}:{count:a}}publish(t,e,n){return t.map(He).map(async(r,o,i)=>{if(i.indexOf(r)!==o)return Promise.reject("duplicate url");if(this.allowConnectingToRelay?.(r,["write",e])===!1)return Promise.reject("connection skipped by allowConnectingToRelay");let s;try{s=await this.ensureRelay(r,{connectionTimeout:this.maxWaitForConnection<(n?.maxWait||0)?Math.max(n.maxWait*.8,n.maxWait-1e3):this.maxWaitForConnection,abort:n?.abort})}catch(a){return this.onRelayConnectionFailure?.(r),Promise.reject("connection failure: "+String(a))}return s.publish(e).catch(async a=>{if(a instanceof Error&&a.message.startsWith("auth-required: ")&&n?.onauth)return await s.auth(n.onauth),s.publish(e);throw a}).then(a=>{if(this.trackRelays){let c=this.seenOn.get(e.id);c||(c=new Set,this.seenOn.set(e.id,c)),c.add(s)}return a})})}listConnectionStatus(){let t=new Map;return this.relays.forEach((e,n)=>t.set(n,e.connected)),t}destroy(){this.relays.forEach(t=>t.close()),this.relays=new Map}pruneIdleRelays(t=1e4){let e=[];for(let[n,r]of this.relays)r.idleSince&&Date.now()-r.idleSince>=t&&(this.relays.delete(n),e.push(n),r.close());return e}},Eo;try{Eo=WebSocket}catch{}var ko=class extends $s{constructor(t){super({verifyEvent:Rs,websocketImplementation:Eo,maxWaitForConnection:3e3,...t})}};function Ao(){let t=new ko;return{collect(e,n,r,{timeoutMs:o,signal:i}){return e.length===0||i?.aborted?Promise.resolve(!1):new Promise(s=>{let a=new Set,c=[],l=0,d=!1,u=!1,f=b=>{if(!u){u=!0,clearTimeout(m),i?.removeEventListener("abort",p);for(let E of c)E.close();s(b)}},p=()=>f(!0),m=setTimeout(()=>f(d),o);i?.addEventListener("abort",p);for(let b of e){let E=!1;l++;let O=t.subscribe([b],n,{maxWait:o,alreadyHaveEvent:x=>a.has(x),onevent:x=>{u||(a.add(x.id),d=!0,r(x))},oneose:()=>queueMicrotask(()=>{d||=!E,--l===0&&f(d)}),onclose:()=>E=!0});c.push(O)}})},subscribe(e,n,r){let o=!1,i=t.subscribe(e,n,{onevent:s=>{o||r(s)}});return()=>{o=!0,i.close()}},disconnect(e){t.close(e)}}}var Zs=/^(localhost|.*\.(local|localhost|onion)|127\..*|10\..*|192\.168\..*|169\.254\..*|172\.(1[6-9]|2\d|3[01])\..*|\[.*\])$/;function K(t,{publicOnly:e=!1}={}){let n=new Set;for(let r of t){let o;try{o=new URL(r.trim())}catch{continue}o.protocol!=="wss:"&&(e||o.protocol!=="ws:")||e&&Zs.test(o.hostname)||(o.hash="",n.add(o.pathname==="/"&&!o.search?o.origin:o.href))}return[...n]}var qs=50,Vs=200,Ws=300*1e3,js=200,Ks=5,Fs=12,Gs=4;function ye(t,e){return e?t.created_at!==e.created_at?t.created_at>e.created_at:t.id<e.id:!0}function Ys(t){let e={};try{let o=JSON.parse(t.content);o&&typeof o=="object"&&(e=o)}catch{}let n=o=>{let i=e[o];return typeof i=="string"&&i.trim()?i.trim():void 0},r=n("display_name")??n("name");return{name:r&&Qe(r.replace(/\s+/g," "),js),picture:n("picture"),nip05:n("nip05"),lud16:n("lud16"),lud06:n("lud06")}}var we=t=>So(t,"read").slice(0,Ks),Pt=t=>So(t,"write").slice(0,Gs),So=(t,e)=>K(t.tags.filter(([n,r,o])=>n==="r"&&r&&o!==e).map(([,n])=>n),{publicOnly:!0});async function To(t,e,n,r){let o;return await t.collect(K(n),{kinds:[10002],authors:[e]},i=>{ye(i,o)&&(o=i)},r),o}var Bt=class{#t=new Map;add(e,n){let r=this.#t.get(e)??new Set;return this.#t.set(e,r.add(n)),()=>{r.delete(n),r.size===0&&this.#t.get(e)===r&&this.#t.delete(e)}}call(e,n){for(let r of[...this.#t.get(e)??[]])r(n)}},Nt=class{#t;#r=new Map;#e=new Map;#n=new Bt;#s=new Bt;#i=new Map;#l=new Map;#o;constructor(e){this.#t=e}get(e){return this.#r.get(e)?.profile}watch(e,n){let r=this.#n.add(e,n),o=this.get(e);return o&&n(o),r}watchRelayList(e,n){let r=this.#s.add(e,n),o=this.#e.get(e);return o&&n(o),r}load(e,n=[],{force:r=!1}={}){let o=this.#i.get(e);if(o)return o;if(!r&&Date.now()-(this.#l.get(e)??-1/0)<Ws)return Promise.resolve();let i=this.#o??=this.#c();i.pubkeys.add(e);for(let a of n)i.relays.add(a);let s=i.settled.finally(()=>{this.#i.delete(e),this.#l.set(e,Date.now())});return this.#i.set(e,s),s}#c(){let e={pubkeys:new Set,relays:new Set,settled:Promise.resolve()};return e.settled=new Promise(n=>setTimeout(n,qs)).then(()=>(this.#o=void 0,this.#d([...e.pubkeys],K([...pt,...e.relays])))),e}async#d(e,n){let r=new Set,o=new Set,i=[],s,a=()=>{s=void 0;let c=new Map;for(let d of e){let u=this.#e.get(d);for(let f of u?we(u):[])n.includes(f)||r.has(`${f} ${d}`)||c.set(f,[...c.get(f)??[],d])}let l=[...c].sort((d,u)=>u[1].length-d[1].length);for(let[d,u]of l)if(!(!o.has(d)&&o.size>=Fs)){o.add(d);for(let f of u)r.add(`${d} ${f}`);i.push(this.#t.collect([d],{kinds:[0,10002],authors:u},f=>this.#a(f),{timeoutMs:8e3}))}};await this.#t.collect(n,{kinds:[0,10002],authors:e},c=>{this.#a(c),c.kind===10002&&(s??=setTimeout(a,Vs))},{timeoutMs:8e3}),clearTimeout(s),a(),await Promise.all(i)}#a(e){if(e.kind===10002){if(!ye(e,this.#e.get(e.pubkey)))return;this.#e.set(e.pubkey,e),this.#s.call(e.pubkey,e);return}if(e.kind!==0||!ye(e,this.#r.get(e.pubkey)?.event))return;let n=Ys(e);this.#r.set(e.pubkey,{event:e,profile:n}),this.#n.call(e.pubkey,n)}};var Wn;function xe(){if(!Wn){let t=Ao();Wn={client:t,profiles:new Nt(t)}}return Wn}var et="anyzap-login",Ro=["nip07","nosskey","nip46"],jn=class{look={language:"en",theme:"light"};#t;#r;#e=()=>{};constructor(){let e=Js();e&&un(this.#i(e.pubkey,e.method))}async open(e){let n=q()!==void 0,r=await this.#n();if(e?.aborted||!n&&q())return;let o=()=>r.close();e?.addEventListener("abort",o),await r.openAccount(),e?.removeEventListener("abort",o)}#n(){let{language:e,theme:n}=this.look;if(this.#t&&this.#r?.language===e&&this.#r.theme===n)return this.#t;let r=this.#s({language:e,theme:n},this.#t);return this.#r={language:e,theme:n},this.#t=r,r.catch(()=>{this.#t===r&&(this.#t=void 0)}),r}async#s({language:e,theme:n},r){let{createKeytten:o}=await xo(),i=await r?.catch(()=>{});this.#e(),i?.destroy();let s=o({appName:"anyzap",methods:Ro,permissions:["sign_event:9734"],storagePrefix:"anyzap:",locale:e,theme:n,colors:{background:"#fff",accent:"#0f0f0f",dark:{background:"#1a1b1e",accent:"#f1f1f2"}},getProfile:async l=>{let{profiles:d}=xe();await d.load(l);let{name:u,picture:f}=d.get(l)??{};return{name:u,picture:Se(f)}}}),{status:a}=await s.restore(),c=a==="failed";return this.#e=s.session.subscribe(({isAuthenticated:l,method:d,pubkey:u})=>{let f=q()!==void 0,p=l&&Co(d)?{pubkey:u,method:d}:void 0;un(p&&this.#i(p.pubkey,p.method)),(p||f)&&!c&&Qs(p),c=!1}),s}#i(e,n){return{pubkey:e,waiting:()=>{let{approveInApp:r,approveInNosskey:o}=Me(this.look.language);return n==="nip46"?r:n==="nosskey"?o:void 0},signEvent:async(r,o)=>{let i=await this.#n();if(i.session.value.pubkey!==e)throw new Error("no longer logged in");return(await i.core.createAuthService(o).getEventSigner()).signEvent(r)}}}},Xs,Lo=()=>Xs??=new jn,Co=t=>Ro.includes(t);function Js(){try{let{pubkey:t,method:e}=JSON.parse(sessionStorage.getItem(et)??localStorage.getItem(et)??"{}");return/^[0-9a-f]{64}$/.test(t)&&Co(e)?{pubkey:t,method:e}:void 0}catch{return}}function Qs(t){let e=JSON.stringify(t??{});try{sessionStorage.setItem(et,e),t?localStorage.setItem(et,e):localStorage.removeItem(et)}catch{}}var ea=39735;function It(t,e){let n=t.trim().replace(/^nostr:/i,"");if(/^https?:/i.test(n)){if(!e)throw new N("noRecipient");return Bo("page",oa(n),e)}if(/^wss?:/i.test(n)){if(!e)throw new Error("The recipient of a relay has to be looked up first");return Bo("relay",Gn(n),e)}let r=Lr(n),o={label:ve(n),link:`https://njump.me/${n}`},i=[9735];switch(r.type){case"npub":case"nprofile":{let s=r.type==="npub"?r.data:r.data.pubkey,a=r.type==="npub"?[]:r.data.relays??[],c={...o,type:"profile",pubkey:s,relayHints:a};if(!e||e===s)return{...c,receiptFilter:{kinds:i,"#p":[s]}};let l=`0:${s}:`;return{...c,address:l,receiptFilter:{kinds:i,"#a":[l]}}}case"note":return{...o,type:"event",eventId:r.data,relayHints:[],receiptFilter:{kinds:i,"#e":[r.data]}};case"nevent":{let{id:s,author:a,kind:c,relays:l=[]}=r.data;return{...o,type:"event",eventId:s,pubkey:a,kind:c,relayHints:l,receiptFilter:{kinds:i,"#e":[s]}}}case"naddr":{let{kind:s,pubkey:a,identifier:c,relays:l=[]}=r.data,d=`${s}:${a}:${c}`;return{...o,type:"address",pubkey:a,address:d,kind:s,relayHints:l,receiptFilter:{kinds:i,"#a":[d]}}}default:throw new Error(`Unsupported identifier: ${r.type}`)}}function Bo(t,e,n){let r=`${ea}:${n}:${e}`;return{...Kn(e),type:t,pubkey:n,address:r,url:e,relayHints:[],receiptFilter:{kinds:[9735],"#a":[r]}}}var ta=36,na=24,Kn=t=>{let e=t.replace(/^\w+:\/\//,""),[n]=e.split(/[/?#]/,1);return{label:Rt(n,ta,na)+ra(e.slice(n.length)),link:`https://${e}`}};function ra(t){try{let e=decodeURI(t);return/[\p{C}\p{Z}]/u.test(e)?t:e}catch{return t}}function Mt(t){return/^wss?:/i.test(t.trim())?{type:"relay",...Kn(Gn(t.trim()))}:It(t,"0".repeat(64))}async function _t(t,e){return e||!/^wss?:/i.test(t.trim())?It(t,e):{...It(t,await Fn(Gn(t.trim()))),isContact:!0}}async function Fn(t,e=15e3){let n;try{n=await(await fetch(t.replace(/^wss:/,"https:"),{headers:{accept:"application/nostr+json"},signal:AbortSignal.timeout(e),credentials:"omit"})).json()}catch{throw new N("relayUnreachable")}let r=n?.pubkey;if(typeof r!="string"||!/^[0-9a-f]{64}$/i.test(r))throw new N("noRelayContact");return r.toLowerCase()}function Ot(t){let e=It(t);if(e.type!=="profile"||!e.pubkey)throw new Error("Not an npub");return e.pubkey}function No(t){let e=t.match(/^39735:[0-9a-f]{64}:((?:https|wss):\/\/.+)$/)?.[1];if(e)try{return Kn(new URL(e).href.replace(/\/$/,""))}catch{return}}function Gn(t){let e=new URL(t);if(e.protocol!=="wss:"&&e.protocol!=="ws:")throw new Error("Not a relay");return`wss://${e.host}${e.pathname.replace(/\/+/g,"/").replace(/\/$/,"")}`}function oa(t){let e=new URL(t);if(e.protocol!=="https:"&&e.protocol!=="http:")throw new Error("Not a web page");if(/^((m|www|mobile)\.)?(x|twitter)\.com$/.test(e.hostname)){let[,a,c]=e.pathname.match(/^\/([^/]+)\/status\/(\d+)\/?$/)??[];if(a)return`https://x.com/${a.toLowerCase()}/status/${c}`}let n=ia(e);if(n&&/^[\w-]{11}$/.test(n))return`https://www.youtube.com/watch?v=${n}`;let r=e.hostname.replace(/^(?:(?:m|mobile)\.)+/,"")+(e.port&&`:${e.port}`),o=e.pathname.replace(/\/+/g,"/").replace(/\/$/,""),i=new URLSearchParams(e.search);for(let a of[...i.keys()])/^(utm_.*|fbclid|gclid|mc_cid)$/i.test(a)&&i.delete(a);i.sort();let s=i.toString();return`https://${r}${o}${s&&`?${s}`}`}function ia({hostname:t,pathname:e,searchParams:n}){if(t==="youtu.be")return e.split("/")[1];if(/^((www|m)\.)?youtube\.com$/.test(t))return e==="/watch"?n.get("v"):e.startsWith("/shorts/")?e.split("/")[2]:void 0}var ve=t=>t.length>20?`${t.slice(0,12)}...${t.slice(-4)}`:t;var ze=class{target;event;#t;#r;#e;#n;#s;#i;#l;#o;#c;#d;#a=!1;constructor(e){this.#t=e,this.#r=e.client,this.#e=e.listener,this.#n=e.signal,this.#n.addEventListener("abort",()=>this.#s?.()),this.#d=this.#p(e.force)}async settled(){let e=await this.#d;if(!this.#c)throw new N(this.#o?"walletUnreachable":"noAddress");return{target:this.target,pubkey:e,provider:await this.#c}}retry(){return this.#a?(this.#d=this.#p(!0),!0):!this.#l||!this.#o||this.#c?!1:(this.#f(this.#l,this.#i),!0)}#p(e){this.#a=!1;let n=this.#h(e);return n.catch(r=>{this.#a=!0,this.#b(r)}),n}async#h(e){let{profiles:n,pubkey:r,relays:o}=this.#t,i=this.target=await this.#t.target,s=K(i.relayHints,{publicOnly:!0}).slice(0,3),a=K([...o,...s]),c=o.length>0?a:K([...re,...s]);i.isContact&&!this.#n.aborted&&this.#e.onDoubt?.("contact");let l=this.#u(i,c,a);r&&i.type==="relay"&&this.#e.onDoubt&&this.#m(i.url,r);let d=r;if(!d){let f=await l,p=f?yo(f):[],[m]=p;m&&p.length===1?(d=m.pubkey,m.relay&&(a=[...a,...K([m.relay],{publicOnly:!0})])):(d=f?.pubkey??(i.type==="event"?void 0:i.pubkey),p.length>1&&!this.#n.aborted&&this.#e.onSplit?.(p.length))}if(!d)throw new N("noPost");if(this.#n.aborted)return d;this.#e.onPubkey?.(d),this.#s?.();let u=[n.watch(d,f=>{this.#i=d,this.#l=f,this.#e.onProfile?.(f,d),this.#f(f,d)}),n.watchRelayList(d,f=>this.#e.onRelayList?.(f,d))];if(this.#s=()=>u.forEach(f=>f()),await Promise.all([l,n.load(d,a,{force:e})]),!this.#l)throw new N("noProfile");if(!Dn(this.#l))throw new N("noAddress");return d}async#m(e,n){let r=await Fn(e,5e3).catch(()=>{});this.#n.aborted||this.#e.onDoubt?.(r===n?void 0:r?"otherAdmin":"unknownAdmin")}#f(e,n){let r=Dn(e);if(r&&r.url===this.#o&&this.#c||(this.#o=r?.url,this.#c=void 0,this.#e.onProvider(void 0,n),!r))return;let o=uo(r);this.#c=o,o.then(i=>{this.#c===o&&!this.#n.aborted&&this.#e.onProvider(i,n)},i=>{this.#c===o&&(this.#c=void 0,this.#b(i))})}async#u(e,n,r){let{type:o,eventId:i,address:s,kind:a,pubkey:c}=e;if(o!=="event"&&o!=="address")return;let l=i?{ids:[i]}:{kinds:[a],authors:[c],"#d":[s.split(":").slice(2).join(":")]};if(await this.#g(n,l),this.event||!c||this.#t.pubkey||this.#n.aborted)return this.event;let d=await To(this.#r,c,[...pt,...r],{timeoutMs:3e3,signal:this.#n});return await this.#g(d?we(d).filter(u=>!n.includes(u)):[],l),this.event}async#g(e,n){let r=new AbortController,o=()=>r.abort();this.#n.addEventListener("abort",o),await this.#r.collect(e,n,i=>{ye(i,this.event)&&(this.event=i),n.ids&&o()},{timeoutMs:n.ids?8e3:3e3,signal:r.signal}),this.#n.removeEventListener("abort",o)}#b(e){this.#n.aborted||this.#e.onError?.(e)}};var aa=100,Io=300,Ue=class{#t;#r;#e;#n=new Map;#s=new Map;#i=new Set;constructor(e,n,r){this.#t=e,this.#r=n,this.#e=r}watch(e,n){let r=No(e);if(r){n({text:r.label,url:r.link});return}let o=this.#s.get(e);if(o){o.push(n);let i=this.#n.get(e);i&&n(Mo(i));return}this.#s.set(e,[n]),this.#i.size===0&&setTimeout(()=>this.#l(),aa),this.#i.add(e)}addRelays(e){let n=e.filter(o=>!this.#r.includes(o));if(n.length===0||this.#e.aborted)return;this.#r=[...this.#r,...n];let r=[...this.#s.keys()].filter(o=>!this.#n.has(o)&&!this.#i.has(o));this.#o(r,n)}#l(){let e=[...this.#i];this.#i.clear(),this.#o(e,this.#r)}#o(e,n){let r={timeoutMs:8e3,signal:this.#e},o=e.filter(s=>/^[0-9a-f]{64}$/.test(s));o.length>0&&this.#t.collect(n,{ids:o},s=>this.#c(s.id,s),r);let i=e.map(s=>s.match(/^(\d+):([0-9a-f]{64}):(.*)$/s)).filter(s=>s!==null);if(i.length>0){let s=l=>[...new Set(i.map(d=>d[l]))],a={kinds:s(1).map(Number),authors:s(2),"#d":s(3)},c=l=>this.#c(`${l.kind}:${l.pubkey}:${V(l,"d")??""}`,l);this.#t.collect(n,a,c,r)}}#c(e,n){if(!(this.#e.aborted||!ye(n,this.#n.get(e)))){this.#n.set(e,n);for(let r of this.#s.get(e)??[])r(Mo(n))}}};function _o(t){let[e,n,...r]=t.split(":");try{return`https://njump.me/${n?an({kind:Number(e),pubkey:n,identifier:r.join(":")}):sn({id:t})}`}catch{return}}function Mo(t){let{id:e,kind:n,pubkey:r}=t,o=V(t,"d"),s=n>=3e4&&n<4e4&&o!==void 0?an({kind:n,pubkey:r,identifier:o}):sn({id:e,kind:n,author:r});return{text:ca(t),url:`https://njump.me/${s}`}}function ca(t){if(t.kind===40)try{let{name:n}=JSON.parse(t.content);if(typeof n=="string")return Qe(n,Io)}catch{}let e=t.kind===1?void 0:V(t,"title")??V(t,"name")??V(t,"alt");return Qe(e||t.content,Io)||`kind ${t.kind}`}var Ht=`/*\r
 * For the widget in the page and for the dialog: the cards of the Zaps, their colors, and the\r
 * main button.\r
 *\r
 * Sizes are in px, because rem would follow the page that the widget is in, and many pages change\r
 * what a rem is.\r
 */\r
\r
.look {\r
  --button: #0f0f0f;\r
  --on-button: #fff;\r
  --bolt: #ffca28;\r
  /* Behind a Zap without a color. Works on light and on dark. */\r
  --plain: rgb(128 132 140 / 0.16);\r
  --plain-line: rgb(128 132 140 / 0.55);\r
  --caution: #8a4b00;\r
\r
  &.dark {\r
    --button: #fff;\r
    --on-button: #0f0f0f;\r
    --bolt: #c98500;\r
    --caution: #ffb95e;\r
  }\r
}\r
\r
*,\r
*::before {\r
  box-sizing: border-box;\r
}\r
\r
[hidden] {\r
  display: none !important;\r
}\r
\r
p {\r
  margin: 0;\r
}\r
\r
button {\r
  border: none;\r
  background: none;\r
  color: inherit;\r
  font: inherit;\r
  cursor: pointer;\r
}\r
\r
:focus-visible {\r
  outline: 2px solid currentColor;\r
  outline-offset: 2px;\r
}\r
\r
.icon {\r
  flex-shrink: 0;\r
  width: 1em;\r
  height: 1em;\r
}\r
\r
/* Said by screen readers, and shown to nobody else. */\r
.said {\r
  position: absolute;\r
  width: 1px;\r
  height: 1px;\r
  margin: 0;\r
  overflow: hidden;\r
  clip-path: inset(50%);\r
  white-space: nowrap;\r
}\r
\r
/* The main button */\r
\r
.zap-button {\r
  display: inline-flex;\r
  align-items: center;\r
  justify-content: center;\r
  gap: 7px;\r
  min-height: 40px;\r
  padding: 8px 16px 8px 13px;\r
  border-radius: 6px;\r
  background: var(--button);\r
  color: var(--on-button);\r
  font-size: 15px;\r
  font-weight: 700;\r
  line-height: 1.3;\r
  text-align: center;\r
  text-decoration: none;\r
\r
  & .bolt {\r
    color: var(--bolt);\r
  }\r
\r
  &:hover {\r
    opacity: 0.85;\r
  }\r
\r
  &:focus-visible {\r
    outline-color: var(--button);\r
  }\r
\r
  &:disabled {\r
    opacity: 0.5;\r
    cursor: not-allowed;\r
  }\r
\r
  &.busy {\r
    cursor: progress;\r
  }\r
}\r
\r
/* A list of Zaps */\r
\r
.cards {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: 6px;\r
  margin: 0;\r
  padding: 0;\r
  list-style: none;\r
}\r
\r
.card {\r
  overflow: hidden;\r
  border-radius: 6px;\r
  background: var(--body, var(--plain));\r
  color: var(--on-body, inherit);\r
  font-size: 15px;\r
  line-height: 1.55;\r
\r
  &.is-unverified {\r
    outline: 1px dashed var(--plain-line);\r
    outline-offset: -1px;\r
  }\r
}\r
\r
.card-top {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  gap: 0 11px;\r
  min-height: 52px;\r
  padding: 7px 14px 7px 11px;\r
  background: var(--top, transparent);\r
  color: var(--on-top, inherit);\r
}\r
\r
/* The picture and the name stay side by side. In a narrow place, the amount goes below them. */\r
.from {\r
  display: flex;\r
  flex: 1 1 140px;\r
  align-items: center;\r
  gap: 11px;\r
  min-width: 0;\r
\r
  & > a:first-child {\r
    display: block;\r
    flex-shrink: 0;\r
    border-radius: 50%;\r
  }\r
}\r
\r
.avatar {\r
  display: block;\r
  flex-shrink: 0;\r
  width: 36px;\r
  height: 36px;\r
  border-radius: 50%;\r
  background: #fff;\r
  object-fit: cover;\r
}\r
\r
.sender {\r
  flex: 1;\r
  min-width: 0;\r
  line-height: 1.3;\r
}\r
\r
.sender-name {\r
  display: block;\r
  width: fit-content;\r
  max-width: 100%;\r
  overflow: hidden;\r
  color: inherit;\r
  font-weight: 700;\r
  text-decoration: none;\r
  text-overflow: ellipsis;\r
  white-space: nowrap;\r
\r
  &:is(a):hover {\r
    text-decoration: underline;\r
  }\r
\r
  &.skeleton {\r
    width: 110px;\r
  }\r
}\r
\r
.sender-details {\r
  display: flex;\r
  gap: 8px;\r
  overflow: hidden;\r
  font-size: 12px;\r
  white-space: nowrap;\r
\r
  & > :not(.unverified) {\r
    opacity: 0.9;\r
  }\r
}\r
\r
time,\r
.unverified {\r
  flex-shrink: 0;\r
}\r
\r
.sender-id {\r
  overflow: hidden;\r
  text-overflow: ellipsis;\r
\r
  &:empty {\r
    display: none;\r
  }\r
}\r
\r
.unverified {\r
  color: var(--caution);\r
  font-weight: 700;\r
  cursor: help;\r
}\r
\r
.amount {\r
  /* A number that is wider than the card would be cut off, so then it may break. */\r
  max-width: 100%;\r
  margin-left: auto;\r
  font-size: 22px;\r
  font-weight: 900;\r
  line-height: 1.15;\r
  letter-spacing: -0.01em;\r
  text-align: end;\r
  overflow-wrap: anywhere;\r
\r
  & small {\r
    font-size: 12px;\r
    font-weight: 700;\r
    letter-spacing: 0;\r
  }\r
}\r
\r
.comment {\r
  /* Holds the longest comment that this form takes. Longer ones from elsewhere scroll. */\r
  max-height: 340px;\r
  padding: 8px 14px 10px;\r
  overflow-y: auto;\r
  overflow-wrap: anywhere;\r
  font-weight: 500;\r
  white-space: pre-wrap;\r
  /* No last line of a single letter, where the browser can. */\r
  text-wrap: pretty;\r
}\r
\r
.reference {\r
  display: flex;\r
  align-items: center;\r
  gap: 8px;\r
  height: 32px;\r
  padding: 0 14px;\r
  border-top: 1px solid color-mix(in srgb, currentColor 22%, transparent);\r
  color: inherit;\r
  font-size: 13px;\r
  text-decoration: none;\r
\r
  & span {\r
    overflow: hidden;\r
    text-overflow: ellipsis;\r
    white-space: nowrap;\r
  }\r
\r
  &:hover span {\r
    text-decoration: underline;\r
  }\r
\r
  &:focus-visible {\r
    outline-offset: -3px;\r
  }\r
}\r
\r
/* The largest Zaps take more room. */\r
\r
.card.big {\r
  & .avatar {\r
    width: 44px;\r
    height: 44px;\r
  }\r
\r
  & .amount {\r
    font-size: 29px;\r
\r
    & small {\r
      font-size: 13px;\r
    }\r
  }\r
\r
  & .comment {\r
    padding: 11px 16px 14px;\r
    font-size: 19px;\r
    font-weight: 700;\r
    line-height: 1.5;\r
  }\r
}\r
\r
/* The smallest, and those that nobody vouches for, take less. */\r
\r
.card:not([class*="zap-amount-"], .big) {\r
  & .card-top {\r
    padding-bottom: 5px;\r
  }\r
\r
  & .avatar {\r
    width: 32px;\r
    height: 32px;\r
    margin: 0 2px;\r
  }\r
\r
  & .amount {\r
    font-size: 17px;\r
    font-weight: 700;\r
  }\r
\r
  & .comment {\r
    padding: 0 14px 10px 58px;\r
    font-weight: 400;\r
  }\r
}\r
\r
/*\r
 * The colors by amount, with white or black text on them. All of these are those of nostr-zap-view\r
 * and must stay as they are.\r
 */\r
\r
.zap-amount-100 {\r
  --top: #1565c0;\r
  --body: #1e88e5;\r
  --on-top: #fff;\r
  --on-body: #fff;\r
}\r
\r
.zap-amount-200 {\r
  --top: #00b8d4;\r
  --body: #00e5ff;\r
  --on-top: #000;\r
  --on-body: #000;\r
}\r
\r
.zap-amount-500 {\r
  --top: #00bfa5;\r
  --body: #1de9b6;\r
  --on-top: #000;\r
  --on-body: #000;\r
}\r
\r
.zap-amount-1k {\r
  --top: #ffb300;\r
  --body: #ffca28;\r
  --on-top: #000;\r
  --on-body: #000;\r
}\r
\r
.zap-amount-2k {\r
  --top: #e65100;\r
  --body: #f57c00;\r
  --on-top: #fff;\r
  --on-body: #fff;\r
}\r
\r
.zap-amount-5k {\r
  --top: #c2185b;\r
  --body: #e91e63;\r
  --on-top: #fff;\r
  --on-body: #fff;\r
}\r
\r
.zap-amount-10k {\r
  --top: #d00000;\r
  --body: #e62117;\r
  --on-top: #fff;\r
  --on-body: #fff;\r
}\r
\r
.skeleton {\r
  border-radius: 3px;\r
  background: var(--plain-line);\r
  color: transparent !important;\r
  animation: skeleton 1.6s ease-in-out infinite alternate;\r
}\r
\r
@keyframes skeleton {\r
  to {\r
    opacity: 0.4;\r
  }\r
}\r
\r
@media (prefers-reduced-motion: reduce) {\r
  * {\r
    animation: none !important;\r
  }\r
}\r
`;var Oo=`:host {\r
  all: initial;\r
}\r
\r
.dialog {\r
  --ink: #0f0f0f;\r
  --paper: #fff;\r
  --soft: #5b5f66;\r
  --line: #dcdde0;\r
  --field: #f3f4f5;\r
  --edge: #85888f;\r
  --error: #c00000;\r
  --good: #e2f4ea;\r
  --caution-soft: #fff6e5;\r
\r
  width: 400px;\r
  max-width: calc(100vw - 16px);\r
  /* Hangs from the top, so that what appears further down doesn't move the buttons above it. */\r
  --above: max(8px, min(9dvh, 80px));\r
  max-height: min(740px, calc(100dvh - var(--above) - 8px));\r
  margin: var(--above) auto auto;\r
  padding: 0;\r
  border: none;\r
  border-radius: 14px;\r
  overflow: hidden;\r
  background: var(--paper);\r
  color: var(--ink);\r
  color-scheme: light;\r
  font: 15px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Noto Sans JP",\r
    "Yu Gothic UI", Meiryo, sans-serif;\r
  text-align: start;\r
\r
  &.dark {\r
    --ink: #f1f1f2;\r
    --paper: #1a1b1e;\r
    --soft: #a9adb4;\r
    --line: #36383d;\r
    --field: #292b30;\r
    --edge: #7d818a;\r
    --error: #ff9a90;\r
    --good: #143d2a;\r
    --caution-soft: #3a2c12;\r
\r
    color-scheme: dark;\r
  }\r
\r
  &[open] {\r
    display: flex;\r
    flex-direction: column;\r
  }\r
\r
  &.is-list {\r
    height: 100dvh;\r
  }\r
\r
  &::backdrop {\r
    background: rgb(0 0 0 / 0.55);\r
  }\r
}\r
\r
input,\r
select,\r
textarea {\r
  font: inherit;\r
  color: inherit;\r
}\r
\r
:focus-visible {\r
  outline-color: var(--ink);\r
}\r
\r
/* Header */\r
\r
header {\r
  display: flex;\r
  align-items: center;\r
  gap: 4px;\r
  flex-shrink: 0;\r
  min-height: 64px;\r
  padding: 10px 8px;\r
}\r
\r
.heading {\r
  flex: 1;\r
  min-width: 0;\r
  padding: 0 10px;\r
\r
  .back-button:not([hidden]) + & {\r
    padding-left: 0;\r
  }\r
}\r
\r
.dialog-title {\r
  margin: 0;\r
  font-size: 18px;\r
  font-weight: 900;\r
  line-height: 1.35;\r
}\r
\r
.dialog-title:not(.said),\r
.zapped {\r
  overflow: hidden;\r
  text-overflow: ellipsis;\r
  white-space: nowrap;\r
}\r
\r
.zapped {\r
  color: var(--soft);\r
  font-size: 13px;\r
\r
  & a {\r
    color: inherit;\r
    text-decoration: none;\r
  }\r
\r
  & a:hover {\r
    text-decoration: underline;\r
  }\r
}\r
\r
.close-button,\r
.back-button {\r
  display: grid;\r
  place-items: center;\r
  flex-shrink: 0;\r
  align-self: flex-start;\r
  width: 44px;\r
  height: 44px;\r
  padding: 0;\r
  border-radius: 8px;\r
  font-size: 20px;\r
\r
  &:hover {\r
    background: var(--field);\r
  }\r
\r
  &:focus-visible {\r
    outline-offset: -2px;\r
  }\r
}\r
\r
/* Views */\r
\r
/* The dialog is as high as what it holds. "flex: 1" would start from 0%, which some versions of\r
   Safari take for 0 there, and then only the header is left. */\r
.view {\r
  display: flex;\r
  flex: 1 1 auto;\r
  flex-direction: column;\r
  min-height: 0;\r
  outline: none;\r
}\r
\r
.footer {\r
  padding: 10px 14px 14px;\r
  border-top: 1px solid var(--line);\r
}\r
\r
.wide {\r
  width: 100%;\r
  min-height: 50px;\r
  border-radius: 8px;\r
  font-size: 17px;\r
}\r
\r
.secondary-button {\r
  min-height: 46px;\r
  padding: 8px 14px;\r
  border-radius: 8px;\r
  background: var(--field);\r
  font-weight: 700;\r
\r
  &:hover {\r
    background: var(--line);\r
  }\r
\r
  &:disabled {\r
    opacity: 0.5;\r
    cursor: progress;\r
  }\r
}\r
\r
.notice {\r
  margin: 0 14px 12px;\r
  padding: 10px 14px;\r
  border-radius: 6px;\r
  background: var(--good);\r
  font-weight: 700;\r
  text-align: center;\r
\r
  &:empty {\r
    margin: 0;\r
    padding: 0;\r
  }\r
}\r
\r
/* The list */\r
\r
.dialog-list {\r
  flex: 1 1 auto;\r
  grid-auto-rows: max-content;\r
  align-content: start;\r
  padding: 4px 14px 14px;\r
  overflow-y: auto;\r
  overscroll-behavior: contain;\r
  scrollbar-width: thin;\r
\r
  &:focus-visible {\r
    outline-offset: -2px;\r
  }\r
\r
  /* The bolt and the words under it stand in the middle of the free space. */\r
  &.is-empty {\r
    align-content: center;\r
  }\r
}\r
\r
.card.just-arrived {\r
  animation: just-arrived 3s ease-out;\r
}\r
\r
@keyframes just-arrived {\r
  0%,\r
  60% {\r
    box-shadow: 0 0 0 2px var(--paper), 0 0 0 5px var(--ink);\r
  }\r
}\r
\r
.list-end {\r
  display: flex;\r
  flex-direction: column;\r
  align-items: center;\r
  justify-content: center;\r
  gap: 8px;\r
  padding: 14px 10px;\r
  text-align: center;\r
\r
  &:only-child {\r
    min-height: 240px;\r
  }\r
\r
  &.empty {\r
    gap: 2px;\r
    font-weight: 700;\r
  }\r
\r
  & .waiting-bolt {\r
    width: 56px;\r
    margin-bottom: 16px;\r
  }\r
\r
  & .invitation {\r
    color: var(--soft);\r
    font-size: 14px;\r
    font-weight: 400;\r
  }\r
}\r
\r
.loading-spinner {\r
  width: 26px;\r
  height: 26px;\r
  border: 3px solid var(--line);\r
  border-top-color: var(--ink);\r
  border-radius: 50%;\r
  animation: spin 1s linear infinite;\r
}\r
\r
@keyframes spin {\r
  to {\r
    transform: rotate(360deg);\r
  }\r
}\r
\r
/* Sending */\r
\r
.send-view,\r
.invoice-view {\r
  display: flex;\r
  flex: 1 1 auto;\r
  flex-direction: column;\r
  gap: 14px;\r
  padding: 4px 18px 18px;\r
  overflow-y: auto;\r
  overscroll-behavior: contain;\r
\r
  & > * {\r
    flex-shrink: 0;\r
  }\r
}\r
\r
.recipient {\r
  display: flex;\r
  align-items: center;\r
  gap: 11px;\r
  line-height: 1.35;\r
\r
  & .avatar {\r
    width: 40px;\r
    height: 40px;\r
  }\r
\r
  & > div {\r
    flex: 1;\r
    min-width: 0;\r
  }\r
\r
  & small {\r
    display: block;\r
    color: var(--soft);\r
    font-size: 12px;\r
  }\r
}\r
\r
.recipient-name {\r
  display: -webkit-box;\r
  width: fit-content;\r
  overflow: hidden;\r
  -webkit-box-orient: vertical;\r
  -webkit-line-clamp: 2;\r
  line-clamp: 2;\r
  color: inherit;\r
  font-weight: 700;\r
  overflow-wrap: anywhere;\r
  text-decoration: none;\r
\r
  &:hover {\r
    text-decoration: underline;\r
  }\r
\r
  &.skeleton {\r
    width: 140px;\r
  }\r
}\r
\r
.recipient-address {\r
  min-height: 17px;\r
  color: var(--soft);\r
  font-size: 12.5px;\r
  overflow-wrap: anywhere;\r
}\r
\r
.about {\r
  /* Nothing above: the form scrolls, and what is above its edge can't be reached. */\r
  margin-bottom: -2px;\r
\r
  & strong {\r
    display: block;\r
    overflow-wrap: anywhere;\r
  }\r
}\r
\r
.fields {\r
  display: grid;\r
  grid-template-columns: minmax(0, 1fr);\r
  gap: 14px;\r
}\r
\r
/* The Zap as it will look, which is also where it is written */\r
\r
.card.draft {\r
  border-radius: 10px;\r
\r
  & .card-top {\r
    display: block;\r
    padding: 12px 16px 14px;\r
  }\r
\r
  & .you {\r
    display: flex;\r
    flex-wrap: wrap;\r
    align-items: center;\r
    gap: 8px 11px;\r
    line-height: 1.3;\r
\r
    /* A long name is cut. The button for the login goes below instead, where it has no room. */\r
    & .sender {\r
      flex-basis: 70px;\r
    }\r
\r
    &.is-nobody .sender {\r
      flex-basis: auto;\r
    }\r
\r
    & .sender-name:focus-visible {\r
      outline-offset: -2px;\r
    }\r
  }\r
\r
  & .sender-hint {\r
    display: block;\r
    font-size: 12px;\r
    opacity: 0.9;\r
  }\r
\r
  & .show-me {\r
    max-width: 100%;\r
    min-height: 36px;\r
    padding: 6px 12px;\r
    border: 1.5px solid currentColor;\r
    border-radius: 8px;\r
    font-size: 13px;\r
    font-weight: 700;\r
\r
    &:hover {\r
      background: rgb(128 132 140 / 0.25);\r
    }\r
\r
    &[aria-disabled="true"] {\r
      opacity: 0.6;\r
      cursor: progress;\r
    }\r
  }\r
\r
  & .avatar {\r
    width: 36px;\r
    height: 36px;\r
    margin: 0;\r
  }\r
\r
  & .comment {\r
    display: block;\r
    width: 100%;\r
    min-height: 78px;\r
    max-height: 200px;\r
    padding: 13px 16px 14px;\r
    border: none;\r
    border-radius: 0;\r
    background: none;\r
    /* An iPhone zooms in on smaller text than this. */\r
    font-size: 16px;\r
    resize: none;\r
\r
    &::placeholder {\r
      color: inherit;\r
      opacity: 0.85;\r
    }\r
\r
    &:focus-visible {\r
      outline: 2px solid currentColor;\r
      outline-offset: -5px;\r
    }\r
  }\r
}\r
\r
.card.draft.big .comment {\r
  font-size: 19px;\r
}\r
\r
.sats {\r
  display: flex;\r
  align-items: baseline;\r
  gap: 7px;\r
  margin-top: 8px;\r
  font-size: 46px;\r
  font-weight: 900;\r
  line-height: 1.1;\r
  letter-spacing: -0.02em;\r
  cursor: text;\r
\r
  & small {\r
    font-size: 17px;\r
    font-weight: 700;\r
    letter-spacing: 0;\r
  }\r
\r
  &.is-long {\r
    font-size: 28px;\r
  }\r
}\r
\r
/* The input is as wide as what is in it, because the invisible copy next to it is. */\r
.typed {\r
  display: inline-grid;\r
  min-width: 1.2em;\r
  max-width: calc(100% - 50px);\r
  border-bottom: 2px dashed color-mix(in srgb, currentColor 60%, transparent);\r
\r
  &:focus-within {\r
    border-bottom-style: solid;\r
    border-bottom-color: currentColor;\r
  }\r
\r
  & > * {\r
    grid-area: 1 / 1;\r
    min-width: 0;\r
    padding: 0 2px 2px 0;\r
    font-variant-numeric: tabular-nums;\r
  }\r
\r
  & span {\r
    visibility: hidden;\r
    white-space: pre;\r
  }\r
\r
  & input {\r
    width: 0;\r
    min-width: 100%;\r
    border: none;\r
    border-radius: 0;\r
    background: none;\r
    letter-spacing: inherit;\r
    line-height: inherit;\r
\r
    &:focus-visible {\r
      outline: none;\r
    }\r
\r
    &::selection {\r
      background: var(--on-top, var(--ink));\r
      color: var(--top, var(--paper));\r
    }\r
  }\r
}\r
\r
/* The scale. Each stop is a radio button, so a finger that scrolls past can't change the amount. */\r
\r
.scale {\r
  position: relative;\r
  display: grid;\r
  grid-template-columns: repeat(8, minmax(0, 1fr));\r
  margin: 0;\r
  padding: 0;\r
  border: none;\r
  touch-action: pan-y;\r
  user-select: none;\r
  -webkit-user-select: none;\r
}\r
\r
.stop {\r
  position: relative;\r
  display: flex;\r
  align-items: flex-end;\r
  justify-content: center;\r
  height: 50px;\r
  color: var(--soft);\r
  font-size: 13px;\r
  font-weight: 500;\r
  cursor: pointer;\r
\r
  &::before {\r
    content: "";\r
    position: absolute;\r
    top: 11px;\r
    right: 0;\r
    left: 0;\r
    height: 10px;\r
    background: var(--top, var(--line));\r
  }\r
\r
  &:first-of-type::before {\r
    border-radius: 5px 0 0 5px;\r
  }\r
\r
  &:last-of-type::before {\r
    border-radius: 0 5px 5px 0;\r
  }\r
\r
  & input {\r
    position: absolute;\r
    inset: 0;\r
    margin: 0;\r
    opacity: 0;\r
    cursor: pointer;\r
  }\r
\r
  & span {\r
    padding: 0 5px 1px;\r
    border-radius: 4px;\r
  }\r
\r
  &:hover {\r
    color: var(--ink);\r
  }\r
\r
  & input:checked + span {\r
    color: var(--ink);\r
    font-weight: 900;\r
  }\r
\r
  & input:focus-visible + span {\r
    outline: 2px solid var(--ink);\r
  }\r
}\r
\r
.knob {\r
  position: absolute;\r
  top: 2px;\r
  left: calc((var(--at) + 0.5) * 12.5%);\r
  width: 28px;\r
  height: 28px;\r
  margin-left: -14px;\r
  border: 7px solid var(--top, var(--edge));\r
  border-radius: 50%;\r
  background: #fff;\r
  box-shadow: 0 0 0 1.5px var(--paper), 0 2px 7px rgb(0 0 0 / 0.4);\r
  pointer-events: none;\r
  transition: left 0.12s;\r
}\r
\r
.check {\r
  display: flex;\r
  align-items: center;\r
  gap: 10px;\r
  min-height: 32px;\r
  cursor: pointer;\r
\r
  & input {\r
    flex-shrink: 0;\r
    width: 20px;\r
    height: 20px;\r
    margin: 0;\r
    accent-color: var(--ink);\r
  }\r
}\r
\r
.consent {\r
  display: grid;\r
  gap: 6px;\r
  padding: 12px 14px;\r
  border-radius: 8px;\r
  border-left: 5px solid #ffb300;\r
  background: var(--caution-soft);\r
  font-size: 14px;\r
\r
  & .check {\r
    font-weight: 700;\r
  }\r
}\r
\r
.fine {\r
  display: grid;\r
  gap: 4px;\r
  color: var(--soft);\r
  font-size: 13px;\r
  line-height: 1.55;\r
}\r
\r
.error {\r
  color: var(--error);\r
  font-weight: 700;\r
  overflow-wrap: anywhere;\r
\r
  &:empty {\r
    display: none;\r
  }\r
}\r
\r
/* Paying */\r
\r
.invoice-view {\r
  gap: 10px;\r
}\r
\r
.due {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: baseline;\r
  justify-content: space-between;\r
  gap: 2px 12px;\r
  padding: 12px 16px;\r
  background: var(--top, var(--plain));\r
  color: var(--on-top, inherit);\r
\r
  & .amount {\r
    margin: 0;\r
    font-size: 29px;\r
  }\r
\r
  & .payee {\r
    min-width: 0;\r
    font-size: 13px;\r
    overflow-wrap: anywhere;\r
  }\r
}\r
\r
.qr {\r
  align-self: center;\r
  width: min(256px, 100%);\r
  padding: 4px;\r
  border-radius: 8px;\r
  background: #fff;\r
  color: #000;\r
  cursor: pointer;\r
\r
  & svg {\r
    display: block;\r
    width: 100%;\r
  }\r
}\r
\r
.status {\r
  font-size: 13.5px;\r
}\r
\r
.invoice-view .zap-button {\r
  min-height: 48px;\r
  border-radius: 8px;\r
}\r
\r
.pay-row {\r
  display: flex;\r
  gap: 8px;\r
\r
  & > select {\r
    flex: 1 1 172px;\r
  }\r
\r
  /* On the smallest screens the name in the select gives way, and not this. */\r
  & > a {\r
    flex: 1 1 140px;\r
    padding: 8px 10px;\r
    white-space: nowrap;\r
  }\r
\r
  & .secondary-button {\r
    display: grid;\r
    place-items: center;\r
    color: inherit;\r
    text-decoration: none;\r
  }\r
}\r
\r
select {\r
  width: 100%;\r
  min-width: 0;\r
  min-height: 48px;\r
  padding: 8px 10px;\r
  border: 1px solid var(--edge);\r
  border-radius: 8px;\r
  background: var(--paper);\r
  font-size: 16px;\r
}\r
`;var zt=`/* The small bolt where no Zap has arrived yet. Its gray stands out from light and from dark. */\r
\r
.waiting-bolt {\r
  display: block;\r
  flex-shrink: 0;\r
\r
  & .body {\r
    fill: #7f828a;\r
    stroke: #7f828a;\r
    stroke-linejoin: round;\r
    stroke-width: 11;\r
  }\r
\r
  & .face {\r
    fill: #fff;\r
    animation: look-around 6s ease-in-out var(--loops, infinite);\r
  }\r
\r
  & .eyes {\r
    transform-origin: 33.5px 32px;\r
    animation: blink 6s ease-in-out var(--loops, infinite);\r
  }\r
\r
  & .mouth {\r
    fill: none;\r
    stroke: #fff;\r
    stroke-linecap: round;\r
    stroke-width: 1.6;\r
  }\r
}\r
\r
@keyframes blink {\r
  0%,\r
  44%,\r
  48%,\r
  90%,\r
  94%,\r
  100% {\r
    transform: none;\r
  }\r
\r
  46%,\r
  92% {\r
    transform: scaleY(0.18);\r
  }\r
}\r
\r
@keyframes look-around {\r
  0%,\r
  18%,\r
  72%,\r
  100% {\r
    transform: none;\r
  }\r
\r
  26%,\r
  42% {\r
    transform: translateX(-2px);\r
  }\r
\r
  52%,\r
  66% {\r
    transform: translateX(2px);\r
  }\r
}\r
`;var ha=.18,fa=.4;function Ho(t){if(!t.startsWith("rgb")){let s=h("span",{hidden:!0});s.style.color=`color-mix(in srgb, ${t}, ${t})`,document.documentElement.append(s),t=getComputedStyle(s).color.replace("color(srgb",""),s.remove()}let e=t.startsWith("rgb")?255:1,[n=0,r=0,o=0,i=1]=(t.match(/[\d.]+(?:e-?\d+)?/gi)??[]).map(Number);return{luminance:Jt([n,r,o].map(s=>s/e)),alpha:i}}function pa(t){for(let e=t;e;e=e.parentElement){let{backgroundColor:n,backgroundImage:r}=getComputedStyle(e);if(r!=="none")return;let{luminance:o,alpha:i}=Ho(n);if(i>.5)return o}}function Ut(t){let e=Ho(getComputedStyle(t).color).luminance;return e<=ha?"light":e>fa||e>(pa(t)??1)?"dark":"light"}function zo(t){let e=h("span",{class:"theme-sensor"});return e.setAttribute("aria-hidden","true"),e.addEventListener("transitionend",t),e}var Uo="http://www.w3.org/2000/svg";function tt(t,e,n=!1){let r=document.createElementNS(Uo,"svg");r.setAttribute("class",`icon ${t}`),r.setAttribute("viewBox","0 0 24 24"),r.setAttribute("aria-hidden","true");let o=document.createElementNS(Uo,"path");return o.setAttribute("d",e),o.setAttribute(n?"fill":"stroke","none"),o.setAttribute(n?"stroke":"fill","currentColor"),n&&o.setAttribute("stroke-width","2.4"),r.append(o),r}var De=()=>tt("bolt","M13.5 1.5 4 13.6h6.2L8.8 22.5 20 9.6h-7z"),Do=()=>tt("cross","m5 5 14 14M19 5 5 19",!0),$o=()=>tt("arrow-left","M20 12H5m7-7-7 7 7 7",!0),Zo=()=>tt("chevron-down","m5 9 7 7 7-7",!0),qo=()=>tt("arrow-turn","M5 4v11h13m-5-5 5 5-5 5",!0);var Ee=(t=>(t[t.Border=-1]="Border",t[t.Data=0]="Data",t[t.Function=1]="Function",t[t.Position=2]="Position",t[t.Timing=3]="Timing",t[t.Alignment=4]="Alignment",t))(Ee||{}),ma=[0,1],Wo=[1,0],jo=[2,3],Ko=[3,2],ga={L:ma,M:Wo,Q:jo,H:Ko},ba=/^\d*$/,ya=/^[A-Z0-9 $%*+./:-]*$/,Yn="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:",er=1,tr=40,Vo=3,wa=3,Dt=40,xa=10,Fo=[[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],[-1,13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]],Go=[[-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],[-1,1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],[-1,1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]],Xn=class{constructor(e,n,r,o){if(this.version=e,this.ecc=n,e<er||e>tr)throw new RangeError("Version value out of range");if(o<-1||o>7)throw new RangeError("Mask value out of range");this.size=e*4+17;let i=Array.from({length:this.size}).fill(!1);for(let a=0;a<this.size;a++)this.modules.push(i.slice()),this.types.push(i.map(()=>0));this.drawFunctionPatterns();let s=this.addEccAndInterleave(r);if(this.drawCodewords(s),o===-1){let a=1e9;for(let c=0;c<8;c++){this.applyMask(c),this.drawFormatBits(c);let l=this.getPenaltyScore();l<a&&(o=c,a=l),this.applyMask(c)}}this.mask=o,this.applyMask(o),this.drawFormatBits(o)}size;mask;modules=[];types=[];getModule(e,n){return e>=0&&e<this.size&&n>=0&&n<this.size&&this.modules[n][e]}drawFunctionPatterns(){for(let r=0;r<this.size;r++)this.setFunctionModule(6,r,r%2===0,Ee.Timing),this.setFunctionModule(r,6,r%2===0,Ee.Timing);this.drawFinderPattern(3,3),this.drawFinderPattern(this.size-4,3),this.drawFinderPattern(3,this.size-4);let e=this.getAlignmentPatternPositions(),n=e.length;for(let r=0;r<n;r++)for(let o=0;o<n;o++)r===0&&o===0||r===0&&o===n-1||r===n-1&&o===0||this.drawAlignmentPattern(e[r],e[o]);this.drawFormatBits(0),this.drawVersion()}drawFormatBits(e){let n=this.ecc[1]<<3|e,r=n;for(let i=0;i<10;i++)r=r<<1^(r>>>9)*1335;let o=(n<<10|r)^21522;for(let i=0;i<=5;i++)this.setFunctionModule(8,i,ae(o,i));this.setFunctionModule(8,7,ae(o,6)),this.setFunctionModule(8,8,ae(o,7)),this.setFunctionModule(7,8,ae(o,8));for(let i=9;i<15;i++)this.setFunctionModule(14-i,8,ae(o,i));for(let i=0;i<8;i++)this.setFunctionModule(this.size-1-i,8,ae(o,i));for(let i=8;i<15;i++)this.setFunctionModule(8,this.size-15+i,ae(o,i));this.setFunctionModule(8,this.size-8,!0)}drawVersion(){if(this.version<7)return;let e=this.version;for(let r=0;r<12;r++)e=e<<1^(e>>>11)*7973;let n=this.version<<12|e;for(let r=0;r<18;r++){let o=ae(n,r),i=this.size-11+r%3,s=Math.floor(r/3);this.setFunctionModule(i,s,o),this.setFunctionModule(s,i,o)}}drawFinderPattern(e,n){for(let r=-4;r<=4;r++)for(let o=-4;o<=4;o++){let i=Math.max(Math.abs(o),Math.abs(r)),s=e+o,a=n+r;s>=0&&s<this.size&&a>=0&&a<this.size&&this.setFunctionModule(s,a,i!==2&&i!==4,Ee.Position)}}drawAlignmentPattern(e,n){for(let r=-2;r<=2;r++)for(let o=-2;o<=2;o++)this.setFunctionModule(e+o,n+r,Math.max(Math.abs(o),Math.abs(r))!==1,Ee.Alignment)}setFunctionModule(e,n,r,o=Ee.Function){this.modules[n][e]=r,this.types[n][e]=o}addEccAndInterleave(e){let n=this.version,r=this.ecc;if(e.length!==$t(n,r))throw new RangeError("Invalid argument");let o=Go[r[0]][n],i=Fo[r[0]][n],s=Math.floor(Jn(n)/8),a=o-s%o,c=Math.floor(s/o),l=[],d=Ca(i);for(let f=0,p=0;f<o;f++){let m=e.slice(p,p+c-i+(f<a?0:1));p+=m.length;let b=Ba(m,d);f<a&&m.push(0),l.push(m.concat(b))}let u=[];for(let f=0;f<l[0].length;f++)l.forEach((p,m)=>{(f!==c-i||m>=a)&&u.push(p[f])});return u}drawCodewords(e){if(e.length!==Math.floor(Jn(this.version)/8))throw new RangeError("Invalid argument");let n=0;for(let r=this.size-1;r>=1;r-=2){r===6&&(r=5);for(let o=0;o<this.size;o++)for(let i=0;i<2;i++){let s=r-i,c=(r+1&2)===0?this.size-1-o:o;!this.types[c][s]&&n<e.length*8&&(this.modules[c][s]=ae(e[n>>>3],7-(n&7)),n++)}}}applyMask(e){if(e<0||e>7)throw new RangeError("Mask value out of range");for(let n=0;n<this.size;n++)for(let r=0;r<this.size;r++){let o;switch(e){case 0:o=(r+n)%2===0;break;case 1:o=n%2===0;break;case 2:o=r%3===0;break;case 3:o=(r+n)%3===0;break;case 4:o=(Math.floor(r/3)+Math.floor(n/2))%2===0;break;case 5:o=r*n%2+r*n%3===0;break;case 6:o=(r*n%2+r*n%3)%2===0;break;case 7:o=((r+n)%2+r*n%3)%2===0;break;default:throw new Error("Unreachable")}!this.types[n][r]&&o&&(this.modules[n][r]=!this.modules[n][r])}}getPenaltyScore(){let e=0;for(let i=0;i<this.size;i++){let s=!1,a=0,c=[0,0,0,0,0,0,0];for(let l=0;l<this.size;l++)this.modules[i][l]===s?(a++,a===5?e+=Vo:a>5&&e++):(this.finderPenaltyAddHistory(a,c),s||(e+=this.finderPenaltyCountPatterns(c)*Dt),s=this.modules[i][l],a=1);e+=this.finderPenaltyTerminateAndCount(s,a,c)*Dt}for(let i=0;i<this.size;i++){let s=!1,a=0,c=[0,0,0,0,0,0,0];for(let l=0;l<this.size;l++)this.modules[l][i]===s?(a++,a===5?e+=Vo:a>5&&e++):(this.finderPenaltyAddHistory(a,c),s||(e+=this.finderPenaltyCountPatterns(c)*Dt),s=this.modules[l][i],a=1);e+=this.finderPenaltyTerminateAndCount(s,a,c)*Dt}for(let i=0;i<this.size-1;i++)for(let s=0;s<this.size-1;s++){let a=this.modules[i][s];a===this.modules[i][s+1]&&a===this.modules[i+1][s]&&a===this.modules[i+1][s+1]&&(e+=wa)}let n=0;for(let i of this.modules)n=i.reduce((s,a)=>s+(a?1:0),n);let r=this.size*this.size,o=Math.ceil(Math.abs(n*20-r*10)/r)-1;return e+=o*xa,e}getAlignmentPatternPositions(){if(this.version===1)return[];{let e=Math.floor(this.version/7)+2,n=this.version===32?26:Math.ceil((this.version*4+4)/(e*2-2))*2,r=[6];for(let o=this.size-7;r.length<e;o-=n)r.splice(1,0,o);return r}}finderPenaltyCountPatterns(e){let n=e[1],r=n>0&&e[2]===n&&e[3]===n*3&&e[4]===n&&e[5]===n;return(r&&e[0]>=n*4&&e[6]>=n?1:0)+(r&&e[6]>=n*4&&e[0]>=n?1:0)}finderPenaltyTerminateAndCount(e,n,r){return e&&(this.finderPenaltyAddHistory(n,r),n=0),n+=this.size,this.finderPenaltyAddHistory(n,r),this.finderPenaltyCountPatterns(r)}finderPenaltyAddHistory(e,n){n[0]===0&&(e+=this.size),n.pop(),n.unshift(e)}};function ce(t,e,n){if(e<0||e>31||t>>>e)throw new RangeError("Value out of range");for(let r=e-1;r>=0;r--)n.push(t>>>r&1)}function ae(t,e){return(t>>>e&1)!==0}var nt=class{constructor(e,n,r){if(this.mode=e,this.numChars=n,this.bitData=r,n<0)throw new RangeError("Invalid argument");this.bitData=r.slice()}getData(){return this.bitData.slice()}},va=[1,10,12,14],Ea=[2,9,11,13],ka=[4,8,16,16];function Yo(t,e){return t[Math.floor((e+7)/17)+1]}function Xo(t){let e=[];for(let n of t)ce(n,8,e);return new nt(ka,t.length,e)}function Aa(t){if(!Jo(t))throw new RangeError("String contains non-numeric characters");let e=[];for(let n=0;n<t.length;){let r=Math.min(t.length-n,3);ce(Number.parseInt(t.substring(n,n+r),10),r*3+1,e),n+=r}return new nt(va,t.length,e)}function Sa(t){if(!Qo(t))throw new RangeError("String contains unencodable characters in alphanumeric mode");let e=[],n;for(n=0;n+2<=t.length;n+=2){let r=Yn.indexOf(t.charAt(n))*45;r+=Yn.indexOf(t.charAt(n+1)),ce(r,11,e)}return n<t.length&&ce(Yn.indexOf(t.charAt(n)),6,e),new nt(Ea,t.length,e)}function Ta(t){return t===""?[]:Jo(t)?[Aa(t)]:Qo(t)?[Sa(t)]:[Xo(La(t))]}function Jo(t){return ba.test(t)}function Qo(t){return ya.test(t)}function Ra(t,e){let n=0;for(let r of t){let o=Yo(r.mode,e);if(r.numChars>=1<<o)return Number.POSITIVE_INFINITY;n+=4+o+r.bitData.length}return n}function La(t){t=encodeURI(t);let e=[];for(let n=0;n<t.length;n++)t.charAt(n)!=="%"?e.push(t.charCodeAt(n)):(e.push(Number.parseInt(t.substring(n+1,n+3),16)),n+=2);return e}function Jn(t){if(t<er||t>tr)throw new RangeError("Version number out of range");let e=(16*t+128)*t+64;if(t>=2){let n=Math.floor(t/7)+2;e-=(25*n-10)*n-55,t>=7&&(e-=36)}return e}function $t(t,e){return Math.floor(Jn(t)/8)-Fo[e[0]][t]*Go[e[0]][t]}function Ca(t){if(t<1||t>255)throw new RangeError("Degree out of range");let e=[];for(let r=0;r<t-1;r++)e.push(0);e.push(1);let n=1;for(let r=0;r<t;r++){for(let o=0;o<e.length;o++)e[o]=Qn(e[o],n),o+1<e.length&&(e[o]^=e[o+1]);n=Qn(n,2)}return e}function Ba(t,e){let n=e.map(r=>0);for(let r of t){let o=r^n.shift();n.push(0),e.forEach((i,s)=>n[s]^=Qn(i,o))}return n}function Qn(t,e){if(t>>>8||e>>>8)throw new RangeError("Byte out of range");let n=0;for(let r=7;r>=0;r--)n=n<<1^(n>>>7)*285,n^=(e>>>r&1)*t;return n}function Na(t,e,n=1,r=40,o=-1,i=!0){if(!(er<=n&&n<=r&&r<=tr)||o<-1||o>7)throw new RangeError("Invalid value");let s,a;for(s=n;;s++){let u=$t(s,e)*8,f=Ra(t,s);if(f<=u){a=f;break}if(s>=r)throw new RangeError("Data too long")}for(let u of[Wo,jo,Ko])i&&a<=$t(s,u)*8&&(e=u);let c=[];for(let u of t){ce(u.mode[0],4,c),ce(u.numChars,Yo(u.mode,s),c);for(let f of u.getData())c.push(f)}let l=$t(s,e)*8;ce(0,Math.min(4,l-c.length),c),ce(0,(8-c.length%8)%8,c);for(let u=236;c.length<l;u^=253)ce(u,8,c);let d=Array.from({length:Math.ceil(c.length/8)},()=>0);return c.forEach((u,f)=>d[f>>>3]|=u<<7-(f&7)),new Xn(s,e,d,o)}function ei(t,e){let{ecc:n="L",boostEcc:r=!1,minVersion:o=1,maxVersion:i=40,maskPattern:s=-1,border:a=1}=e||{},c=typeof t=="string"?Ta(t):Array.isArray(t)?[Xo(t)]:void 0;if(!c)throw new Error(`uqr only supports encoding string and binary data, but got: ${typeof t}`);let l=Na(c,ga[n],o,i,s,r),d=Pa({version:l.version,maskPattern:l.mask,size:l.size,data:l.modules,types:l.types},a);return e?.invert&&(d.data=d.data.map(u=>u.map(f=>!f))),e?.onEncoded?.(d),d}function Pa(t,e=1){if(!e)return t;let{size:n}=t,r=n+e*2;t.size=r,t.data.forEach(i=>{for(let s=0;s<e;s++)i.unshift(!1),i.push(!1)});for(let i=0;i<e;i++)t.data.unshift(Array.from({length:r},s=>!1)),t.data.push(Array.from({length:r},s=>!1));let o=Ee.Border;t.types.forEach(i=>{for(let s=0;s<e;s++)i.unshift(o),i.push(o)});for(let i=0;i<e;i++)t.types.unshift(Array.from({length:r},s=>o)),t.types.push(Array.from({length:r},s=>o));return t}function ti(t){let{data:e,size:n}=ei(t,{border:2}),r=e.flatMap((a,c)=>a.map((l,d)=>l?`M${d} ${c}h1v1h-1z`:"")).join(""),o="http://www.w3.org/2000/svg",i=document.createElementNS(o,"svg");i.setAttribute("viewBox",`0 0 ${n} ${n}`),i.setAttribute("shape-rendering","crispEdges");let s=document.createElementNS(o,"path");return s.setAttribute("d",r),i.append(s),i}var ni="anyzap.wallet",Zt=class{#t=h("span",{class:"number"});#r=h("div",{class:"payee"});#e=h("div",{},this.#r,h("div",{class:"amount"},this.#t,h("small",{}," sats")));#n=h("div",{class:"qr",onclick:()=>this.#u()});#s=h("button",{type:"button",class:"secondary-button",onclick:()=>this.#u()});#i=h("button",{type:"button",class:"zap-button",onclick:()=>this.#g()});#l=h("option",{value:fn});#o=h("select",{name:"wallet"},this.#l);#c=h("a");#d=h("p",{class:"status",role:"status"});#a;#p;#h;#m;element=h("div",{class:"invoice-view"},this.#e,this.#n,this.#d,this.#i,h("div",{class:"pay-row"},this.#o,this.#c),this.#s);constructor(e,n,r){this.#a=e,this.#p=n,this.#h=r,this.#n.setAttribute("aria-hidden","true"),this.#i.textContent=e.browserWallet,this.#c.textContent=e.openWallet,this.#o.append(...pn.map(([i,s])=>h("option",{value:s},i))),this.#o.setAttribute("aria-label",e.wallet);let o=Ia(ni);pn.some(([,i])=>i===o)&&(this.#o.value=o),this.#o.addEventListener("change",()=>this.#f()),this.#c.addEventListener("click",()=>Ma(ni,this.#o.value)),this.#c.addEventListener("pointerenter",()=>this.#f()),this.#c.addEventListener("focus",()=>{this.#f(),this.#c.hidden&&this.#i.focus()})}show(e){this.#m=e;let n=e.msats/1e3;this.#t.textContent=Z(n),this.#e.className=["card due",...Le(n,this.#p)].join(" "),this.#r.textContent=this.#a.payTo(e.payee),this.#n.replaceChildren(ti(`lightning:${e.bolt11}`.toUpperCase())),this.#s.textContent=this.#a.copy,this.#d.textContent=this.#a.waiting,this.#f()}clear(){this.#m=void 0}#f(){let e=!!window.webln;this.#i.hidden=!e,this.#l.textContent=e?this.#a.otherWallet:this.#a.defaultWallet,this.#c.hidden=e&&this.#o.value===fn,this.#c.className=e?"secondary-button":"zap-button",this.#c.href=this.#o.value+(this.#m?.bolt11??"")}async#u(){if(this.#m){try{await navigator.clipboard.writeText(this.#m.bolt11),this.#s.textContent=this.#a.copied}catch{this.#s.textContent=this.#a.copyFailed}setTimeout(()=>this.#s.textContent=this.#a.copy,2e3)}}async#g(){let{webln:e}=window,n=this.#m;if(!(!e||!n)){this.#i.disabled=!0,this.#d.textContent=this.#a.waiting;try{if(await e.enable(),n!==this.#m)return;await e.sendPayment(n.bolt11),n===this.#m&&this.#h()}catch{n===this.#m&&(this.#d.textContent=this.#a.browserWalletFailed)}finally{this.#i.disabled=!1}}}};function Ia(t){try{return localStorage.getItem(t)}catch{return null}}function Ma(t,e){try{localStorage.setItem(t,e)}catch{}}var _a=/^(?:([\w.+-]+)@)?([\w_-]+(\.[\w_-]+)+)$/;var ri;try{ri=fetch}catch{}async function oi(t){let e=t.match(_a);if(!e)return null;let[,n="_",r]=e;try{let o=`https://${r}/.well-known/nostr.json?name=${n}`,i=await ri(o,{redirect:"manual"});if(i.status!==200)throw Error("Wrong response code");let s=await i.json(),a=s.names[n];return a?{pubkey:a,relays:s.relays?.[a]}:null}catch{return null}}var rt='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="%23b9bcc2" d="M0 0h48v48H0z"/><circle cx="24" cy="19" r="8" fill="%23fff"/><path d="M8 48c0-13 8-19 16-19s16 6 16 19z" fill="%23fff"/></svg>%0D%0A';function ue(t){let e=h("img",{class:"avatar",src:rt,alt:"",width:t,height:t,loading:"lazy",referrerPolicy:"no-referrer"});return e.addEventListener("error",()=>{e.src!==rt&&(e.src=rt)}),e}function he(t,e){t.src=Se(e)??rt}var $e=class{receipt;element;#t;#r;constructor(e,n){this.receipt=e,this.#t=n;let{sender:r,comment:o,msats:i,createdAt:s}=e,{text:a,language:c}=n,l=ue(44),d=r?Ha(ii(r),l):l,u=h(r?"a":"span",{class:"sender-name"}),f=h("span",{class:"sender-id"});r?(d.tabIndex=-1,d.setAttribute("aria-hidden","true"),Object.assign(u,{href:ii(r),target:"_blank",rel:"noopener noreferrer"}),this.#n(r,l,u,f)):u.textContent=a.anonymousSender;let p=new Date(s*1e3),m=h("time",{dateTime:p.toISOString(),title:p.toLocaleString()},lr(s,c));this.#r=h("span",{class:"unverified",title:a.unverifiedHint,hidden:!0},a.unverified),this.element=h("li",{class:"card"},h("div",{class:"card-top"},h("div",{class:"from"},d,h("div",{class:"sender"},u,h("div",{class:"sender-details"},m,this.#r,f))),h("div",{class:"amount"},h("span",{class:"number"},Z(Math.floor(i/1e3))),h("small",{}," sats"))),o?h("p",{class:"comment"},o):void 0,this.#e())}setVerified(e){this.#r.hidden=e!==!1,this.element.className=["card",...e?Le(this.receipt.msats/1e3,this.#t.amountColors):[],...e===!1?["is-unverified"]:[]].join(" ")}#e(){let{references:e,text:n}=this.#t,r=this.receipt.zappedAddress??this.receipt.zappedEventId;if(!e||!r)return;let o=h("span",{},n.openPost),i=h("a",{class:"reference",target:"_blank",rel:"noopener noreferrer"},qo(),o),s=({text:c,url:l})=>{i.href=l,o.textContent=c},a=_o(r);return a&&(i.href=a),e.watch(r,s),i}#n(e,n,r,o){let{profiles:i,relays:s,signal:a,text:c,checkNames:l}=this.#t;r.classList.add("skeleton"),r.textContent="...";let d=p=>{r.classList.remove("skeleton"),r.textContent=p??c.nameless,r.title=p??"",p||(o.textContent=ve(Re(e)))},u,f=i.watch(e,p=>{o.textContent="",d(p.name),he(n,p.picture);let{nip05:m}=p;u=m,l&&za(m,e).then(b=>{b&&m===u&&(o.textContent=b)})});a.addEventListener("abort",f),i.load(e,s).then(()=>{i.get(e)||d(void 0)})}},ii=t=>`https://njump.me/${Cr({pubkey:t})}`;function Ha(t,e){return h("a",{href:t,target:"_blank",rel:"noopener noreferrer"},e)}async function za(t,e){return t&&(await oi(t).catch(()=>null))?.pubkey===e?t.replace(/^_@/,"@"):void 0}var Ua="http://www.w3.org/2000/svg";function Ze(t,e,...n){let r=document.createElementNS(Ua,t);for(let[o,i]of Object.entries(e))r.setAttribute(o,i);return r.append(...n),r}var si=t=>Ze("circle",{cx:t,cy:"32",r:"2.5"});function qt(){return Ze("svg",{class:"waiting-bolt",viewBox:"11 8 45 54","aria-hidden":"true"},Ze("path",{class:"body",d:"M35 14 17 36h14l-3 20 22-26H35z"}),Ze("g",{class:"face"},Ze("g",{class:"eyes"},si("28"),si("39")),Ze("path",{class:"mouth",d:"M31.5 36.5q2 2 4 0"})))}function Vt({empty:[t,e]}){return[h("div",{},t),h("div",{class:"invitation"},e)]}var Wt=class{#t;#r=[];#e=h("li",{class:"list-end"});#n;#s;#i="";#l=!1;#o=!1;element=h("ul",{class:"cards dialog-list",tabIndex:0},this.#e);constructor(e){this.#t=e,this.element.setAttribute("aria-label",e.text.received),this.element.setAttribute("role","list"),this.#n=new IntersectionObserver(n=>{n.some(r=>r.isIntersecting)&&this.#d()},{root:this.element,rootMargin:"400px"}),e.signal.addEventListener("abort",()=>this.#n.disconnect())}start(){this.#d()}resume(){this.#l?this.#o=!0:this.#d()}add(e){let n=new $e(e,this.#t),r=this.#r.findIndex(({receipt:o})=>o.createdAt<e.createdAt);r===-1&&(r=this.#r.length),this.element.insertBefore(n.element,this.#r[r]?.element??this.#e),this.#r.splice(r,0,n),this.#c(n),this.#e.classList.contains("empty")&&this.#a("nothing")}setPayee(e){this.#s=e,this.#r.forEach(n=>this.#c(n))}#c(e){let n=this.#s;e.setVerified(n===void 0?void 0:n!==null&&Lt(e.receipt,n))}highlight(e){let n=this.#r.find(({receipt:{id:r}})=>r===e.id);n&&(n.element.classList.add("just-arrived"),n.element.scrollIntoView({block:"nearest"}))}async#d(){if(this.#l)return;this.#l=!0,this.#o=!1,this.#n.unobserve(this.#e),this.#a("loading");let e=await this.#t.feed.loadMore().catch(n=>(this.#i=be(n,this.#t.text),"failed"));if(this.#l=!1,!this.#t.signal.aborted){if(this.#o)return this.#d();e==="more"?this.#n.observe(this.#e):e==="unreachable"?this.#a("unreachable"):e==="failed"?this.#a("failed"):this.#a(this.#r.length===0?"empty":"nothing")}}#a(e){let{text:n}=this.#t;this.#e.className=`list-end ${e}`,this.#e.hidden=e==="nothing",this.element.classList.toggle("is-empty",e==="empty");let r={loading:[h("div",{class:"loading-spinner",role:"img",label:n.loading})],nothing:[],failed:[h("div",{role:"alert"},this.#i)],empty:[qt(),...Vt(n)],unreachable:[h("div",{role:"alert"},n.unreachable),h("button",{type:"button",class:"secondary-button",onclick:()=>{this.#d()}},n.retry)]};this.#e.replaceChildren(...r[e])}};var jt=class{#t;#r=h("span",{});input=h("input",{type:"text",name:"amount",inputMode:"numeric",autocomplete:"off",maxLength:14});element;constructor(e,n){this.#t=n;let{input:r}=this;r.setAttribute("aria-label",e),this.#r.setAttribute("aria-hidden","true"),this.element=h("label",{class:"sats"},h("span",{class:"typed"},this.#r,r),h("small",{},"sats")),r.addEventListener("input",o=>{o.isComposing||this.#e(),this.#n(),n()}),r.addEventListener("compositionend",()=>{this.#e(),this.#n(),n()})}get sats(){return ar(this.input.value)}set sats(e){this.input.value=Z(e),this.#n(),this.#t()}#e(){let{input:e}=this,{sats:n}=this;if(Number.isNaN(n))return;let r=(e.value.slice(e.selectionEnd??e.value.length).normalize("NFKC").match(/\d/g)??[]).length,o=Z(n);if(o===e.value)return;let i=o.length;for(let s=r;s>0&&i>0;i--)/\d/.test(o[i-1])&&s--;e.value=o,e.setSelectionRange(i,i)}#n(){this.#r.textContent=this.input.value,this.element.classList.toggle("is-long",this.input.value.length>7)}};var Da=8;function $a(t){let e=W.findIndex(o=>t<o);if(e===0)return 0;if(e===-1)return W.length-1;let[n,r]=[W[e-1],W[e]];return e-1+Math.log(t/n)/Math.log(r/n)}var Za=t=>t>=1e3?`${t/1e3}k`:String(t),Kt=class{#t;#r;#e;#n=h("span",{class:"knob"});element;constructor(e,n,r){this.#t=r,this.#r=n,this.#e=W.map(o=>{let i=h("input",{type:"radio",name:"scale",value:String(o),label:`${Z(o)} sats`});return i.addEventListener("change",()=>r(o)),i}),this.element=h("fieldset",{class:"scale"},h("legend",{class:"said"},e),...this.#e.map((o,i)=>h("label",{class:`stop ${this.#s(W[i])}`},o,h("span",{},Za(W[i])))),this.#n),this.#i()}show(e){this.#e.forEach((n,r)=>n.checked=W[r]===e),this.#n.hidden=!(e>0),!this.#n.hidden&&(this.#n.className=`knob ${this.#s(e)}`,this.#n.style.setProperty("--at",String($a(e))))}#s(e){return this.#r&&Ge.find(([n])=>e>=n)?.[1]||""}#i(){let{element:e}=this,n,r=!1;e.addEventListener("pointerdown",o=>{n=o.isPrimary&&o.button===0?o.clientX:void 0,r=!1}),e.addEventListener("pointermove",o=>{if(n===void 0||!o.isPrimary)return;if(o.buttons===0)return void(n=void 0);if(!r&&Math.abs(o.clientX-n)<Da)return;r=!0,e.setPointerCapture(o.pointerId);let{left:i,width:s}=e.getBoundingClientRect(),a=Math.floor((o.clientX-i)/s*W.length),c=W[Math.min(Math.max(a,0),W.length-1)];this.#e[W.indexOf(c)].checked||this.#t(c)});for(let o of["pointerup","pointercancel"])e.addEventListener(o,()=>{n=void 0,setTimeout(()=>r=!1)});e.addEventListener("click",o=>{r&&o.detail>0&&o.preventDefault()},{capture:!0})}};var qa=3e4,nr,Ft=class{#t;#r=ue(36);#e=h("b",{class:"sender-name",tabIndex:-1});#n=h("span",{class:"sender-hint"});#s=h("button",{type:"button",class:"show-me",onclick:()=>{this.#u()}});element;#i=!0;#l=!1;#o=!1;#c;#d;#a=!1;#p;#h;constructor(e){this.#t=e,this.element=h("div",{class:"you"},this.#r,h("div",{class:"sender"},this.#e,this.#n),this.#s),e.signal.addEventListener("abort",()=>this.#p?.()),this.#y()}update(e){let n=q()?.pubkey??nr,r=!!window.nostr?.getPublicKey;e===this.#i&&r===this.#l&&n===this.#d||(this.#i=e,this.#l=r,n!==this.#d&&this.#m(n),this.#y())}showExtension(e){nr=e,this.update(this.#i)}#m(e){let{profiles:n,relays:r,signal:o}=this.#t;this.#d=e,this.#p?.(),this.#p=void 0,!(!e||o.aborted)&&(this.#a=!0,this.#p=n.watch(e,()=>this.#y()),n.load(e,r).then(()=>{e===this.#d&&(this.#a=!1,this.#y())}))}get#f(){if(!(this.#i&&(this.#l||q())))return this.#d?"change":this.#l?"showName":"logIn"}async#u(){let e=this.#f;if(!(this.#o||!e)){this.#b(!0);try{await(e==="showName"?this.#g():this.#t.logIn()),this.#c=void 0}catch{this.#c=e}this.#b(!1),this.#y()}}async#g(){let e=async()=>{let r=await window.nostr.getPublicKey();if(!/^[0-9a-f]{64}$/.test(r))throw new Error("no public key");if(nr)return;let o=this.#s.getRootNode().activeElement===this.#s;this.showExtension(r),o&&this.#e.focus()},n=new Promise((r,o)=>setTimeout(o,qa));await Promise.race([e(),n])}#b(e){this.#o=e,this.#s.setAttribute("aria-disabled",String(e))}#y(){let{text:e,profiles:n}=this.#t,r=this.#i?void 0:this.#d,o=r?n.get(r):void 0,i=r!==void 0&&!o&&this.#a,s=this.#f,a=this.#i?e.anonymousSender:e.you;this.#e.textContent=i?"...":r?o?.name??e.nameless:a,this.#e.title=o?.name??"",this.#e.classList.toggle("skeleton",i),this.#n.textContent=r&&!o?.name?ve(Re(r)):s==="showName"?e.extensionAccount:e.preview;let c=s==="logIn";this.#n.hidden=c,this.element.classList.toggle("is-nobody",c),this.#s.hidden=!s;let l=s!==void 0&&s===this.#c;this.#s.textContent=s?l?e.retry:e[s]:"",s==="change"&&!l?this.#s.setAttribute("aria-label",e.changeAccount):this.#s.removeAttribute("aria-label"),o?.picture!==this.#h&&(this.#h=o?.picture,he(this.#r,o?.picture))}};var Gt=class{#t;#r;#e=ue(40);#n=h("a",{class:"recipient-name skeleton",target:"_blank",rel:"noopener noreferrer"},"...");#s=h("div",{class:"recipient-address"});recipient;#i;#l;#o=h("textarea",{class:"comment",name:"comment",rows:2,maxLength:300});#c;#d;#a=h("input",{type:"checkbox",name:"anonymous"});#p=h("label",{class:"check",hidden:!0},this.#a);#h=h("input",{type:"checkbox",name:"confirm"});#m=h("div",{class:"consent",hidden:!0});#f;#u=h("p",{class:"error",role:"alert"});#g=h("span");#b=h("button",{type:"submit",class:"zap-button wide",disabled:!0},De(),this.#g);#y=h("p",{hidden:!0});#T=h("p",{role:"status"});#L;#E=!1;#v;#C;#x=!1;#w;#A=!1;#S=!1;element;constructor(e){this.#t=e;let n=this.#r=e.text;this.recipient=h("div",{class:"recipient"},this.#e,h("div",{},h("small",{},n.sendTo),this.#n,this.#s)),this.#l=new jt(n.amount,()=>this.#k()),this.#d=new Kt(n.pickAmount,e.amountColors,r=>{this.#S=!0,this.#l.sats=r}),this.#o.placeholder=n.comment,this.#o.setAttribute("aria-label",n.comment),this.#i=new Ft({...e,logIn:()=>this.#P()}),this.#c=h("div",{class:"card draft"},h("div",{class:"card-top"},this.#i.element,this.#l.element),this.#o),this.#p.append(n.anonymous),this.#a.checked=e.anonymous,this.#a.addEventListener("change",()=>this.#k()),this.#h.addEventListener("change",()=>this.#k()),this.#o.addEventListener("input",()=>this.#I()),this.#f=h("div",{class:"fields"},this.#c,this.#d.element,this.#p,this.#m),this.element=h("form",{class:"send-view",noValidate:!0},e.about,this.#f,this.#u,this.#b,h("div",{class:"fine"},this.#y,this.#T)),this.element.addEventListener("input",()=>this.#S=!0),this.element.addEventListener("submit",r=>{r.preventDefault(),this.#R()}),this.#l.sats=hn,this.refresh()}async#R(){if(this.#b.disabled)return;let e=this.#B();e&&(this.#x=!0,this.#u.textContent="",this.#k(),await this.#t.onSubmit(e),this.#x=!1,this.#w=void 0,this.#k(),this.#u.textContent&&this.#b.focus())}async#P(){let e=q()?.pubkey;await this.#t.logIn();let n=q()?.pubkey;n&&n!==e&&!this.#x&&(this.#a.checked=!1),this.refresh(),this.#k()}refresh(){if(this.#x)return;let e=!!(q()??window.nostr);if(e===this.#A){this.#i.update(this.#N);return}this.#A=e,e&&this.#S&&(this.#a.checked=!0),this.#p.hidden=!e,this.#k()}showProgress(e){this.#w=e,this.#k()}showExtension(e){this.#i.showExtension(e)}reset(){this.#l.sats=hn,this.#o.value="",this.#o.style.height="",this.#S=!1}setRecipient(e){this.#C=e,this.#n.href=`https://njump.me/${e}`}setProfile(e){this.#n.classList.remove("skeleton"),this.#n.textContent=e.name??this.#r.nameless,this.#n.title=e.name??"",he(this.#e,e.picture)}setProvider(e){this.#v=e,this.#s.textContent=e?.label??"",e&&(this.#u.textContent=""),this.#k()}showSplit(e){this.#y.textContent=this.#r.split(e),this.#y.hidden=!1}awaitCheck(){this.#E=!0,this.#k()}setDoubt(e){let{doubts:n,confirmContact:r}=this.#r;if(this.#E=!1,e!==this.#L&&(this.#h.checked=!1),this.#L=e,this.#m.hidden=!e,e){let o=h("label",{class:"check"},this.#h,r);this.#m.replaceChildren(h("p",{},n[e]),o)}this.#k()}focus(){return window.matchMedia("(hover: hover) and (pointer: fine)").matches?(this.#l.input.select(),this.#l.input.focus(),!0):!1}showError(e){this.#n.classList.remove("skeleton"),this.#n.textContent==="..."&&(this.#n.textContent=this.#C?this.#r.nameless:""),!this.#v&&this.#C&&(this.#s.textContent=ve(this.#C)),this.#u.textContent=e}clearError(){this.#u.textContent=""}#B(){let{sats:e}=this.#l,{minMsats:n,maxMsats:r}=this.#v??{minMsats:1e3,maxMsats:1/0};if(!Number.isInteger(e)||!Number.isSafeInteger(e*1e3)||e<1){this.showError(this.#r.wholeSats);return}if(e*1e3<n||e*1e3>r){let o=Z(Math.ceil(n/1e3)),i=Z(Math.floor(r/1e3));this.showError(this.#r.range(o,i));return}return{msats:e*1e3,comment:this.#o.value.trim(),anonymous:this.#N}}get#N(){return!this.#A||this.#a.checked}#I(){this.#o.clientWidth!==0&&(this.#o.style.height="auto",this.#o.style.height=`${this.#o.scrollHeight}px`)}#k(){let{sats:e}=this.#l;this.#d.show(e),this.#c.className=["card draft",...Le(e,this.#t.amountColors)].join(" "),this.#I();let n=!this.#m.hidden&&!this.#h.checked;this.#b.disabled=this.#x||!this.#v||this.#E||n,this.#b.classList.toggle("busy",this.#x),this.#f.inert=this.#x;let{gettingInvoice:r,checkingRecipient:o,zapAmount:i,zap:s,publicNamed:a,publicAnonymous:c}=this.#r;this.#i.update(this.#N);let l=this.#N?c:a;this.#T.textContent!==l&&(this.#T.textContent=l);let d=e>0?i(Z(e)):s,u=this.#E&&this.#v!==void 0;this.#g.textContent=this.#x?this.#w??r:u?o:d}};var ke=class{#t=new AbortController;#r=h("div");#e;#n=h("button",{type:"button",class:"back-button"},$o());#s=h("button",{type:"button",class:"zap-button wide"},De());#i=h("h2",{id:"title"});#l=h("p",{class:"notice",role:"status"});#o;#c;#d;#a;#p;#h;#m;#f;#u;#g;#b;#y;#T;#L=0;#E;#v;constructor(e,{place:n=document.body,onReceipt:r}={}){let{client:o,profiles:i}=xe(),{signal:s}=this.#t,a=Tt(e.lang),c=this.#d=Me(a),l=e.theme??Ut(n),d=Lo();d.look={language:a,theme:l};let u=e.to?Ot(e.to):void 0,f=Mt(e.target),p=_t(e.target,u),m=K(e.relays??[]);this.#a=m.length>0?m:re,this.#p=Promise.resolve(this.#a);let b=e.amountColors??!0;this.#h=new _e(o,p,this.#a,x=>{this.#P(x),r?.(x)});let E=f.type==="profile"?new Ue(o,this.#a,s):void 0;this.#f=new Wt({feed:this.#h,profiles:i,relays:m,references:E,checkNames:!0,amountColors:b,text:c,language:a,signal:s}),this.#u=new Gt({text:c,anonymous:e.anonymous??!1,amountColors:b,profiles:i,relays:m,signal:s,about:this.#C(e.heading,f,u!==void 0),logIn:()=>d.open((this.#v=new AbortController).signal),onSubmit:x=>this.#R(x)}),u&&f.type==="relay"&&this.#u.awaitCheck(),this.#g=new Zt(c,b,()=>{this.#w("list"),this.#u.reset(),this.#A(c.sent),this.#B()}),this.#m=new ze({client:o,profiles:i,target:p,pubkey:u,relays:m,force:!0,signal:s,listener:{onPubkey:x=>this.#u.setRecipient(Re(x)),onProfile:x=>this.#u.setProfile(x),onProvider:(x,z)=>{this.#u.setProvider(x),this.#f.setPayee(x&&{pubkey:z,signer:x.nostrPubkey})},onRelayList:(x,z)=>{if(m.length>0)return;let fe=Pt(x);this.#p=wo(o,z,fe,s),this.#h.addRelays(fe)&&this.#f.resume(),E?.addRelays(we(x))},onSplit:x=>this.#u.showSplit(x),onDoubt:x=>this.#u.setDoubt(x),onError:x=>{this.#u.setProvider(void 0),this.#u.showError(be(x,c)),this.#f.setPayee(null)}}}),this.#o={list:h("div",{class:"view"},this.#f.element,h("div",{class:"footer"},this.#s)),send:h("div",{class:"view"},this.#u.element),invoice:h("div",{class:"view"},this.#g.element)};for(let x of Object.values(this.#o))x.tabIndex=-1;let O=c.titleTo(f.label);this.#c={list:{title:e.heading?.trim()||c.received,below:h("p",{class:"zapped"},ai(f))},send:{title:O,isHidden:!0,below:this.#u.recipient},invoice:{title:c.payment,below:h("p",{class:"zapped"},O)}},this.#e=this.#x(l,a),st(this.#e,e.color),this.#w(e.view??"list"),this.#y=setInterval(()=>this.#u.refresh(),300),s.addEventListener("abort",Br(()=>this.#u.refresh())),document.body.append(this.#r),this.#e.showModal(),this.#B(),this.#f.start(),this.#h.listen()}close(){this.#e.close()}#C(e,n,r){let o=e?.trim(),i=n.type==="profile"&&!r;if(!(!o&&i))return h("div",{class:"about"},o?h("strong",{},o):void 0,i?void 0:h("p",{class:"zapped"},ai(n,this.#d.titleTo(n.label))))}#x(e,n){let r=h("button",{type:"button",class:"close-button",label:this.#d.close},Do());this.#n.setAttribute("aria-label",this.#d.back),this.#s.append(this.#d.zap);let o=h("dialog",{class:`look dialog ${e}`,lang:n},h("header",{},this.#n,h("div",{class:"heading"},this.#i,...Object.values(this.#c).map(({below:l})=>l)),r),this.#l,...Object.values(this.#o));o.setAttribute("aria-labelledby","title"),this.#r.attachShadow({mode:"open"}).append(h("style",{},Ht+zt+Oo),o);let{signal:i}=this.#t;r.addEventListener("click",()=>this.close()),this.#n.addEventListener("click",()=>{this.#L++,this.#E?.abort(),this.#v?.abort(),this.#w(this.#o.invoice.hidden?"list":"send"),this.#B()}),this.#s.addEventListener("click",()=>{this.#m.retry()&&this.#u.clearError(),this.#w("send"),this.#B()});let s=performance.now(),a=!1;o.addEventListener("pointerdown",l=>{a=l.target===o&&performance.now()-s>500}),o.addEventListener("click",l=>{l.target===o&&a&&this.close()}),o.addEventListener("close",()=>this.#N()),window.addEventListener("popstate",()=>this.close(),{signal:i});let c=0;return document.addEventListener("visibilitychange",()=>{document.visibilityState==="hidden"?c=Date.now():this.#h.listen({reconnect:Date.now()-c>3e3})},{signal:i}),o}#w(e){for(let[o,i]of Object.entries(this.#o))i.hidden=o!==e;for(let[o,{below:i}]of Object.entries(this.#c))i.hidden=o!==e;let{title:n,isHidden:r}=this.#c[e];this.#i.textContent=n,this.#i.className=`dialog-title${r?" said":""}`,this.#e.classList.toggle("is-list",e==="list"),this.#n.hidden=e==="list",e!=="list"&&this.#A(""),e!=="invoice"&&this.#g.clear()}#A(e){this.#l.textContent=e}#S(e){this.#b=e,clearInterval(this.#T),this.#h.expectFrom(e?.recipient),e&&(this.#T=setInterval(()=>this.#h.listen(),1e4))}async#R({msats:e,comment:n,anonymous:r}){let o=++this.#L;this.#v?.abort();let i=q(),s=()=>o!==this.#L||this.#t.signal.aborted;try{let{target:a,pubkey:c,provider:l}=await this.#m.settled(),d=await this.#p;if(s())return;let u=po({target:a,recipient:c,kind:this.#m.event?.kind??a.kind,msats:e,comment:n,relays:d,lnurl:l.lnurl});if(!r&&q()?.pubkey!==i?.pubkey)throw new N("notSigned");let f;if(r)f=mo(u);else{this.#u.showProgress(i?.waiting());let{signal:m}=this.#E=new AbortController,b=new Promise(E=>m.addEventListener("abort",()=>E(void 0)));f=await Promise.race([go(u,i,m),b]),f&&!i&&this.#u.showExtension(f.pubkey)}if(!f||s())return;this.#u.showProgress(void 0);let p=await ho(l,f,e);if(s())return;this.#S({bolt11:p.toLowerCase(),providerKey:l.nostrPubkey,recipient:c}),this.#w("invoice"),this.#g.show({bolt11:p,msats:e,payee:l.label}),this.#B()}catch(a){s()||this.#u.showError(be(a,this.#d))}}#P(e){this.#f.add(e);let n=this.#b;!n||e.invoice!==n.bolt11||e.signer!==n.providerKey||(this.#S(void 0),this.#w("list"),this.#u.reset(),this.#A(this.#d.arrived),this.#f.highlight(e),this.#B())}#B(){!this.#o.send.hidden&&this.#u.focus()||(this.#o.list.hidden?Object.values(this.#o).find(e=>!e.hidden)?.focus():this.#f.element.focus())}#N(){clearInterval(this.#T),clearInterval(this.#y),this.#g.clear(),this.#t.abort(),this.#E?.abort(),this.#v?.abort(),this.#h.close(),this.#r.remove()}};function ai({label:t,link:e},n=t){return h("a",{href:e,target:"_blank",rel:"noopener noreferrer",title:t},n)}var ci=`/* The widget in somebody else's page. It takes that page's font and text color. */\r
\r
:host {\r
  display: block;\r
}\r
\r
:host([hidden]) {\r
  display: none !important;\r
}\r
\r
.look {\r
  font-size: 15px;\r
  font-style: normal;\r
  font-weight: 400;\r
  line-height: 1.4;\r
  letter-spacing: normal;\r
  text-align: start;\r
  text-indent: 0;\r
  text-shadow: none;\r
  text-transform: none;\r
  white-space: normal;\r
  word-break: normal;\r
\r
  /* The page named its look itself, so its text color may not fit. */\r
  &.is-named {\r
    color: #0f0f0f;\r
\r
    &.dark {\r
      color: #f1f1f2;\r
    }\r
  }\r
}\r
\r
.theme-sensor {\r
  position: absolute;\r
  transition: color 1ms;\r
}\r
\r
/* The list */\r
\r
.list-head {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  justify-content: space-between;\r
  gap: 8px 12px;\r
  margin-bottom: 12px;\r
  overflow-wrap: anywhere;\r
\r
  & strong {\r
    font-size: 18px;\r
    font-weight: 900;\r
  }\r
}\r
\r
/* As high as two cards, so that the page doesn't move if there is nothing to show after all. */\r
.waiting,\r
.message,\r
.empty {\r
  height: 110px;\r
}\r
\r
.waiting {\r
  display: grid;\r
  gap: 6px;\r
\r
  & span {\r
    border-radius: 6px;\r
    background: var(--plain);\r
    animation: skeleton 1.6s ease-in-out infinite alternate;\r
  }\r
}\r
\r
.message,\r
.empty {\r
  display: flex;\r
  flex-wrap: wrap;\r
  align-items: center;\r
  justify-content: center;\r
  gap: 8px 20px;\r
  height: auto;\r
  min-height: 110px;\r
  padding: 12px 16px;\r
  border-radius: 6px;\r
  background: var(--plain);\r
  font-weight: 700;\r
  text-align: center;\r
  overflow-wrap: anywhere;\r
}\r
\r
.empty {\r
  & .waiting-bolt {\r
    /* Somebody may be reading next to it, so it rests after a while. */\r
    --loops: 3;\r
\r
    width: 42px;\r
  }\r
\r
  & .invitation {\r
    font-size: 14px;\r
    font-weight: 400;\r
    opacity: 0.75;\r
  }\r
}\r
\r
.list-foot {\r
  display: flex;\r
  flex-direction: column;\r
  align-items: center;\r
  text-align: center;\r
\r
  & > * {\r
    margin-top: 6px;\r
  }\r
}\r
\r
.more {\r
  display: inline-flex;\r
  align-items: center;\r
  justify-content: center;\r
  gap: 7px;\r
  min-height: 44px;\r
  padding: 8px 20px;\r
  border-radius: 6px;\r
  font-size: 14px;\r
  font-weight: 700;\r
\r
  &:hover {\r
    background: var(--plain);\r
  }\r
\r
  &.quiet {\r
    font-weight: 400;\r
    text-decoration: underline;\r
  }\r
\r
  &[aria-disabled="true"] {\r
    opacity: 0.65;\r
    cursor: progress;\r
  }\r
}\r
\r
/* One row */\r
\r
.row {\r
  display: flex;\r
  align-items: center;\r
  gap: 8px;\r
\r
  & .zap-button {\r
    flex-shrink: 0;\r
    min-height: 34px;\r
    padding: 6px 12px 6px 9px;\r
    border-radius: 5px;\r
    font-size: 14px;\r
  }\r
}\r
\r
/* What doesn't fit wraps to a second line, which is cut off. So the row never pushes the page down. */\r
.supporters {\r
  display: flex;\r
  flex-wrap: wrap;\r
  gap: 5px;\r
  min-width: 0;\r
  height: 34px;\r
  padding: 0;\r
  border-radius: 5px;\r
  overflow: hidden;\r
  text-align: start;\r
}\r
\r
.chip {\r
  display: inline-flex;\r
  align-items: center;\r
  gap: 6px;\r
  height: 34px;\r
  padding: 0 9px 0 5px;\r
  border-radius: 5px;\r
  background: var(--top, var(--plain));\r
  color: var(--on-top, inherit);\r
  font-size: 14px;\r
  font-weight: 800;\r
  white-space: nowrap;\r
\r
  & .avatar {\r
    width: 24px;\r
    height: 24px;\r
  }\r
}\r
`;var Yt=class{#t;#r=new Map;#e=h("ul",{class:"cards",hidden:!0});#n=h("div",{class:"waiting"},h("span"),h("span"));#s=h("p",{hidden:!0});#i=h("span");#l=Zo();#o=h("button",{type:"button",class:"more",hidden:!0,onclick:()=>this.#m()},this.#i,this.#l);#c;#d=h("p",{class:"said",role:"status"});element;#a=5;#p;#h;constructor(e){this.#t=e;let{text:n}=e.card;this.#e.setAttribute("aria-label",n.received),this.#e.setAttribute("role","list"),this.#c=h("button",{type:"button",class:"more quiet",hidden:!0,onclick:()=>e.onOpen()},n.openUnverified),this.element=h("div",{},this.#e,this.#n,h("div",{class:"list-foot"},this.#s,this.#o,this.#c),this.#d)}get limit(){return this.#a}update(e){this.#p=e;let{text:n}=this.#t.card,{verified:r,hasUnverified:o,state:i,failure:s}=e,a=r.slice(0,this.#a);this.#f(a);let c=i==="unreachable"||i==="failed",l=i==="unreachable"?n.unreachable:i==="failed"?s:"";this.#e.hidden=a.length===0,this.#n.hidden=a.length>0,i==="loading"?(this.#n.className="waiting",this.#n.replaceChildren(h("span"),h("span"))):a.length>0?this.#n.replaceChildren():c||o?(this.#n.className="message",this.#n.replaceChildren(c?l:n.noneVerified)):this.#n.className!=="empty"&&(this.#n.className="empty",this.#n.replaceChildren(qt(),h("div",{},...Vt(n)))),this.#s.hidden=!c||a.length===0,this.#s.textContent=this.#s.hidden?"":l;let d=i==="loading",u=this.#o.matches(":focus"),f=i==="unreachable";if(d||(this.#o.hidden=!(f||i==="more"||r.length>a.length)),this.#o.setAttribute("aria-disabled",String(d)),this.#i.textContent=d?n.loading:f?n.retry:n.more,this.#l.toggleAttribute("hidden",d||f),this.#c.hidden=!o||!this.#o.hidden&&a.length>0,d||this.#h===void 0)return;let p=this.#e.children[this.#h];this.#h=void 0,this.#d.textContent=n.showing(a.length),u&&this.#o.hidden&&(p?.querySelector("a")??this.#c).focus()}#m(){let e=this.#p;if(!e||e.state==="loading")return;this.#h=this.#e.childElementCount;let{verified:n,state:r}=e;if(r==="unreachable")return this.#t.onMore();this.#a=Math.min(this.#a,n.length)+10,n.length>this.#a||r==="end"?this.update(e):this.#t.onMore()}#f(e){let n=e.map(r=>this.#r.get(r.id)??this.#u(r));for(let[r,{element:o}]of n.entries()){let i=this.#e.children[r];i!==o&&this.#e.insertBefore(o,i??null)}for(;this.#e.childElementCount>n.length;)this.#e.lastElementChild.remove()}#u(e){let n=new $e(e,this.#t.card);return n.setVerified(!0),this.#r.set(e.id,n),n}};var Xt=class{limit=10;element;#t;#r=new Map;constructor(e,n){this.#t=e,this.element=h("button",{type:"button",class:"supporters",hidden:!0,onclick:n})}update({verified:e}){this.element.replaceChildren(...e.slice(0,this.limit).map(n=>this.#e(n)),h("span",{class:"said"},this.#t.text.openList)),this.element.hidden=e.length===0}#e({id:e,sender:n,msats:r}){let o=this.#r.get(e);if(o)return o;let{profiles:i,relays:s,amountColors:a,text:c,signal:l}=this.#t,d=ue(24),u=a&&Ge.find(([m])=>r/1e3>=m)?.[1],f=h("span",{class:`chip ${u||""}`},d,cr(r),h("span",{class:"said"}," sats")),p=m=>{d.alt=m,f.title=m};if(p(n?c.nameless:c.anonymousSender),n){let m=i.watch(n,b=>{p(b.name??c.nameless),he(d,b.picture)});l.addEventListener("abort",m),i.load(n,s)}return this.#r.set(e,f),f}};function li(){customElements.get(Ve)||customElements.define(Ve,class extends HTMLElement{static observedAttributes=dr;#t;#r=!1;connectedCallback(){this.#e()}open(t){return this.#r&&this.#n(),this.#t?.open(t)}disconnectedCallback(){this.#e()}attributeChangedCallback(){this.#e()}#e(){this.#r||(this.#r=!0,queueMicrotask(()=>{this.#r&&this.#n()}))}#n(){if(this.#r=!1,this.#t?.close(),this.#t=void 0,!!this.isConnected)try{let t=this.shadowRoot??this.attachShadow({mode:"open"});this.#t=new rr(this,t,at(this))}catch(t){console.error("[anyzap]",t)}}})}var rr=class{#t;#r;#e;#n;#s=new AbortController;#i;#l;#o;#c;#d;#a=[];#p;#h=()=>{};#m=new Promise(e=>this.#h=e);#f="loading";#u="";#g=!1;#b;#y=!1;constructor(e,n,r){this.#t=e,this.#r=r,this.#e=Tt(r.lang);let o=this.#n=Me(this.#e);this.#o=K(r.relays??[]),this.#l=this.#o.length>0?this.#o:re;let i=e.getAttribute("show"),s=i==="row",a=this.#L(s?o.zapShort:o.zap,i==="button"?r.view:"send"),c=()=>{this.open("list")},l=h("div",{lang:this.#e});i==="button"?l.append(a):s?(this.#i=new Xt(this.#E(),c),l.append(h("div",{class:"row"},this.#i.element,a))):(this.#i=new Yt({card:this.#E(),onMore:()=>{this.#w()},onOpen:c}),l.append(h("div",{class:"list-head"},h("strong",{},o.received),a),this.#i.element));let d=()=>l.className=`look ${this.#T}${r.theme?" is-named":""}`;d(),l.append(zo(d)),st(l,r.color),n.replaceChildren(h("style",{},Ht+zt+ci),l),this.#i&&this.#v()}close(){this.#s.abort()}open(e=this.#r.view){return new ke({...this.#r,view:e},{place:this.#t,onReceipt:n=>this.#A(n)})}get#T(){return this.#r.theme??Ut(this.#t)}#L(e,n){let r=h("slot"),o=h("span",{},e),i=De(),s=()=>{let a=this.#t.textContent?.trim();o.hidden=!!a,i.toggleAttribute("hidden",!!a?.includes("\u26A1"))};return r.addEventListener("slotchange",s),s(),h("button",{type:"button",class:"zap-button",onclick:()=>{this.open(n)}},i,o,r)}#E(){let{client:e,profiles:n}=xe(),{signal:r}=this.#s;return Mt(this.#r.target).type==="profile"&&(this.#c=new Ue(e,this.#l,r)),{profiles:n,relays:this.#o,references:this.#c,checkNames:!1,amountColors:this.#r.amountColors??!0,text:this.#n,language:this.#e,signal:r}}#v(){let e=new IntersectionObserver(n=>{n.some(r=>r.isIntersecting)&&(e.disconnect(),this.#C())},{rootMargin:"200px"});e.observe(this.#t),this.#s.signal.addEventListener("abort",()=>e.disconnect())}#C(){let{client:e,profiles:n}=xe(),{signal:r}=this.#s,{target:o,to:i}=this.#r,s=i?Ot(i):void 0,a=_t(o,s),c=this.#d=new _e(e,a,this.#l,l=>this.#A(l));r.addEventListener("abort",()=>c.close()),new ze({client:e,profiles:n,target:a,pubkey:s,relays:this.#o,force:!1,signal:r,listener:{onProvider:(l,d)=>{l&&this.#x({pubkey:d,signer:l.nostrPubkey})},onRelayList:l=>{this.#o.length>0||(this.#c?.addRelays(we(l)),c.addRelays(Pt(l))&&(this.#f==="loading"?this.#y=!0:this.#w()))},onError:()=>this.#x(null)}}),this.#w()}#x(e){this.#p=e,this.#h(),this.#R()}async#w(){let e=this.#d,{signal:n}=this.#s;if(!e)return;this.#f="loading",this.#R();let r="more";for(let o=0;o<3&&this.#S.length<=this.#i.limit;o++){if(this.#y=!1,r=await e.loadMore().catch(i=>(this.#u=be(i,this.#n),"failed")),this.#a.length>0&&await this.#m,n.aborted)return;if(!this.#y&&(r!=="more"||!this.#p))break}this.#f=r==="end"&&this.#y?"more":r,this.#g=!0,this.#R()}#A(e){this.#s.signal.aborted||this.#a.some(({id:n})=>n===e.id)||(this.#a.push(e),this.#a.sort((n,r)=>r.createdAt-n.createdAt),this.#R())}get#S(){let e=this.#p;return e?this.#a.filter(n=>Lt(n,e)):[]}#R(){let e=this.#S;if(!this.#g){if(e.length===0||this.#b)return;this.#b=setTimeout(()=>{this.#g=!0,this.#R()},1500),this.#s.signal.addEventListener("abort",()=>clearTimeout(this.#b));return}this.#i?.update({verified:e,hasUnverified:this.#p!==void 0&&e.length<this.#a.length,state:this.#f,failure:this.#u})}};var di=Symbol.for("anyzap");function yh(t){return new ke(t)}function ec(t){let e=t.composedPath().find(n=>n instanceof Element&&ur(n));if(e)try{new ke(at(e),{place:e.parentElement??document.body}),t.preventDefault()}catch(n){console.error("[anyzap]",n)}}function tc(){if(typeof document>"u")return;let t=document;t[di]||(t[di]=!0,document.addEventListener("click",ec,{capture:!0}),li())}tc();export{yh as openZapDialog};
