# Kirayanama demo — Render pe live karna (free, ~10 min)

1. GitHub pe naya **empty** repo banao, jaise `kirayanama`.
2. Is folder ko push karo:
   ```
   git remote add origin https://github.com/<aapka-username>/kirayanama.git
   git push -u origin main
   ```
3. render.com → **New → Blueprint** → repo choose karo → Apply.
   `render.yaml` sab set kar deta hai (1 free web service, demo mode, in-memory DB, keep-awake).
   Service name `kirayanama-demo` rakho → URL banega `https://kirayanama-demo.onrender.com`.
4. Pehla build ~5–7 min. Fir kholo: `https://kirayanama-demo.onrender.com/demo?d=petals`
5. Agar URL alag mila to leads sheet dobara banao:
   `python3 /home/user/pg/make_pg_leads.py https://<naya-url>`

Har restart pe demo data fresh ho jaata hai (Shivalik Girls PG, Haldwani). Koi bhi prospect kuch bhi kare, agle restart pe sab saaf.

**Real PG client ke liye:** `DEMO_MODE=0`, `USE_MEMORY_DB=false`, `MONGO_URI=<MongoDB>`, `CLIENT_URL=<domain>`, aur Settings mein owner ka UPI ID daalo.
