/* ============================================================
   donate.js — the Donate page. The QR is an SVG drawn in the theme's
   colours (components/DonateQR.astro); this powers the "copy account
   number" button. The page calls init().
   ============================================================ */
import { bindActions } from "./dom.js";
import { iconSvg } from "../../icons.js";
import { t } from "./i18n.js";

export const ACCOUNT_NUMBER="16002667";   // ACB — NGUYEN SONG TOAN

function flash(btn,msg){
  clearTimeout(btn._flash);
  btn.innerHTML=iconSvg("check",{size:17})+msg;
  btn._flash=setTimeout(()=>{ btn.textContent=t("copy"); },1500);
}

export function copyAcct(btn){
  const done=()=>flash(btn,t("copied"));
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
}
