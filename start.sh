#!/bin/bash

# ─────────────────────────────────────────────
#  CodeLens AI — Single-command launcher
#  Usage:  ./start.sh
#  Stop:   Ctrl+C  (kills both servers cleanly)
# ─────────────────────────────────────────────

CYAN='\033[0;36m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
RED='\033[0;31m'; BOLD='\033[1m'; NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
BACKEND_PORT=8000
FRONTEND_PORT=3000

# ── helpers ───────────────────────────────────
kill_port() {
    fuser -k "$1/tcp" 2>/dev/null || true
}

wait_for_port() {
    local port=$1 label=$2 max=30 i=0
    while ! nc -z localhost "$port" 2>/dev/null; do
        sleep 1; i=$((i+1))
        if [ $i -ge $max ]; then
            echo -e "${RED}  ✗ $label failed to start on port $port${NC}"
            return 1
        fi
    done
    echo -e "${GREEN}  ✓ $label ready on port $port${NC}"
}

cleanup() {
    echo -e "\n${YELLOW}  Shutting down...${NC}"
    kill_port $BACKEND_PORT
    kill_port $FRONTEND_PORT
    [ -n "$BACKEND_PID" ]  && kill "$BACKEND_PID"  2>/dev/null
    [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null
    echo -e "${GREEN}  Stopped. Goodbye!${NC}"
    exit 0
}
trap cleanup INT TERM

# ── banner ────────────────────────────────────
clear
echo -e "${CYAN}${BOLD}"
echo "  ╔═══════════════════════════════════════════╗"
echo "  ║       CodeLens AI  — Multi-LLM Review     ║"
echo "  ╚═══════════════════════════════════════════╝"
echo -e "${NC}"

# ── check .env ────────────────────────────────
if [ ! -f "$BACKEND_DIR/.env" ]; then
    cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
    echo -e "${RED}  ⚠  Created backend/.env — add your API keys first!${NC}"
    exit 1
fi

# Check at least one LLM key is set
source "$BACKEND_DIR/.env"
if [ -z "$OPENAI_API_KEY" ] && [ -z "$ANTHROPIC_API_KEY" ] && [ -z "$GOOGLE_API_KEY" ]; then
    echo -e "${RED}  ✗ No API keys found in backend/.env${NC}"
    echo -e "     Set at least OPENAI_API_KEY or ANTHROPIC_API_KEY"
    exit 1
fi

# ── free ports ────────────────────────────────
echo -e "${CYAN}  Freeing ports $BACKEND_PORT and $FRONTEND_PORT...${NC}"
kill_port $BACKEND_PORT
kill_port $FRONTEND_PORT
sleep 1

# ── backend setup ─────────────────────────────
echo -e "${CYAN}  Setting up backend...${NC}"
cd "$BACKEND_DIR"

if [ ! -d "venv" ]; then
    echo "     Creating Python virtual environment..."
    python3 -m venv venv
fi

# Install/update dependencies silently
./venv/bin/pip install -r requirements.txt -q --disable-pip-version-check 2>&1 | grep -v "already satisfied" || true

echo -e "${CYAN}  Starting backend on http://localhost:$BACKEND_PORT${NC}"
./venv/bin/uvicorn main:app --host 0.0.0.0 --port $BACKEND_PORT --reload \
    > /tmp/codelens-backend.log 2>&1 &
BACKEND_PID=$!

wait_for_port $BACKEND_PORT "Backend API" || { cat /tmp/codelens-backend.log; exit 1; }

# ── frontend setup ────────────────────────────
echo -e "${CYAN}  Setting up frontend...${NC}"
cd "$FRONTEND_DIR"

if [ ! -d "node_modules" ]; then
    echo "     Installing Node.js dependencies (first run only)..."
    npm install --silent 2>/dev/null
fi

echo -e "${CYAN}  Starting frontend on http://localhost:$FRONTEND_PORT${NC}"
npm run dev -- --port $FRONTEND_PORT --host \
    > /tmp/codelens-frontend.log 2>&1 &
FRONTEND_PID=$!

wait_for_port $FRONTEND_PORT "Frontend UI" || { cat /tmp/codelens-frontend.log; exit 1; }

# ── ready ─────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}  ╔═══════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}${BOLD}  ║   CodeLens AI is LIVE!                        ║${NC}"
echo -e "${GREEN}${BOLD}  ║                                               ║${NC}"
echo -e "${GREEN}${BOLD}  ║   App:      http://localhost:$FRONTEND_PORT           ║${NC}"
echo -e "${GREEN}${BOLD}  ║   API docs: http://localhost:$BACKEND_PORT/docs      ║${NC}"
echo -e "${GREEN}${BOLD}  ╚═══════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  Press ${BOLD}Ctrl+C${NC} to stop both servers."
echo ""

# ── tail logs for live output ─────────────────
tail -f /tmp/codelens-backend.log /tmp/codelens-frontend.log &
TAIL_PID=$!

wait $BACKEND_PID
kill $TAIL_PID 2>/dev/null
