"use strict";
/* Arrencada de la versió per a iPhone i iPad, que s'obre des d'un enllaç.
   Els noms i la clau de la base de dades són a dades.bin, xifrats. La clau que ho obre va a l'enllaç, darrere del #:
   el navegador no l'envia mai al servidor. Qui obri la web sense l'enllaç sencer no veu res. */
(async () => {
 const CAIXA = "hostesses.enllac", valida = t => (/#k=([\w-]{43})\s*$/.exec(t || "") || [])[1];
 const bytes = t => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "="), c => c.charCodeAt(0));
 const guardada = () => { try { return localStorage.getItem(CAIXA); } catch (e) { return null; } };
 const xifrat = async () => { const r = await fetch("dades.bin"); if (!r.ok) throw Error("dades " + r.status); return new Uint8Array(await r.arrayBuffer()); };
 async function obre(clau, b) {
  const k = await crypto.subtle.importKey("raw", bytes(clau), "AES-GCM", false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.subarray(0, 12)}, k, b.subarray(12))));
 }
 function engega(d, clau) {
  try { localStorage.setItem(CAIXA, clau); } catch (e) {}
  // L'adreça conserva la clau: és la que l'iPhone desa en posar l'app a la pantalla d'inici.
  if (valida(location.hash) !== clau) history.replaceState(null, "", "#k=" + clau);
  window.EMPRESES = d.empreses; window.XARXA = d.xarxa;
  for (const f of ["partits.js", "magatzem.js", "compartir.js", "app.js"]) { const s = document.createElement("script"); s.src = f; s.async = false; if (f === "app.js") s.onload = consell; document.body.append(s); }
 }
 function consell() {
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return;
  if (navigator.standalone || sessionStorage.getItem("consell")) return;
  const d = document.createElement("dialog"); d.id = "consell";
  d.innerHTML = "<h2>Posa l'app a la pantalla d'inici</h2><ol><li>Toca el botó <b>Comparteix</b> del Safari (un quadrat amb una fletxa). Si no el veus, toca primer els tres punts.</li><li>Tria <b>Afegeix a la pantalla d'inici</b>.</li><li>Obre-la sempre des de la icona nova.</li></ol><div class=\"botons\"><button class=\"principal\">Entesos</button></div>";
  d.querySelector("button").addEventListener("click", () => d.close());
  d.addEventListener("close", () => { sessionStorage.setItem("consell", "1"); d.remove(); }); document.body.append(d); d.showModal();
 }
 function demana(text) {
  document.getElementById("inici").remove(); document.getElementById("porta")?.remove();
  const m = document.createElement("main"); m.id = "porta";
  m.innerHTML = "<img src=\"logo.webp\" alt=\"\"><h1>Acces VIP FLL</h1><p></p><input aria-label=\"Enllaç de l'app\" placeholder=\"Enganxa aquí l'enllaç\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\"><button class=\"principal\">Obre</button>";
  m.querySelector("p").textContent = text;
  m.querySelector("button").addEventListener("click", () => { const c = valida(m.querySelector("input").value); if (!c) { m.querySelector("p").textContent = "Aquest enllaç no és sencer. Copia'l tot, tal com te l'han passat."; return; } location.hash = "k=" + c; location.reload(); });
  document.body.append(m);
 }
 if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
 const claus = [...new Set([valida(location.hash), guardada()].filter(Boolean))];
 if (!claus.length) return demana("Obre l'app amb l'enllaç que t'ha passat el club, o enganxa'l aquí.");
 let b; try { b = await xifrat(); } catch (e) { return demana("No hi ha connexió. Quan en tinguis, tanca l'app i torna-la a obrir."); }
 for (const c of claus) { let d; try { d = await obre(c, b); } catch (e) { continue; } return engega(d, c); }
 demana("Aquest enllaç ja no serveix. Demana el nou al club i enganxa'l aquí.");
})();
