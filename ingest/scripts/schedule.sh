#!/bin/sh
# Install or remove the nightly ingest as a macOS launchd job.
#
#   ingest/scripts/schedule.sh install    # runs at 1am, 7am and 1pm local time
#   ingest/scripts/schedule.sh uninstall
#   ingest/scripts/schedule.sh status
#
# NBA.com blocks most cloud servers, so the ingest runs on this Mac. launchd runs a
# missed job when the Mac wakes, and `uv run ingest` catches up any skipped days.
set -eu

LABEL="com.dimes.ingest"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/dimes-ingest.log"
INGEST_DIR="$(cd "$(dirname "$0")/.." && pwd)"
UV="$(command -v uv)"

case "${1:-}" in
  install)
    mkdir -p "$(dirname "$PLIST")" "$(dirname "$LOG")"
    cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>$UV</string><string>run</string><string>ingest</string></array>
  <key>WorkingDirectory</key><string>$INGEST_DIR</string>
  <key>StartCalendarInterval</key>
  <array>
    <dict><key>Hour</key><integer>1</integer><key>Minute</key><integer>0</integer></dict>
    <dict><key>Hour</key><integer>7</integer><key>Minute</key><integer>0</integer></dict>
    <dict><key>Hour</key><integer>13</integer><key>Minute</key><integer>0</integer></dict>
  </array>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
EOF
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    launchctl bootstrap "gui/$(id -u)" "$PLIST"
    echo "Installed $LABEL. Log: $LOG"
    ;;
  uninstall)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "Removed $LABEL."
    ;;
  status)
    launchctl print "gui/$(id -u)/$LABEL" 2>/dev/null | grep -E "state|last exit code" || echo "$LABEL is not installed."
    if [ -f "$LOG" ]; then tail -5 "$LOG"; fi
    ;;
  *)
    echo "usage: $0 install|uninstall|status" >&2
    exit 2
    ;;
esac
