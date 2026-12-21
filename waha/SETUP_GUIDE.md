# WAHA Setup Guide — Kirayanama ke liye

## Overview

WAHA ek self-hosted WhatsApp HTTP API hai — **unlimited messages, ₹0 per message**. 
Ye Kirayanama ke WhatsApp integration ko real auto-send mein convert karega.

## Requirements

| Requirement | Minimum |
|-------------|---------|
| **VPS/Server** | 2GB RAM, 2 CPU, 2GB disk |
| **Docker** | Install karna hoga |
| **WhatsApp Number** | Dedicated number (personal nahi — risk hai) |
| **Port** | 2785 open karna hoga |

---

## Step-by-Step Setup

### Step 1: VPS pe Docker Install Karein

```bash
# Docker install karein
curl -fsSL https://get.docker.com | sudo sh

# Docker compose verify karein
docker compose version
```

### Step 2: WAHA Folder Banayen

```bash
mkdir -p ~/waha && cd ~/waha

# docker-compose.yml download karein (ya copy karein)
# File: /home/user/waha/docker-compose.yml
```

### Step 3: WAHA Start Karein

```bash
docker compose up -d

# Check logs
docker compose logs -f

# Health check
curl http://localhost:2785/api/health
```

**Expected:** `{"status":"ok"}` aayega.

### Step 4: Dashboard Kholein

Browser mein: `http://YOUR_SERVER_IP:2785`

Dashboard khulega. Left sidebar mein:
1. **Sessions** pe click karein
2. **New Session** dabain
3. Session name daalein: `kirayanama`
4. **Engine:** `baileys` select karein
5. **Create** dabain

### Step 5: WhatsApp Link Karein (QR Code)

1. New session pe click karein
2. **Start** session dabain
3. QR code dikhega
4. **WhatsApp phone pe:** Settings → Linked devices → Link new device
5. QR scan karein
6. Session **connected** ho jayega (green dot)

### Step 6: Message Send Test Karein

```bash
# API key aapke docker-compose.yml mein hai
API_KEY="kirayanama-waha-2026"
SESSION_ID="kirayanama"

# Test message send karein
curl -X POST "http://localhost:2785/api/sessions/$SESSION_ID/messages/send-text" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "919837010019",
    "text": "Namaste! Ye WAHA test message hai."
  }'
```

**Expected:** Message WhatsApp pe send ho jayega.

### Step 7: Firewall — Port Open Karein

Agar aap cloud server pe ho:
```bash
# Ubuntu/Debian
sudo ufw allow 2785/tcp

# Or cloud provider firewall mein bhi add karein
```

### Step 8: Kirayanama Se Integrate Karein

Ab Kirayanama ko WAHA API pe point karna hai.

**Option A: Direct API call (Simple)**

Kirayanama ke `messaging.service.js` mein WAHA call add karein:

```js
const WAHA_URL = process.env.WAHA_URL || 'http://localhost:2785';
const WAHA_API_KEY = process.env.WAHA_API_KEY || 'kirayanama-waha-2026';
const WAHA_SESSION = process.env.WAHA_SESSION || 'kirayanama';

export async function sendWhatsApp({ to, text }) {
  if (!to) return { mode: 'link', url: '', skipped: 'no phone number' };
  
  // Try WAHA first
  try {
    const res = await fetch(
      `${WAHA_URL}/api/sessions/${WAHA_SESSION}/messages/send-text`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${WAHA_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to: toE164(to), text }),
      }
    );
    const data = await res.json();
    if (res.ok && data.status === 'ok') {
      return { mode: 'waha', sent: true, id: data.messageId };
    }
  } catch (err) {
    console.warn('WAHA send failed, falling back to link mode:', err.message);
  }
  
  // Fallback: free wa.me link
  return { mode: 'link', url: waLink(to, text) };
}
```

**Option B: Environment Variables**

Render/VPS pe env vars daalein:
```
WAHA_URL=http://localhost:2785
WAHA_API_KEY=kirayanama-waha-2026
WAHA_SESSION=kirayanama
WHATSAPP_MODE=waha
```

### Step 9: Verify Full Flow

1. Kirayanama mein Rents page pe jao
2. Koi rent pe remind karo → WhatsApp select karo
3. **Message directly WhatsApp pe send ho jayega** — no manual tap

---

## WAHA API Reference

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/health` | GET | Health check |
| `/api/sessions` | GET | List all sessions |
| `/api/sessions/:id` | GET | Session details |
| `/api/sessions/:id/messages/send-text` | POST | Send text message |
| `/api/sessions/:id/messages/send-image` | POST | Send image |
| `/api/sessions/:id/messages/send-file` | POST | Send file |
| `/api/sessions/:id/messages/send-audio` | POST | Send audio |
| `/api/sessions/:id/messages/send-location` | POST | Send location |
| `/api/sessions/:id/messages/send-buttons` | POST | Send buttons |
| `/api/sessions/:id/messages/send-list` | POST | Send list message |
| `/api/sessions/:id/chats` | GET | Get chat list |
| `/api/sessions/:id/messages` | GET | Get messages |

**Send Text Request Body:**
```json
{
  "to": "919837010019",
  "text": "Message text here"
}
```

**Send Text Response:**
```json
{
  "status": "ok",
  "messageId": "msg_1234567890",
  "timestamp": 1734678901
}
```

---

## Important Notes

### ⚠️ Ban Risk — Manage carefully

| Do | Don't |
|----|-------|
| Dedicated number use karein | Personal number use na karein |
| Only message opt-in students | Cold messaging mat karein |
| Human-like pacing rakhein | Bulk blast mat karein |
| Start slow (warm-up) | Suddenly high volume mat karein |
| Monitor sessions regularly | Session drop mat hone do |

### ✅ Aapke liye safe kyun hai

- Students **opt-in** hain — number dia hai khud
- Messages **expected** hain — rent reminders, receipts
- **No cold outreach** — only existing tenants
- **Individual messages** — not bulk blast

### Engine Choice

| Engine | Memory | Best For |
|--------|--------|----------|
| **baileys** | ~200MB | ✅ **Recommended** — lightweight, no browser |
| **webjs** | ~400MB | If you need browser-specific features |
| **gows** | ~200MB | Alternative lightweight option |

### Restart / Update

```bash
# WAHA update
docker compose pull
docker compose up -d

# Logs check
docker compose logs --tail=50

# Restart
docker compose restart
```

### Session Persistence

Sessions `./data/` folder mein store hote hain — restart ke baad bhi data banti hai.
Agar session drop ho toh dashboard mein **Reconnect** karein.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| QR code nahi dikhta | Session start karein, wait 5 sec, refresh karein |
| Session disconnected | Dashboard → Reconnect karein |
| Message nahi ja raha | API key check karein, port 2785 open karein |
| Docker error | `docker compose down` → `docker compose up -d` |
| High memory | Engine `baileys` use karein |

---

## Quick Commands

```bash
# Start WAHA
docker compose up -d

# Stop WAHA
docker compose down

# Logs
docker compose logs -f

# Status
docker compose ps

# Test message
curl -X POST "http://localhost:2785/api/sessions/kirayanama/messages/send-text" \
  -H "Authorization: Bearer kirayanama-waha-2026" \
  -H "Content-Type: application/json" \
  -d '{"to":"91XXXXXXXXXX","text":"Test"}'
```

---

## Files

- `docker-compose.yml` — WAHA Docker configuration
- `SETUP_GUIDE.md` — Ye file (complete steps)
