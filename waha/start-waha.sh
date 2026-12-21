#!/bin/bash
# WAHA Quick Start Script — Kirayanama ke liye
# Ye script WAHA install, start, aur verify karta hai

set -e

echo "🟢 WAHA Setup — Kirayanama"
echo "================================"

# Check Docker
if ! command -v docker &> /dev/null; then
  echo "❌ Docker nahi hai. Pehle install karein:"
  echo "   curl -fsSL https://get.docker.com | sudo sh"
  exit 1
fi

echo "✅ Docker found: $(docker --version)"

# Check docker compose
if docker compose version &> /dev/null; then
  DC="docker compose"
elif command -v docker-compose &> /dev/null; then
  DC="docker-compose"
else
  echo "❌ Docker Compose nahi hai. Install karein:"
  echo "   sudo apt-get install docker-compose"
  exit 1
fi

echo "✅ Compose found: $($DC version)"
echo ""

# Create directory
DIR="$HOME/waha"
mkdir -p "$DIR"
cd "$DIR"

# Check if docker-compose.yml exists
if [ ! -f "docker-compose.yml" ]; then
  echo "⚠️  docker-compose.yml nahi mila. Manually copy karein."
  echo "   File: $DIR/docker-compose.yml"
  exit 1
fi

echo "📍 Working dir: $DIR"
echo ""

# Start WAHA
echo "🚀 WAHA starting..."
$DC up -d

# Wait for health
echo "⏳ Waiting for WAHA to be ready..."
for i in {1..15}; do
  if curl -s http://localhost:2785/api/health | grep -q "ok"; then
    echo "✅ WAHA is ready!"
    break
  fi
  echo "  ..."
  sleep 2
done

# Show status
echo ""
echo "📊 WAHA Status:"
$DC ps
echo ""

# Show access info
echo "================================"
echo "✅ WAHA installed aur running hai!"
echo ""
echo "📋 Next Steps:"
echo "   1. Dashboard kholo: http://$(hostname -I | awk '{print $1}'):2785"
echo "   2. Sessions → New → name: kirayanama → Create"
echo "   3. Session pe click → Start → QR code scan karein"
echo "   4. Test: curl -X POST http://localhost:2785/api/sessions/kirayanama/messages/send-text \\"
echo "        -H 'Authorization: Bearer kirayanama-waha-2026' \\"
echo "        -H 'Content-Type: application/json' \\"
echo "        -d '{\"to\":\"91XXXXXXXXXX\",\"text\":\"Test\"}'"
echo ""
echo "📚 Full guide: cat $DIR/SETUP_GUIDE.md"
echo "================================"
