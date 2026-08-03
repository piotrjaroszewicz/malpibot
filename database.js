// ╔══════════════════════════════════════════════════════════════╗
// ║         DISCORD LOGGER BOT — db/database.js                ║
// ║         Połączenie z MongoDB + helpery zapisu               ║
// ╚══════════════════════════════════════════════════════════════╝
const mongoose = require("mongoose");
const { Log, Stats, DbMeta } = require("./models");

// ─── POŁĄCZENIE ───────────────────────────────────────────────────────────────
async function connect(uri) {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log("  ✅ MongoDB połączono pomyślnie");
  } catch (err) {
    console.error("  ❌ MongoDB błąd połączenia:", err.message);
    process.exit(1);
  }

  mongoose.connection.on("disconnected", () =>
    console.warn("  ⚠️  MongoDB rozłączono — próba ponownego połączenia...")
  );
  mongoose.connection.on("reconnected", () =>
    console.log("  ✅ MongoDB ponownie połączono")
  );
}

// ─── ZAPISZ LOG ───────────────────────────────────────────────────────────────
async function saveLog(data) {
  try {
    const doc = await Log.create(data);
    // Aktualizuj licznik w meta
    await DbMeta.updateOne(
      { guildId: data.guildId },
      { $inc: { totalLogs: 1 }, $set: { guildName: data.guildName } },
      { upsert: true }
    );
    return doc;
  } catch (err) {
    console.error("[DB] Błąd zapisu logu:", err.message);
    return null;
  }
}

// ─── AKTUALIZUJ STATYSTYKI ────────────────────────────────────────────────────
async function updateStats(guildId, guildName, userId, userTag, updateObj) {
  if (!userId) return;
  try {
    await Stats.findOneAndUpdate(
      { guildId, userId },
      {
        $set:  { guildName, userTag, lastSeen: new Date() },
        $inc:  updateObj,
        $setOnInsert: { firstSeen: new Date() },
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error("[DB] Błąd aktualizacji statystyk:", err.message);
  }
}

// ─── RESET BAZY DANYCH ────────────────────────────────────────────────────────
/**
 * Usuwa WSZYSTKIE logi i statystyki dla danego serwera
 * i tworzy świeży rekord meta.
 * @returns {{ logsDeleted, statsDeleted, meta }}
 */
async function resetDatabase(guildId, guildName, resetByTag) {
  const [logsRes, statsRes] = await Promise.all([
    Log.deleteMany({ guildId }),
    Stats.deleteMany({ guildId }),
  ]);

  const meta = await DbMeta.findOneAndUpdate(
    { guildId },
    {
      $set: {
        guildName,
        version:   1,
        healthy:   true,
        lastReset: new Date(),
        resetBy:   resetByTag,
        totalLogs: 0,
      },
      $inc: { resetCount: 1 },
    },
    { upsert: true, new: true }
  );

  return {
    logsDeleted:  logsRes.deletedCount,
    statsDeleted: statsRes.deletedCount,
    meta,
  };
}

// ─── TEST ZGODNOŚCI BAZY ──────────────────────────────────────────────────────
/**
 * Sprawdza:
 * 1. Połączenie z MongoDB
 * 2. Czy kolekcje istnieją i mają dane
 * 3. Czy indeksy są poprawne
 * 4. Czy zapytania działają
 * 5. Szybkość odpowiedzi
 * @returns {TestResult[]}
 */
async function testDatabase(guildId) {
  const results = [];
  const t = (name, status, detail = "") => results.push({ name, status, detail });

  // 1. Ping MongoDB
  const pingStart = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    t("Połączenie MongoDB", "✅", `${Date.now() - pingStart}ms`);
  } catch (e) {
    t("Połączenie MongoDB", "❌", e.message);
    return results;
  }

  // 2. Stan połączenia
  const states = { 0: "rozłączono", 1: "połączono", 2: "łączenie", 3: "rozłączanie" };
  const state  = mongoose.connection.readyState;
  t("Stan połączenia", state === 1 ? "✅" : "⚠️", states[state] ?? "nieznany");

  // 3. Kolekcja logs
  try {
    const logCount = await Log.countDocuments({ guildId });
    const lastLog  = await Log.findOne({ guildId }).sort({ timestamp: -1 }).lean();
    t(
      "Kolekcja: logs",
      "✅",
      `${logCount} dokumentów${lastLog ? ` | ostatni: ${lastLog.action} (${new Date(lastLog.timestamp).toLocaleString("pl-PL")})` : ""}`
    );
  } catch (e) {
    t("Kolekcja: logs", "❌", e.message);
  }

  // 4. Kolekcja stats
  try {
    const statCount  = await Stats.countDocuments({ guildId });
    const topUser    = await Stats.findOne({ guildId }).sort({ "messages.total": -1 }).lean();
    t(
      "Kolekcja: stats",
      "✅",
      `${statCount} użytkowników${topUser ? ` | top: ${topUser.userTag} (${topUser.messages.total} wiad.)` : ""}`
    );
  } catch (e) {
    t("Kolekcja: stats", "❌", e.message);
  }

  // 5. Kolekcja db_meta
  try {
    const meta = await DbMeta.findOne({ guildId }).lean();
    if (meta) {
      t(
        "Kolekcja: db_meta",
        "✅",
        `v${meta.version} | resetów: ${meta.resetCount} | łącznie logów: ${meta.totalLogs}`
      );
    } else {
      t("Kolekcja: db_meta", "⚠️", "Brak rekordu meta — bot nigdy nie zapisał logu dla tego serwera");
    }
  } catch (e) {
    t("Kolekcja: db_meta", "❌", e.message);
  }

  // 6. Test zapisu
  try {
    const writeStart = Date.now();
    const testDoc = await Log.create({
      guildId,
      guildName: "TEST",
      category:  "message",
      action:    "_db_test_write",
      timestamp: new Date(),
      extra:     { test: true },
    });
    const writeTime = Date.now() - writeStart;
    await Log.deleteOne({ _id: testDoc._id });
    t("Test zapisu (Log)", "✅", `${writeTime}ms`);
  } catch (e) {
    t("Test zapisu (Log)", "❌", e.message);
  }

  // 7. Test odczytu z indeksem
  try {
    const readStart = Date.now();
    await Log.find({ guildId }).sort({ timestamp: -1 }).limit(1).lean();
    t("Test odczytu z indeksem", "✅", `${Date.now() - readStart}ms`);
  } catch (e) {
    t("Test odczytu z indeksem", "❌", e.message);
  }

  // 8. Test agregacji
  try {
    const aggStart = Date.now();
    await Log.aggregate([
      { $match: { guildId } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort:  { count: -1 } },
      { $limit: 5 },
    ]);
    t("Test agregacji", "✅", `${Date.now() - aggStart}ms`);
  } catch (e) {
    t("Test agregacji", "❌", e.message);
  }

  // 9. Indeksy kolekcji logs
  try {
    const indexes = await Log.collection.indexes();
    t("Indeksy kolekcji logs", "✅", `${indexes.length} indeksów`);
  } catch (e) {
    t("Indeksy kolekcji logs", "⚠️", e.message);
  }

  // 10. Rozmiar bazy
  try {
    const stats = await mongoose.connection.db.stats();
    const mb    = (stats.dataSize / 1024 / 1024).toFixed(2);
    t("Rozmiar bazy danych", "✅", `${mb} MB (${stats.collections} kolekcji)`);
  } catch (e) {
    t("Rozmiar bazy danych", "⚠️", e.message);
  }

  return results;
}

// ─── POBIERZ STATYSTYKI SERWERA ───────────────────────────────────────────────
async function getGuildStats(guildId) {
  const [logsByCategory, totalLogs, totalUsers, meta] = await Promise.all([
    Log.aggregate([
      { $match: { guildId } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort:  { count: -1 } },
    ]),
    Log.countDocuments({ guildId }),
    Stats.countDocuments({ guildId }),
    DbMeta.findOne({ guildId }).lean(),
  ]);
  return { logsByCategory, totalLogs, totalUsers, meta };
}

module.exports = { connect, saveLog, updateStats, resetDatabase, testDatabase, getGuildStats };
