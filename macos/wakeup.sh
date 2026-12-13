#!/bin/bash
# Run by sleepwatcher (linked as ~/.wakeup) each time the Mac wakes.
# AltTab's trackpad gesture often stops working after sleep; restarting fixes it.
sleep 5
if pgrep -x AltTab >/dev/null; then
  killall AltTab
  sleep 2
  open -a AltTab
fi
