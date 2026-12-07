/* ============================================================
   donate.js — the Donate page. The QR is a static VietQR image
   (/assets/donate-qr.png); this powers the "copy account number"
   button. The page calls init().
   ============================================================ */
import { bindActions } from "./dom.js";
import { tr } from "./i18n.js";

export const ACCOUNT_NUMBER="16002667";   // ACB — NGUYEN SONG TOAN

function flash(btn,msg){
  clearTimeout(btn._flash);
  btn.textContent=msg;
  btn._flash=setTimeout(()=>{ btn.textContent=tr("copy","Copy account number"); },1500);
}

export function copyAcct(btn){
  const done=()=>flash(btn,tr("copied","Copied ✓"));
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(ACCOUNT_NUMBER).then(done).catch(()=>fallbackCopy(ACCOUNT_NUMBER,done));
  }else{
    fallbackCopy(ACCOUNT_NUMBER,done);
  }
}

function fallbackCopy(text,done){
  const ta=document.createElement("textarea");
  ta.value=text; ta.style.position="fixed"; ta.style.opacity="0";
  document.body.appendChild(ta); ta.focus(); ta.select();
  try{ document.execCommand("copy"); }catch(err){ /* nothing more to try */ }
  document.body.removeChild(ta);
  done();
}

export function init(){
  bindActions({ copyAcct: el=>copyAcct(el) });
  const img=document.querySelector(".qr-frame img");
  if(img) img.addEventListener("error",()=>{ img.closest(".qr-frame").hidden=true; });
}
