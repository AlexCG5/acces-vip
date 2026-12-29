"use strict";
/* Comparteix l'assistència entre dispositius a través d'una Firebase Realtime Database.
   Cada marca és una entrada {i,v,t}: i = "s|zona|fila|seient" (ha vingut) o "d|zona|fila|seient" (empresa desada,
   identificada pel primer seient), v = 0 o 1, t = hora de la marca. Guanya la més recent.
   L'entrada "r|" diu quan s'ha reiniciat el partit: les marques anteriors no compten.
   Al servidor només hi arriba l'entrada xifrada, sota un nom opac. No hi va mai cap nom d'empresa. */
const Comparteix = (() => {
 const ESPERA = 5000, SILENCI = 45000; // Firebase envia un senyal cada 30 s: si calla més, es torna a connectar.
 const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
 const b64 = u => btoa(String.fromCharCode(...u)), deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

 /* ---------- Canal de Firebase (API REST) ---------- */
 function firebase() {
  const te = new TextEncoder(), td = new TextDecoder();
  const adreca = (id, h = "") => { const [u, q] = XARXA.url.replace(/\/+(\?|$)/, "$1").split("?"); return `${u}/${XARXA.cami}/${id}${h}.json${q ? "?" + q : ""}`; };
  const claus = (async () => {
   const deriva = async nom => crypto.subtle.digest("SHA-256", new Uint8Array([...bytes(XARXA.clau), ...te.encode(nom)]));
   return {aes: await crypto.subtle.importKey("raw", await deriva("xifra"), "AES-GCM", false, ["encrypt", "decrypt"]),
    mac: await crypto.subtle.importKey("raw", await deriva("noms"), {name: "HMAC", hash: "SHA-256"}, false, ["sign"])};
  })();
  const nom = async (id, i) => [...new Uint8Array(await crypto.subtle.sign("HMAC", (await claus).mac, te.encode(id + "|" + i)))].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
  async function xifra(id, e) {
   const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({name: "AES-GCM", iv, additionalData: te.encode(id)}, (await claus).aes, te.encode(JSON.stringify(e)));
   return b64(new Uint8Array([...iv, ...new Uint8Array(c)]));
  }
  // El que no es pot desxifrar no és nostre: s'ignora.
  async function desxifra(id, t) {
   try { const u = deB64(t); return JSON.parse(td.decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: u.slice(0, 12), additionalData: te.encode(id)}, (await claus).aes, u.slice(12)))); } catch (e) { return null; }
  }
  const totes = async (id, o) => (await Promise.all(Object.values(o || {}).map(t => desxifra(id, t)))).filter(Boolean);
  async function demana(url, opcions) { const r = await fetch(url, {cache: "no-store", ...opcions}); if (!r.ok) throw Error("Firebase " + r.status); return r.json(); }
  return {
   // La versió publicada: {codi, nom, apk?}. La fitxa i l'APK van xifrats amb la mateixa clau (eines/publica.js).
   versio: async () => { const t = await demana(adreca("app", "/versio")); return t && desxifra("app", t); },
   apk: async () => (await desxifra("apk", await demana(adreca("app", "/apk"))) || {}).apk,
   quins: async () => Object.keys(await demana(adreca("").replace("/.json", ".json") + (XARXA.url.includes("?") ? "&" : "?") + "shallow=true") || {}),
   llegeix: async id => totes(id, await demana(adreca(id))),
   async envia(id, entrades) {
    const cos = {}; for (const e of entrades) cos[await nom(id, e.i)] = await xifra(id, e);
    await demana(adreca(id), {method: "PATCH", body: JSON.stringify(cos)});
   },
   obre(id, rep, connectat) {
    let es, vigila, torna, tancat = false;
    const viu = () => { clearTimeout(vigila); vigila = setTimeout(cau, SILENCI); };
    const cau = () => { if (tancat) return; es.close(); clearTimeout(vigila); connectat(false); clearTimeout(torna); torna = setTimeout(connecta, ESPERA); };
    const arriba = async ev => {
     viu(); const {path, data} = JSON.parse(ev.data);
     const e = await totes(id, path === "/" ? data : {x: data});
     if (!tancat) { rep(e); if (ev.type === "put" && path === "/") connectat(true); }
    };
    function connecta() {
     es = new EventSource(adreca(id)); viu();
     es.addEventListener("put", arriba); es.addEventListener("patch", arriba); es.addEventListener("keep-alive", viu);
     es.addEventListener("cancel", cau); es.onerror = cau;
    }
    connecta();
    return () => { tancat = true; es.close(); clearTimeout(vigila); clearTimeout(torna); };
   }
  };
 }

 const canal = window.CanalProva || (XARXA.url ? firebase() : null);
 let seguit = null, tanca = null, alDia = false, avisat = () => {}, canviat = () => {}, retard = 0, tornaAEnviar = 0, enviant = false;
 const pendents = new Set(); // partits amb marques per enviar
 const desaA = id => desaLocal(CLAU_A + id, assistDe(id));
 const camp = (a, i) => i[0] === "s" ? a.vinguts : a.desats, reinici = "r|";
 const ara = (a, i) => Math.max(Date.now(), (a.t[i] || 0) + 1, (a.t[reinici] || 0) + 1);

 // Les marques fetes abans de poder compartir no tenen hora: s'envien com les més antigues.
 function completa(id) {
  const a = assistDe(id);
  for (const [lletra, o] of [["s|", a.vinguts], ["d|", a.desats]]) for (const k in o) if (!a.t[lletra + k]) { a.t[lletra + k] = 1; a.pend[lletra + k] = 1; }
  if (Object.keys(a.pend).length) pendents.add(id);
 }
 function rep(id, entrades) {
  const a = assistDe(id); let n = 0;
  // Dos dispositius poden escriure el mateix alhora i que al servidor hi quedi la marca vella: qui té la nova la torna a enviar.
  for (const {i, t} of entrades) if (/^[sd]\|/.test(i) || i === reinici) if (t < a.t[i] && !a.pend[i] && !(a.t[i] < a.t[reinici])) { a.pend[i] = 1; pendents.add(id); clearTimeout(retard); retard = setTimeout(envia, 150); }
  for (const {i, t} of entrades) if (i === reinici && t > (a.t[i] || 0)) {
   for (const j in a.t) if (j !== reinici && a.t[j] < t) { delete camp(a, j)[j.slice(2)]; delete a.pend[j]; }
   a.t[i] = t; delete a.pend[i]; n++;
  }
  for (const {i, v, t} of entrades) {
   if (!/^[sd]\|/.test(i) || !(t > Math.max(a.t[i] || 0, a.t[reinici] || 0))) continue;
   const o = camp(a, i), k = i.slice(2); if (v) o[k] = 1; else delete o[k];
   a.t[i] = t; delete a.pend[i]; n++;
  }
  if (n) { desaA(id); canviat(id); }
 }
 async function envia() {
  if (enviant || !canal) return; enviant = true; clearTimeout(tornaAEnviar);
  try {
   for (const id of [...pendents]) {
    const a = assistDe(id);
    // Després d'un tall, primer es mira què han marcat els altres, per no trepitjar-ho.
    if (!(alDia && seguit === id)) rep(id, await canal.llegeix(id));
    const e = Object.keys(a.pend).map(i => ({i, v: i === reinici || camp(a, i)[i.slice(2)] ? 1 : 0, t: a.t[i]}));
    if (e.length) await canal.envia(id, e);
    for (const {i, t} of e) if (a.t[i] === t) delete a.pend[i];
    desaA(id); if (!Object.keys(a.pend).length) pendents.delete(id);
   }
     enviant = false; if (pendents.size) { clearTimeout(retard); retard = setTimeout(envia, 0); }
  } catch (err) { enviant = false; tornaAEnviar = setTimeout(envia, ESPERA); }
  avisat();
 }
 return {
  actiu: !!canal,
  get connectat() { return alDia; },
  get pendents() { return pendents.size > 0; },
  engega(ids, alCanviar, alConnectar) { canviat = alCanviar; avisat = alConnectar; if (!canal) return; for (const id of ids) completa(id); if (pendents.size) envia(); },
  // Apunta l'hora d'una marca feta aquí. Qui la crida ja desa l'assistència.
  anota(id, i) {
   if (!canal) return; const a = assistDe(id);
   a.t[i] = ara(a, i); a.pend[i] = 1; pendents.add(id);
   clearTimeout(retard); retard = setTimeout(envia, 150);
  },
  // Es buida tot el partit. També s'envien una a una les marques que hi havia, per a la versió 1.2, que no coneix "r|".
  reinicia(id, abans) {
   if (!canal) return;
   for (const k in abans.vinguts) this.anota(id, "s|" + k);
   for (const k in abans.desats) this.anota(id, "d|" + k);
   const a = assistDe(id); a.t[reinici] = Math.max(Date.now(), ...Object.values(a.t).map(t => t + 1)); this.anota(id, reinici);
  },
  // Baixa l'assistència dels partits que no se segueixen. Torna false si no ha pogut.
  async posaAlDia(ids) {
   if (!canal) return true;
   try { const hi = await canal.quins(); await Promise.all(ids.filter(id => id !== seguit && hi.includes(id)).map(async id => rep(id, await canal.llegeix(id)))); return true; } catch (e) { return false; }
  },
  // Torna la fitxa de la versió publicada si és més nova que la instal·lada.
  async versioNova(instal) { try { const v = canal && canal.versio && await canal.versio(); return v && v.codi > instal ? v : null; } catch (e) { return null; } },
  apk: () => canal.apk(),
  segueix(id) {
   if (!canal || seguit === id) return; if (tanca) tanca();
   seguit = id; alDia = false; tanca = null; avisat(); if (!id) return;
   tanca = canal.obre(id, e => rep(id, e), be => { alDia = be; avisat(); if (be) envia(); });
  }
 };
})();
