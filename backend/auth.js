// Konto-System für ASFIT: E-Mail-Registrierung/-Login plus "Weiter mit Google/Apple".
// Postgres (Render, DATABASE_URL) hält nur das Nötigste: E-Mail, Name, Passwort-Hash,
// Premium-Status. Die Fitness-Daten bleiben weiterhin lokal auf dem Gerät.
// JWTs (HS256, Secret in AUTH_JWT_SECRET) laufen 180 Tage; die App erneuert bei jedem Start.
import pg from "pg";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify, createRemoteJWKSet, decodeJwt } from "jose";
import { notifyAdmin, sendWelcomeEmail, sendResetCode, resetMailReady } from "./notify.js";
import crypto from "crypto";

const DATABASE_URL = process.env.DATABASE_URL || "";
const JWT_SECRET = process.env.AUTH_JWT_SECRET || "";
const GOOGLE_CLIENT_IDS = (process.env.GOOGLE_CLIENT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
const APPLE_CLIENT_IDS = (process.env.APPLE_CLIENT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);

export const authEnabled = () => Boolean(DATABASE_URL && JWT_SECRET);

export const pool = DATABASE_URL
  ? new pg.Pool({ connectionString: DATABASE_URL, ssl: DATABASE_URL.includes("render.com") ? { rejectUnauthorized: false } : undefined, max: 5, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 })
  : null;
// Bricht eine ruhende Datenbankverbindung ab (Wartung, Netzwerk), meldet pg das als "error"-Ereignis.
// Ohne diesen Empfänger würde Node den ganzen Server beenden; so wird nur protokolliert und neu verbunden.
if (pool) pool.on("error", (e) => console.error("[db] idle client error:", e.message));

export async function initAuthDb() {
  if (!pool) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    pw_hash TEXT,
    provider TEXT NOT NULL DEFAULT 'email',
    google_sub TEXT UNIQUE,
    apple_sub TEXT UNIQUE,
    premium_plan TEXT,
    premium_until TIMESTAMPTZ,
    premium_cancelled BOOLEAN NOT NULL DEFAULT FALSE,
    stripe_customer TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  // Google-Play-Kauf-Token des Nutzers (für die erneute Prüfung beim App-Start, siehe playBilling.js)
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS play_token TEXT");
  // Apple-Original-Transaktions-ID (für die erneute Abo-Prüfung beim App-Start, siehe appleBilling.js)
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS apple_otid TEXT");
  // Token-Version: wird beim Passwort-Reset erhöht → alle alten Anmeldungen (auch gestohlene Tokens) werden ungültig
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0");
  // Geräte, auf denen die Gratis-Testphase schon einmal lief: verhindert, dass man mit einem
  // neuen Konto auf demselben Gerät noch einmal gratis testet (siehe billing.js).
  // Passwort zurücksetzen: ein Code je E-Mail (nur als Hash), 15 Minuten gültig, höchstens 5 Versuche
  await pool.query(`CREATE TABLE IF NOT EXISTS password_resets (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    tries INTEGER NOT NULL DEFAULT 0
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS trial_devices (
    device_id TEXT PRIMARY KEY,
    user_id INTEGER,
    used_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
}

const secretKey = () => new TextEncoder().encode(JWT_SECRET);
const normEmail = (e) => String(e || "").trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 160;

async function signToken(userId, tv = 0) {
  return new SignJWT({ uid: userId, tv: Number(tv) || 0 }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("180d").sign(secretKey());
}
const tokenFor = (row) => signToken(row.id, row.token_version);

// Token nur gültig, wenn das Konto noch existiert und die Token-Version stimmt (alte Tokens ohne "tv" = Version 0)
async function tokenStillValid(payload) {
  const r = await pool.query("SELECT token_version FROM users WHERE id=$1", [Number(payload.uid)]);
  return Boolean(r.rows[0]) && Number(r.rows[0].token_version || 0) === Number(payload.tv || 0);
}

// Der Teil des Nutzers, den die App sehen darf (nie der Passwort-Hash)
function publicUser(row) {
  const until = row.premium_until ? new Date(row.premium_until).getTime() : null;
  const active = Boolean(row.premium_plan && until && until > Date.now());
  return {
    id: row.id,
    email: row.email,
    name: row.name || "",
    provider: row.provider,
    premium: active ? { plan: row.premium_plan, renews: until, cancelled: row.premium_cancelled } : null,
  };
}

async function userById(id) {
  const r = await pool.query("SELECT * FROM users WHERE id=$1", [id]);
  return r.rows[0] || null;
}

// Bearer-Token prüfen; hängt req.userId an. Für Routen, die ein Konto verlangen.
export async function requireAuth(req, res, next) {
  try {
    if (!authEnabled()) return res.status(503).json({ error: "auth_disabled" });
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!m) return res.status(401).json({ error: "no_token" });
    const { payload } = await jwtVerify(m[1], secretKey(), { algorithms: ["HS256"] });
    req.userId = Number(payload.uid);
    if (!req.userId) return res.status(401).json({ error: "bad_token" });
    if (!(await tokenStillValid(payload))) return res.status(401).json({ error: "bad_token" });
    next();
  } catch {
    res.status(401).json({ error: "bad_token" });
  }
}

// Bearer-Token prüfen, ohne die Anfrage abzuweisen: Nutzer-ID oder null (für Routen, die auch ohne Konto laufen)
export async function optionalUserId(req) {
  try {
    if (!authEnabled()) return null;
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
    if (!m) return null;
    const { payload } = await jwtVerify(m[1], secretKey(), { algorithms: ["HS256"] });
    if (!Number(payload.uid) || !(await tokenStillValid(payload))) return null;
    return Number(payload.uid);
  } catch {
    return null;
  }
}

// Einfache Bremse gegen Passwort-Raten: pro IP höchstens 20 Auth-Versuche je 10 Minuten
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const a = attempts.get(ip) || [];
  const fresh = a.filter((t) => now - t < 10 * 60 * 1000);
  fresh.push(now);
  attempts.set(ip, fresh);
  if (attempts.size > 5000) {
    // Speicher-Schutz: nur die ältesten Einträge entfernen (nicht alle — sonst liesse sich die Sperre mit vielen IPs zurücksetzen)
    let i = 0;
    for (const k of attempts.keys()) { if (i++ >= 1000) break; attempts.delete(k); }
  }
  return fresh.length > 20;
}

// Sperre pro Konto: nach 10 falschen Passwörtern in 15 Minuten ist die E-Mail 15 Minuten gesperrt (egal von welcher IP)
const failsByEmail = new Map();
const codesSent = new Map(); // E-Mail → Zeitpunkte der verschickten Reset-Codes
function emailLocked(email) {
  const now = Date.now();
  const a = (failsByEmail.get(email) || []).filter((t) => now - t < 15 * 60 * 1000);
  failsByEmail.set(email, a);
  return a.length >= 10;
}
// Fehlversuch merken, protokollieren und bei auffällig vielen Fehlschlägen den Betreiber alarmieren
const recentFails = [];
let lastAlarm = 0;
function noteFailure(kind, email, ip) {
  const now = Date.now();
  if (email) {
    failsByEmail.set(email, [...(failsByEmail.get(email) || []), now].slice(-20));
    if (failsByEmail.size > 20000) { let i = 0; for (const k of failsByEmail.keys()) { if (i++ >= 4000) break; failsByEmail.delete(k); } }
  }
  const masked = email ? email.replace(/^(.{2}).*(@.*)$/, "$1***$2") : "-";
  console.warn("[security]", kind, "fehlgeschlagen", masked, "ip", ip);
  recentFails.push(now);
  while (recentFails.length && now - recentFails[0] > 10 * 60 * 1000) recentFails.shift();
  if (recentFails.length >= 50 && now - lastAlarm > 60 * 60 * 1000) {
    lastAlarm = now;
    notifyAdmin("security", { info: recentFails.length + " fehlgeschlagene Anmelde-/Reset-Versuche in 10 Minuten (zuletzt: " + kind + ", IP " + ip + ")" });
  }
}

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const APPLE_JWKS = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

export function mountAuth(app) {
  // Was ist konfiguriert? Die App blendet Google/Apple-Knöpfe danach ein oder aus.
  app.get("/api/auth/config", (_req, res) =>
    res.json({ enabled: authEnabled(), google: GOOGLE_CLIENT_IDS.length > 0, apple: APPLE_CLIENT_IDS.length > 0, googleClientId: GOOGLE_CLIENT_IDS[0] || null })
  );

  if (!authEnabled()) return;

  app.post("/api/auth/register", async (req, res) => {
    try {
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      const email = normEmail(req.body && req.body.email);
      const password = String((req.body && req.body.password) || "");
      const name = String((req.body && req.body.name) || "").slice(0, 60);
      if (!validEmail(email)) return res.status(400).json({ error: "bad_email" });
      if (password.length < 8 || password.length > 200) return res.status(400).json({ error: "weak_password" });
      const hash = await bcrypt.hash(password, 11);
      const r = await pool.query(
        "INSERT INTO users (email, name, pw_hash, provider) VALUES ($1,$2,$3,'email') ON CONFLICT (email) DO NOTHING RETURNING *",
        [email, name, hash]
      );
      if (!r.rows[0]) return res.status(409).json({ error: "email_taken" });
      // Betreiber sofort informieren (ohne zu warten; Fehler stören die Antwort nicht)
      notifyAdmin("user_new", { id: r.rows[0].id, email: r.rows[0].email, name: r.rows[0].name, provider: "email" });
      sendWelcomeEmail(r.rows[0], req.body && req.body.lang); // Willkommens-Mail in der App-Sprache (wartet nicht, wirft nie)
      res.json({ token: await tokenFor(r.rows[0]), user: publicUser(r.rows[0]) });
    } catch (e) {
      console.error("register:", e.message);
      res.status(500).json({ error: "server" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      const email = normEmail(req.body && req.body.email);
      const password = String((req.body && req.body.password) || "");
      if (emailLocked(email)) return res.status(429).json({ error: "too_many" });
      const r = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
      const u = r.rows[0];
      if (!u || !u.pw_hash || !(await bcrypt.compare(password, u.pw_hash))) {
        noteFailure("login", email, req.ip);
        return res.status(401).json({ error: "wrong_login" });
      }
      res.json({ token: await tokenFor(u), user: publicUser(u) });
    } catch (e) {
      console.error("login:", e.message);
      res.status(500).json({ error: "server" });
    }
  });

  // Passwort vergessen: Code per E-Mail anfordern. Antwortet immer gleich (verrät nicht, ob es das Konto gibt).
  app.post("/api/auth/forgot", async (req, res) => {
    try {
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      if (!resetMailReady()) return res.status(503).json({ error: "mail_unavailable" });
      const email = normEmail(req.body && req.body.email);
      if (!validEmail(email)) return res.status(400).json({ error: "bad_email" });
      const now = Date.now();
      const sent = (codesSent.get(email) || []).filter((t) => now - t < 60 * 60 * 1000);
      if (sent.length >= 3) return res.json({ ok: true }); // gleiche Antwort, aber kein neuer Code
      codesSent.set(email, [...sent, now]);
      if (codesSent.size > 20000) { let i = 0; for (const k of codesSent.keys()) { if (i++ >= 4000) break; codesSent.delete(k); } }
      const r = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
      if (r.rows[0]) {
        const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
        const hash = await bcrypt.hash(code, 10);
        const exp = new Date(Date.now() + 15 * 60 * 1000);
        await pool.query(
          "INSERT INTO password_resets (email, code_hash, expires_at, tries) VALUES ($1,$2,$3,0) ON CONFLICT (email) DO UPDATE SET code_hash=$2, expires_at=$3, tries=0",
          [email, hash, exp]
        );
        sendResetCode(email, code, req.body && req.body.lang).catch(() => {}); // nicht warten: Antwortzeit verrät nicht, ob es das Konto gibt
      }
      res.json({ ok: true });
    } catch (e) {
      console.error("forgot:", e.message);
      res.status(500).json({ error: "server" });
    }
  });

  // Code + neues Passwort: setzt das Passwort und meldet direkt an
  app.post("/api/auth/reset", async (req, res) => {
    try {
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      const email = normEmail(req.body && req.body.email);
      const code = String((req.body && req.body.code) || "").replace(/\D/g, "");
      const password = String((req.body && req.body.password) || "");
      if (password.length < 8 || password.length > 200) return res.status(400).json({ error: "weak_password" });
      const r = await pool.query("SELECT * FROM password_resets WHERE email=$1", [email]);
      const row = r.rows[0];
      if (!row || new Date(row.expires_at).getTime() < Date.now() || row.tries >= 5) return res.status(400).json({ error: "bad_code" });
      if (code.length !== 6 || !(await bcrypt.compare(code, row.code_hash))) {
        await pool.query("UPDATE password_resets SET tries = tries + 1 WHERE email=$1", [email]);
        noteFailure("reset", email, req.ip);
        return res.status(400).json({ error: "bad_code" });
      }
      const hash = await bcrypt.hash(password, 11);
      // Neues Passwort + Token-Version erhöhen: alle anderen Geräte/Tokens werden abgemeldet
      const u = await pool.query("UPDATE users SET pw_hash=$2, token_version = token_version + 1 WHERE email=$1 RETURNING *", [email, hash]);
      await pool.query("DELETE FROM password_resets WHERE email=$1", [email]);
      if (!u.rows[0]) return res.status(400).json({ error: "bad_code" });
      failsByEmail.delete(email);
      res.json({ token: await tokenFor(u.rows[0]), user: publicUser(u.rows[0]) });
    } catch (e) {
      console.error("reset:", e.message);
      res.status(500).json({ error: "server" });
    }
  });

  // "Weiter mit Google": die App schickt das ID-Token von Google Identity Services;
  // hier wird Signatur + Zielgruppe (unsere Client-ID) geprüft, dann Konto angelegt/gefunden.
  app.post("/api/auth/google", async (req, res) => {
    try {
      if (!GOOGLE_CLIENT_IDS.length) return res.status(503).json({ error: "not_configured" });
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      const idToken = String((req.body && req.body.idToken) || "");
      const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: GOOGLE_CLIENT_IDS });
      const email = normEmail(payload.email);
      if (!validEmail(email) || payload.email_verified === false) return res.status(401).json({ error: "bad_google" });
      const r = await pool.query(
        `INSERT INTO users (email, name, provider, google_sub) VALUES ($1,$2,'google',$3)
         ON CONFLICT (email) DO UPDATE SET
           google_sub=COALESCE(users.google_sub, EXCLUDED.google_sub),
           name=CASE WHEN users.name='' THEN EXCLUDED.name ELSE users.name END,
           -- Erstes Verknüpfen mit Google: Google hat die E-Mail bestätigt, ein vorher gesetztes Passwort nicht.
           -- Das Passwort wird darum ungültig und alte Anmeldungen enden — ein Angreifer, der die Adresse
           -- vorab registriert hat, verliert so den Zugang. Der echte Inhaber kann jederzeit ein neues Passwort setzen.
           pw_hash=CASE WHEN users.google_sub IS NULL THEN NULL ELSE users.pw_hash END,
           token_version=CASE WHEN users.google_sub IS NULL AND users.pw_hash IS NOT NULL THEN users.token_version + 1 ELSE users.token_version END
         RETURNING *, (xmax = 0) AS inserted`,
        [email, String(payload.name || "").slice(0, 60), String(payload.sub)]
      );
      if (r.rows[0] && r.rows[0].google_sub !== String(payload.sub)) return res.status(409).json({ error: "other_google" }); // E-Mail gehört schon zu einem anderen Google-Konto
      // xmax = 0 heisst: die Zeile wurde gerade neu angelegt (kein vorhandenes Konto) → Betreiber informieren
      if (r.rows[0] && r.rows[0].inserted) { notifyAdmin("user_new", { id: r.rows[0].id, email: r.rows[0].email, name: r.rows[0].name, provider: "google" }); sendWelcomeEmail(r.rows[0], req.body && req.body.lang); }
      res.json({ token: await tokenFor(r.rows[0]), user: publicUser(r.rows[0]) });
    } catch (e) {
      console.error("google:", e.message);
      res.status(401).json({ error: "bad_google" });
    }
  });

  // "Weiter mit Apple": gleiche Idee mit Apples identityToken
  app.post("/api/auth/apple", async (req, res) => {
    try {
      if (!APPLE_CLIENT_IDS.length) return res.status(503).json({ error: "not_configured" });
      if (tooMany(req.ip)) return res.status(429).json({ error: "too_many" });
      const idToken = String((req.body && req.body.identityToken) || "");
      const { payload } = await jwtVerify(idToken, APPLE_JWKS, { issuer: "https://appleid.apple.com", audience: APPLE_CLIENT_IDS });
      // Apple liefert die E-Mail nur beim allerersten Login mit; danach identifiziert "sub"
      const sub = String(payload.sub);
      const email = normEmail(payload.email || ""); // nur die von Apple signierte Adresse, nie eine aus der Anfrage
      const appleVerified = payload.email_verified === true || payload.email_verified === "true";
      const bySub = await pool.query("SELECT * FROM users WHERE apple_sub=$1", [sub]);
      let u = bySub.rows[0];
      if (!u) {
        if (!validEmail(email) || !appleVerified) return res.status(401).json({ error: "bad_apple" });
        const name = String((req.body && req.body.name) || "").slice(0, 60);
        const r = await pool.query(
          `INSERT INTO users (email, name, provider, apple_sub) VALUES ($1,$2,'apple',$3)
           ON CONFLICT (email) DO UPDATE SET
             apple_sub=COALESCE(users.apple_sub, EXCLUDED.apple_sub),
             pw_hash=CASE WHEN users.apple_sub IS NULL THEN NULL ELSE users.pw_hash END,
             token_version=CASE WHEN users.apple_sub IS NULL AND users.pw_hash IS NOT NULL THEN users.token_version + 1 ELSE users.token_version END
           RETURNING *, (xmax = 0) AS inserted`,
          [email, name, sub]
        );
        u = r.rows[0];
        if (u && u.inserted) { notifyAdmin("user_new", { id: u.id, email: u.email, name: u.name, provider: "apple" }); sendWelcomeEmail(u, req.body && req.body.lang); }
      }
      if (u.apple_sub !== sub) return res.status(409).json({ error: "other_apple" });
      res.json({ token: await tokenFor(u), user: publicUser(u) });
    } catch (e) {
      console.error("apple:", e.message);
      res.status(401).json({ error: "bad_apple" });
    }
  });

  // Aktueller Stand (inkl. Premium vom Server) — die App ruft das beim Start auf
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    const u = await userById(req.userId);
    if (!u) return res.status(401).json({ error: "gone" });
    res.json({ user: publicUser(u) });
  });

  // Konto löschen (von Apple fürs Review verlangt; auch sonst richtig so)
  app.delete("/api/auth/account", requireAuth, async (req, res) => {
    await pool.query("DELETE FROM users WHERE id=$1", [req.userId]);
    res.json({ ok: true });
  });
}
