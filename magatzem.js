"use strict";
/* On es guarden les dades en aquest dispositiu.
   A l'app d'Android tot passa per CaixaNativa, que ho xifra amb una clau que no surt del telèfon.
   Al navegador (només per a proves i vista prèvia) es fa servir localStorage, sense xifrar. */
const Caixa = window.CaixaNativa
 ? {get:k=>CaixaNativa.llegeix(k), set:(k,v)=>{ if(!CaixaNativa.desa(k,v)) throw Error("desa"); }, del:k=>CaixaNativa.esborra(k), claus:()=>JSON.parse(CaixaNativa.claus())}
 : {get:k=>localStorage.getItem("hostesses."+k), set:(k,v)=>localStorage.setItem("hostesses."+k,v), del:k=>localStorage.removeItem("hostesses."+k), claus:()=>Object.keys(localStorage).filter(k=>k.startsWith("hostesses.")).map(k=>k.slice(10))};
const llegeixLocal=k=>JSON.parse(Caixa.get(k)||"null");
function desaLocal(k,v){ try{ Caixa.set(k,JSON.stringify(v)); return true; }catch(e){ return false; } }
const esborraLocal=k=>Caixa.del(k);
