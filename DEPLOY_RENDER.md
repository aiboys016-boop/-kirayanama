# Kirayanama — Render pe live karna (free)

## A. Sirf demo (10 min, koi setting nahi)
1. Code GitHub pe hai: **https://github.com/aiboys016-boop/-kirayanama**
2. render.com pe **GitHub se login** karo → **New + → Web Service** → `-kirayanama` repo → Connect.
3. Sirf ye bharo:
   | Khana | Value |
   |---|---|
   | Name | `kirayanama-demo` |
   | Language | **Node** (Docker nahi) |
   | Branch | `main` |
   | Region | Singapore |
   | Build Command | `npm run build` |
   | Start Command | `npm start` |
   | Instance | **Free** |
   Environment Variables: **kuch nahi** daalna. App khud demo mode mein chalega.
4. **Deploy Web Service** dabao. 5–8 min baad "Live" aayega.
5. Kholo: `https://kirayanama-demo.onrender.com/demo?d=petals`

Is mode mein data memory mein hai — har restart pe sab reset (sirf demo ke liye theek).
Render free: ek service 24x7 jaag sakti hai (750 ghante/mahina saari free services milke). Doosri service ko jagaaye mat rakhna.

## B. Asli PG owners ko bechna (same service, +10 min)
1. **mongodb.com/atlas** → free M0 cluster → Database user banao → Network Access: `0.0.0.0/0` → "Connect → Drivers" se URI copy karo.
2. Render → service → **Environment** mein:
   | Key | Value |
   |---|---|
   | `MONGO_URI` | Atlas ka URI |
   | `USE_MEMORY_DB` | `false` |
   | `PLATFORM_ADMIN_EMAILS` | aapka email (isi se signup karna) |
   | `PLATFORM_UPI` | aapka UPI ID (owners plan ka paisa yahan bhejenge) |
   | `PLATFORM_WHATSAPP` | aapka WhatsApp number |
   | `APP_URL` | service ka URL |
3. Save → redeploy. Ab:
   - Demo link wahi chalta rahega (demo PG roz raat 3 baje fresh).
   - Owner `/register` se apna PG banata hai → 30 din free.
   - Aap `/register` se apne email se account banao → menu mein **"Platform — all PGs"** dikhega.
   - Owner UPI pe ₹299/₹499 bheje + WhatsApp pe UTR → aap Platform mein **Activate plan** dabao.
4. (Optional) Photos / ID documents hamesha ke liye rakhne ho to free **Cloudinary** ka `CLOUDINARY_URL` daal do — warna Render restart pe uploads mit jaate hain (data nahi, sirf files).

**Dhyan:** Render free ek service ko 24x7 jagaye rakh sakta hai (750 ghante/mahina). Dusri free service mat banana — ek hi service mein demo + asli dono chalte hain.
