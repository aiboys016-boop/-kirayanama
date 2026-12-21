/* Kirayanama — tiny Hindi / English layer.
   Only the screens owners and tenants touch every day are translated
   (menu, Aaj, pay page, tabs). Plain words, no jargon. */
import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const KEY = 'kirayanama-lang';

const DICT = {
  // Navigation (owner, simple mode)
  'nav.today': { en: 'Today', hi: 'आज' },
  'nav.beds': { en: 'Rooms & Beds', hi: 'कमरे और बेड' },
  'nav.bedsShort': { en: 'Beds', hi: 'बेड' },
  'nav.tenants': { en: 'Tenants', hi: 'किरायेदार' },
  'nav.rent': { en: 'Rent', hi: 'किराया' },
  'nav.expenses': { en: 'Expenses', hi: 'खर्चा' },
  'nav.settings': { en: 'Settings', hi: 'सेटिंग्स' },
  'nav.more': { en: 'More', hi: 'और' },
  'nav.complaints': { en: 'Complaints', hi: 'शिकायतें' },
  'nav.food': { en: 'Food Menu', hi: 'खाने का मेन्यू' },
  'nav.notices': { en: 'Notices', hi: 'सूचना' },
  'nav.settlements': { en: 'Move-out & Deposit', hi: 'जाना और डिपॉज़िट' },
  'nav.joinqr': { en: 'Join QR', hi: 'जॉइन QR' },
  'nav.billing': { en: 'My plan', hi: 'मेरा प्लान' },
  'nav.businesses': { en: 'Businesses', hi: 'बिजनेस' },
  'nav.advanced': { en: 'All features', hi: 'सारे फ़ीचर' },
  'nav.simple': { en: 'Simple menu', hi: 'आसान मेन्यू' },
  'nav.group.daily': { en: 'Daily', hi: 'रोज़ का काम' },
  'nav.group.extra': { en: 'Also useful', hi: 'और काम के' },
  // Tenant nav
  'tnav.home': { en: 'Home', hi: 'होम' },
  'tnav.rent': { en: 'My Rent', hi: 'मेरा किराया' },
  'tnav.room': { en: 'My Room', hi: 'मेरा कमरा' },
  'tnav.complaints': { en: 'Complaints', hi: 'शिकायत' },
  'tnav.food': { en: 'Food Menu', hi: 'खाना' },

  // Aaj screen
  'today.hello': { en: 'Namaste', hi: 'नमस्ते' },
  'today.sub': { en: "Here is today's work for your PG", hi: 'आज के काम ये हैं' },
  'today.allDone': { en: 'All done for today 🎉', hi: 'आज का सब काम हो गया 🎉' },
  'today.allDoneSub': { en: 'No payments to confirm and no dues pending.', hi: 'कोई पेमेंट कन्फ़र्म करना बाकी नहीं, कोई बकाया नहीं।' },
  'kpi.beds': { en: 'Beds filled', hi: 'भरे बेड' },
  'kpi.collected': { en: 'Collected', hi: 'आया किराया' },
  'kpi.pending': { en: 'Pending', hi: 'बाकी किराया' },
  'kpi.profit': { en: 'Profit', hi: 'मुनाफ़ा' },
  'kpi.free': { en: 'free', hi: 'खाली' },
  'kpi.afterExp': { en: 'after expenses', hi: 'खर्चे के बाद' },
  'kpi.thisMonth': { en: 'this month', hi: 'इस महीने' },
  'task.confirm': { en: 'Confirm UPI payments', hi: 'UPI पेमेंट कन्फ़र्म करें' },
  'task.confirmSub': { en: 'Tenants say they paid. Check your UPI app for this UTR, then confirm.', hi: 'किरायेदार कह रहे हैं पैसे भेज दिए। अपने UPI ऐप में UTR देखें, फिर कन्फ़र्म करें।' },
  'task.confirmBtn': { en: 'Received ✓', hi: 'मिल गया ✓' },
  'task.rejectBtn': { en: 'Not received', hi: 'नहीं मिला' },
  'task.dues': { en: 'Rent pending', hi: 'किराया बाकी' },
  'task.duesSub': { en: 'Send a WhatsApp reminder with a UPI pay link.', hi: 'WhatsApp पर UPI लिंक के साथ याद दिलाएँ।' },
  'task.remind': { en: 'WhatsApp', hi: 'WhatsApp' },
  'task.remindAll': { en: 'Remind all one by one', hi: 'सबको एक-एक करके भेजें' },
  'task.cash': { en: 'Got cash', hi: 'कैश मिला' },
  'task.generate': { en: 'Make this month’s rent bills', hi: 'इस महीने का किराया बनाएँ' },
  'task.generateSub': { en: 'tenants don’t have a bill yet', hi: 'किरायेदारों का बिल अभी नहीं बना' },
  'task.generateBtn': { en: 'Make bills', hi: 'बिल बनाएँ' },
  'task.leaving': { en: 'Leaving soon — settle deposit', hi: 'जल्द जा रहे हैं — डिपॉज़िट हिसाब' },
  'task.settle': { en: 'Settle', hi: 'हिसाब करें' },
  'task.police': { en: 'Police verification pending', hi: 'पुलिस वेरिफ़िकेशन बाकी' },
  'task.complaints': { en: 'Open complaints', hi: 'खुली शिकायतें' },
  'task.free': { en: 'Free beds — share to fill', hi: 'खाली बेड — शेयर करके भरें' },
  'task.shareFree': { en: 'Share on WhatsApp', hi: 'WhatsApp पर शेयर' },
  'task.view': { en: 'View', hi: 'देखें' },
  'task.leavesOn': { en: 'leaves on', hi: 'जाने की तारीख' },
  'task.room': { en: 'Room', hi: 'कमरा' },
  'task.overdue': { en: 'Overdue', hi: 'लेट' },
  'task.due': { en: 'Due', hi: 'देय' },
  'task.paidAgo': { en: 'sent', hi: 'भेजा' },
  'task.next': { en: 'Next', hi: 'अगला' },
  'task.of': { en: 'of', hi: '/' },
  'task.done': { en: 'Done', hi: 'हो गया' },
  'qr.title': { en: 'Join QR for new tenants', hi: 'नए किरायेदार के लिए QR' },
  'qr.sub': { en: 'Print and stick at reception. New tenant scans, fills details & ID — you approve.', hi: 'प्रिंट करके रिसेप्शन पर लगाएँ। नया किरायेदार स्कैन करके डिटेल और ID भरेगा — आप अप्रूव करें।' },
  'qr.print': { en: 'Print QR', hi: 'QR प्रिंट करें' },

  // Pay page
  'pay.title': { en: 'Rent payment', hi: 'किराया भुगतान' },
  'pay.for': { en: 'Rent for', hi: 'किराया' },
  'pay.room': { en: 'Room', hi: 'कमरा' },
  'pay.rent': { en: 'Room rent', hi: 'कमरे का किराया' },
  'pay.elec': { en: 'Electricity', hi: 'बिजली' },
  'pay.late': { en: 'Late fee', hi: 'लेट फ़ीस' },
  'pay.discount': { en: 'Discount', hi: 'छूट' },
  'pay.total': { en: 'Total to pay', hi: 'कुल देना है' },
  'pay.due': { en: 'Last date', hi: 'आख़िरी तारीख' },
  'pay.btn': { en: 'Pay', hi: 'पे करें' },
  'pay.withUpi': { en: 'with any UPI app', hi: 'किसी भी UPI ऐप से' },
  'pay.scan': { en: 'Or scan this QR from another phone', hi: 'या दूसरे फ़ोन से ये QR स्कैन करें' },
  'pay.to': { en: 'Money goes directly to', hi: 'पैसा सीधे जाएगा' },
  'pay.step2': { en: 'After paying, enter the UTR number', hi: 'पेमेंट के बाद UTR नंबर डालें' },
  'pay.utrHint': { en: '12-digit UPI reference number — in your payment app under “UPI Ref No.” / “UTR”', hi: '12 अंकों का UPI रेफ़रेंस नंबर — पेमेंट ऐप में “UPI Ref No.” / “UTR” में मिलेगा' },
  'pay.submit': { en: 'I have paid', hi: 'मैंने पे कर दिया' },
  'pay.claimed': { en: 'Payment sent for confirmation', hi: 'पेमेंट कन्फ़र्मेशन के लिए भेज दिया' },
  'pay.claimedSub': { en: 'The owner will check and confirm. You will get the receipt on WhatsApp.', hi: 'मालिक चेक करके कन्फ़र्म करेंगे। रसीद WhatsApp पर मिलेगी।' },
  'pay.rejected': { en: 'Owner could not find this payment', hi: 'मालिक को ये पेमेंट नहीं मिला' },
  'pay.paid': { en: 'Paid — thank you!', hi: 'भुगतान हो गया — धन्यवाद!' },
  'pay.receipt': { en: 'View receipt', hi: 'रसीद देखें' },
  'pay.noUpi': { en: 'Online payment is not set up yet. Please pay the owner directly.', hi: 'ऑनलाइन पेमेंट अभी चालू नहीं है। कृपया मालिक को सीधे दें।' },
  'pay.call': { en: 'Call PG', hi: 'PG को कॉल करें' },
  'pay.safe': { en: 'Secure link only for you. Kirayanama never holds your money.', hi: 'ये लिंक सिर्फ़ आपके लिए है। Kirayanama आपका पैसा अपने पास नहीं रखता।' },
  'pay.invalid': { en: 'This payment link is not valid', hi: 'ये पेमेंट लिंक सही नहीं है' },
  'pay.invalidSub': { en: 'Ask your PG owner to send a fresh link.', hi: 'अपने PG मालिक से नया लिंक माँगें।' },
};

const LangContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem(KEY) || 'en'; } catch { return 'en'; }
  });
  const setLang = useCallback((l) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  }, []);
  useEffect(() => { document.documentElement.lang = lang === 'hi' ? 'hi' : 'en'; }, [lang]);
  const t = useCallback((k) => DICT[k]?.[lang] ?? DICT[k]?.en ?? k, [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Compact EN | हिं switch. */
export function LangToggle({ className = '' }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`inline-flex h-9 items-center rounded-full border border-slate-200 bg-white p-0.5 text-xs font-semibold dark:border-white/10 dark:bg-white/5 ${className}`} role="group" aria-label="Language">
      {[['en', 'EN'], ['hi', 'हिं']].map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => setLang(k)}
          aria-pressed={lang === k}
          className={`h-8 min-w-9 rounded-full px-2.5 transition-colors ${lang === k ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-300'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
