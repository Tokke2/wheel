/**
 * ============================================================================
 * BACKSTAGE WHEELS — BEVAKNINGSPROCESS (AUTO-START + OMSTART VID UPPDATERING)
 * ============================================================================
 * Starta produktionen med:  node watchdog.js
 * (package.json "start" gör samma sak.)
 *
 * - Startar server.js och HÅLLER DEN LEVANDE: dör processen (krasch/strömavbrott)
 *   startas den automatiskt om inom 2 sekunder.
 * - Vid uppdatering ändrar servern själva sin versionfil -> avslutar snyggt ->
 *   bevakningen startar den nya versionen automatiskt (omstart vid updatering).
 * - 100 % autostart: lägg "node watchdog.js" i serverns autostart (systemd,
 *   pm2-alternativ, rc.local eller VPS-startskript) — bevakningen sköter resten.
 */
"use strict";

const { spawn } = require("child_process");
const path = require("path");

let child = null;
let shuttingDown = false;

function log(msg) {
  console.log(`[BEVAKNING ${new Date().toLocaleTimeString("sv-SE")}] ${msg}`);
}

function startServer() {
  if (shuttingDown) return;
  log("Startar Backstage Wheels-servern...");
  child = spawn(process.execPath, [path.join(__dirname, "server.js")], {
    cwd: __dirname,
    stdio: "inherit",
    env: { ...process.env, BSW_SUPERVISED: "1" }
  });
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    log(`Servern avslutades (kod ${code}, signal ${signal}) — startar om automatiskt om 2 s (autostart/omstart vid updatering).`);
    setTimeout(startServer, 2000);
  });
}

startServer();

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  log("Bevakningen stängs ner — stoppar servern snyggt.");
  try {
    if (child) child.kill("SIGTERM");
  } catch (_e) {}
  setTimeout(() => process.exit(0), 1200);
}
