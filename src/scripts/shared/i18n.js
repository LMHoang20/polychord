/* ============================================================
   i18n.js — the language picker in the nav, shared by every page.

   Elements marked data-i18n="key" are translated; the English text
   is whatever the page already says. The site's own strings (nav,
   footer, Donate page) are below; a project adds its own with
   addTranslations(). A language a project hasn't been translated
   into shows that project in English. The choice is remembered in
   localStorage under "lang".
   ============================================================ */

export const LANGUAGES = {
  en: "English", vi: "Tiếng Việt", zh: "中文", ja: "日本語", ko: "한국어",
  th: "ไทย", fr: "Français", es: "Español", ru: "Русский",
};

// Strings for the chrome every page shares.
export const SITE_I18N = {
  vi: {
    home: "Trang chủ", projects: "Dự án", donate: "♥ Ủng hộ",
    poly: "Polychord", mod: "Chuyển điệu", multi: "Multi Notes", rand: "Ngẫu nhiên", tabs: "Tab guitar", harmony: "Kiểm tra hòa âm",
    footFree: "Miễn phí, không quảng cáo, không theo dõi.", footSource: "Mã nguồn",
    donateTitle: "Ủng hộ TonyPoly",
    donateSub: "Nếu các công cụ này giúp ích cho việc chơi nhạc và học hòa âm của bạn, bạn có thể góp một chút để giữ cho chúng luôn miễn phí và phát triển. Cảm ơn bạn! 🙏",
    scan: "Quét để ủng hộ",
    scanHint: "Mở ứng dụng ngân hàng Việt Nam (VietQR / napas 247), quét mã và thông tin chuyển khoản sẽ tự điền — hoặc chuyển thủ công:",
    bank: "Ngân hàng", acctName: "Tên tài khoản", acctNo: "Số tài khoản",
    copy: "Sao chép số tài khoản", copied: "Đã chép ✓", feedback: "Góp ý? Gửi email tới",
  },
  zh: {
    home: "首页", projects: "项目", donate: "♥ 捐赠",
    poly: "复合和弦", mod: "转调", multi: "Multi Notes", rand: "随机器", tabs: "吉他谱", harmony: "和声检查",
    footFree: "免费，无广告，无跟踪。", footSource: "源代码",
    donateTitle: "支持 TonyPoly",
    donateSub: "如果这些工具对你的演奏和和声学习有帮助，欢迎捐助，让它们保持免费并不断完善。谢谢！🙏",
    scan: "扫码捐赠",
    scanHint: "打开任意越南银行应用（VietQR / napas 247），扫描二维码，转账信息会自动填写——或手动转账：",
    bank: "银行", acctName: "账户名", acctNo: "账号",
    copy: "复制账号", copied: "已复制 ✓", feedback: "有反馈？请发邮件至",
  },
  ja: {
    home: "ホーム", projects: "プロジェクト", donate: "♥ 寄付",
    poly: "ポリコード", mod: "転調", multi: "Multi Notes", rand: "ランダマイザー", tabs: "TAB譜", harmony: "和声チェッカー",
    footFree: "無料・広告なし・トラッキングなし。", footSource: "ソースコード",
    donateTitle: "TonyPoly を支援",
    donateSub: "これらのツールが演奏や和声の学習に役立ったら、無料で使い続けられるよう支援していただけると嬉しいです。ありがとうございます！🙏",
    scan: "スキャンして寄付",
    scanHint: "ベトナムの銀行アプリ（VietQR / napas 247）でコードをスキャンすると、振込情報が自動で入力されます。手動で送金することもできます：",
    bank: "銀行", acctName: "口座名義", acctNo: "口座番号",
    copy: "口座番号をコピー", copied: "コピーしました ✓", feedback: "ご意見はメールで",
  },
  ko: {
    home: "홈", projects: "프로젝트", donate: "♥ 후원",
    poly: "폴리코드", mod: "전조", multi: "Multi Notes", rand: "랜덤", tabs: "기타 타브", harmony: "화성 검사기",
    footFree: "무료, 광고 없음, 추적 없음.", footSource: "소스 코드",
    donateTitle: "TonyPoly 후원하기",
    donateSub: "이 도구들이 연주와 화성 공부에 도움이 되었다면, 계속 무료로 발전할 수 있도록 후원해 주세요. 감사합니다! 🙏",
    scan: "스캔해서 후원",
    scanHint: "베트남 은행 앱(VietQR / napas 247)으로 코드를 스캔하면 이체 정보가 자동으로 입력됩니다. 직접 송금할 수도 있습니다:",
    bank: "은행", acctName: "예금주", acctNo: "계좌번호",
    copy: "계좌번호 복사", copied: "복사됨 ✓", feedback: "의견은 이메일로",
  },
  th: {
    home: "หน้าแรก", projects: "โปรเจกต์", donate: "♥ บริจาค",
    poly: "โพลีคอร์ด", mod: "การเปลี่ยนคีย์", multi: "Multi Notes", rand: "สุ่ม", tabs: "แท็บกีตาร์", harmony: "ตรวจฮาร์โมนี",
    footFree: "ใช้ฟรี ไม่มีโฆษณา ไม่มีการติดตาม", footSource: "ซอร์สโค้ด",
    donateTitle: "สนับสนุน TonyPoly",
    donateSub: "หากเครื่องมือเหล่านี้ช่วยให้คุณเล่นดนตรีและเรียนฮาร์โมนีได้ดีขึ้น คุณสามารถร่วมสนับสนุนเพื่อให้ใช้ฟรีและพัฒนาต่อไปได้ ขอบคุณค่ะ/ครับ! 🙏",
    scan: "สแกนเพื่อบริจาค",
    scanHint: "เปิดแอปธนาคารของเวียดนามใดก็ได้ (VietQR / napas 247) สแกนรหัส ข้อมูลการโอนจะถูกกรอกให้อัตโนมัติ หรือโอนด้วยตนเอง:",
    bank: "ธนาคาร", acctName: "ชื่อบัญชี", acctNo: "เลขที่บัญชี",
    copy: "คัดลอกเลขที่บัญชี", copied: "คัดลอกแล้ว ✓", feedback: "ข้อเสนอแนะ? ส่งอีเมลถึง",
  },
  fr: {
    home: "Accueil", projects: "Projets", donate: "♥ Faire un don",
    poly: "Polyaccord", mod: "Modulation", multi: "Multi Notes", rand: "Aléatoire", tabs: "Tablatures", harmony: "Vérificateur d'harmonie",
    footFree: "Gratuit, sans publicité, sans pistage.", footSource: "Code source",
    donateTitle: "Soutenir TonyPoly",
    donateSub: "Si ces outils vous aident à jouer et à étudier l'harmonie, vous pouvez contribuer pour qu'ils restent gratuits et continuent de grandir. Merci ! 🙏",
    scan: "Scanner pour donner",
    scanHint: "Ouvrez une application bancaire vietnamienne (VietQR / napas 247), scannez le code et le virement se remplit automatiquement — ou envoyez-le manuellement :",
    bank: "Banque", acctName: "Titulaire du compte", acctNo: "Numéro de compte",
    copy: "Copier le numéro de compte", copied: "Copié ✓", feedback: "Un avis ? Écrivez à",
  },
  es: {
    home: "Inicio", projects: "Proyectos", donate: "♥ Donar",
    poly: "Poliacorde", mod: "Modulación", multi: "Multi Notes", rand: "Aleatorio", tabs: "Tablaturas", harmony: "Corrector de armonía",
    footFree: "Gratis, sin anuncios, sin rastreo.", footSource: "Código fuente",
    donateTitle: "Apoya TonyPoly",
    donateSub: "Si estas herramientas te ayudan a tocar y a estudiar armonía, puedes aportar para que sigan siendo gratuitas y sigan creciendo. ¡Gracias! 🙏",
    scan: "Escanea para donar",
    scanHint: "Abre cualquier app bancaria vietnamita (VietQR / napas 247), escanea el código y la transferencia se completa sola — o envíala manualmente:",
    bank: "Banco", acctName: "Titular", acctNo: "Número de cuenta",
    copy: "Copiar número de cuenta", copied: "Copiado ✓", feedback: "¿Comentarios? Escribe a",
  },
  ru: {
    home: "Главная", projects: "Проекты", donate: "♥ Поддержать",
    poly: "Полиаккорд", mod: "Модуляция", multi: "Multi Notes", rand: "Рандомайзер", tabs: "Табулатуры", harmony: "Проверка гармонии",
    footFree: "Бесплатно, без рекламы и слежки.", footSource: "Исходный код",
    donateTitle: "Поддержать TonyPoly",
    donateSub: "Если эти инструменты помогают вам играть и изучать гармонию, вы можете поддержать их, чтобы они оставались бесплатными и развивались. Спасибо! 🙏",
    scan: "Отсканируйте, чтобы поддержать",
    scanHint: "Откройте любое вьетнамское банковское приложение (VietQR / napas 247), отсканируйте код, и перевод заполнится сам — или отправьте вручную:",
    bank: "Банк", acctName: "Владелец счёта", acctNo: "Номер счёта",
    copy: "Скопировать номер счёта", copied: "Скопировано ✓", feedback: "Отзывы? Пишите на",
  },
};

const I18N = {};
const listeners = [];
let current = "en";

// dict: { vi: { key: "…" }, zh: { … }, … }. Re-applies the current language.
export function addTranslations(dict) {
  for (const [lang, strings] of Object.entries(dict)) Object.assign(I18N[lang] = I18N[lang] || {}, strings);
  if (typeof document !== "undefined" && document.querySelectorAll) applyLanguage(current);
}
addTranslations(SITE_I18N);

export function currentLanguage() { return current; }

// The translation of key in the current language, or fallback (English).
export function tr(key, fallback) {
  return (current !== "en" && I18N[current] && I18N[current][key]) || fallback;
}

// Every string registered for one language (tests, tooling).
export function translations(lang) { return I18N[lang] || {}; }

export function applyLanguage(lang) {
  current = LANGUAGES[lang] ? lang : "en";
  document.documentElement.lang = current;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
    el.innerHTML = tr(el.dataset.i18n, el.dataset.en);
  });
  listeners.forEach(fn => fn(current));
}

// fn(lang) runs after every language change (and not on registration).
export function onLanguageChange(fn) { listeners.push(fn); }

function savedLanguage() {
  try { const l = localStorage.getItem("lang"); return LANGUAGES[l] ? l : "en"; } catch (e) { return "en"; }
}

// Fills the nav's language <select> and applies the saved choice.
export function initLanguagePicker(select) {
  const lang = savedLanguage();
  if (select) {
    select.innerHTML = "";
    for (const [code, name] of Object.entries(LANGUAGES)) {
      const o = document.createElement("option");
      o.value = code; o.textContent = name;
      select.appendChild(o);
    }
    select.value = lang;
    select.addEventListener("change", () => {
      try { localStorage.setItem("lang", select.value); } catch (e) { /* private mode */ }
      applyLanguage(select.value);
    });
  }
  applyLanguage(lang);
}
