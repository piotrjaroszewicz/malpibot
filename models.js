// ╔══════════════════════════════════════════════════════════════╗
// ║         DISCORD LOGGER BOT — db/models.js                  ║
// ║         Schematy MongoDB: Log + Statystyki                  ║
// ╚══════════════════════════════════════════════════════════════╝
const mongoose = require("mongoose");

// ════════════════════════════════════════════════════════════════
//  MODEL: LOG — każde zdarzenie jako osobny dokument
// ════════════════════════════════════════════════════════════════
const logSchema = new mongoose.Schema(
  {
    guildId:   { type: String, required: true, index: true },
    guildName: { type: String },

    // Kategoria zdarzenia (message, member, voice, channel, role, server, automod...)
    category: {
      type: String,
      required: true,
      enum: [
        "message", "reaction", "member", "voice",
        "channel", "thread", "role", "emoji",
        "invite", "server", "automod", "scheduled_event",
        "stage", "webhook", "boost", "presence",
      ],
      index: true,
    },

    // Typ konkretnego zdarzenia (messageDelete, voiceMute, memberBan...)
    action: { type: String, required: true, index: true },

    // Użytkownik, który wywołał zdarzenie
    userId:       { type: String, index: true },
    userTag:      { type: String },
    userAvatar:   { type: String },

    // Cel zdarzenia (np. moderowany użytkownik)
    targetId:     { type: String, index: true },
    targetTag:    { type: String },

    // Kanał, na którym nastąpiło zdarzenie
    channelId:    { type: String, index: true },
    channelName:  { type: String },

    // Treść (np. usunięta wiadomość)
    content:      { type: String },
    contentBefore:{ type: String },
    contentAfter: { type: String },

    // Dodatkowe dane specyficzne dla zdarzenia
    extra: { type: mongoose.Schema.Types.Mixed },

    // Timestamp zdarzenia
    timestamp: { type: Date, default: Date.now, index: true },
  },
  {
    collection: "logs",
    timestamps: false,
  }
);

// Indeks złożony do szybkiego filtrowania
logSchema.index({ guildId: 1, category: 1, timestamp: -1 });
logSchema.index({ guildId: 1, userId: 1, timestamp: -1 });
logSchema.index({ guildId: 1, action: 1, timestamp: -1 });

// ════════════════════════════════════════════════════════════════
//  MODEL: STATS — statystyki per użytkownik per serwer
// ════════════════════════════════════════════════════════════════
const statsSchema = new mongoose.Schema(
  {
    guildId:   { type: String, required: true, index: true },
    guildName: { type: String },
    userId:    { type: String, required: true, index: true },
    userTag:   { type: String },

    // Wiadomości
    messages: {
      total:   { type: Number, default: 0 },
      deleted: { type: Number, default: 0 },
      edited:  { type: Number, default: 0 },
    },

    // Reakcje
    reactions: {
      added:   { type: Number, default: 0 },
      removed: { type: Number, default: 0 },
    },

    // Kanały głosowe
    voice: {
      joins:          { type: Number, default: 0 },
      leaves:         { type: Number, default: 0 },
      selfMutes:      { type: Number, default: 0 },
      selfDeafs:      { type: Number, default: 0 },
      serverMutes:    { type: Number, default: 0 },
      serverDeafs:    { type: Number, default: 0 },
      streamings:     { type: Number, default: 0 },
      cameraToggles:  { type: Number, default: 0 },
    },

    // Moderacja
    moderation: {
      bansReceived:     { type: Number, default: 0 },
      unbansReceived:   { type: Number, default: 0 },
      timeoutsReceived: { type: Number, default: 0 },
      rolesAdded:       { type: Number, default: 0 },
      rolesRemoved:     { type: Number, default: 0 },
      nicknameChanges:  { type: Number, default: 0 },
    },

    // Statusy
    presence: {
      onlineCount:    { type: Number, default: 0 },
      offlineCount:   { type: Number, default: 0 },
      idleCount:      { type: Number, default: 0 },
      dndCount:       { type: Number, default: 0 },
      activityChanges:{ type: Number, default: 0 },
    },

    // Boosting
    boosts: {
      total:   { type: Number, default: 0 },
      current: { type: Boolean, default: false },
    },

    // Daty
    firstSeen: { type: Date, default: Date.now },
    lastSeen:  { type: Date, default: Date.now },
  },
  {
    collection: "stats",
    timestamps: true,
  }
);

statsSchema.index({ guildId: 1, userId: 1 }, { unique: true });

// ════════════════════════════════════════════════════════════════
//  MODEL: DB_META — metadata bazy (wersja, daty resetu)
// ════════════════════════════════════════════════════════════════
const dbMetaSchema = new mongoose.Schema(
  {
    guildId:    { type: String, required: true, unique: true },
    guildName:  { type: String },
    version:    { type: Number, default: 1 },
    resetCount: { type: Number, default: 0 },
    createdAt:  { type: Date, default: Date.now },
    lastReset:  { type: Date },
    resetBy:    { type: String },   // userTag kto zresetował
    totalLogs:  { type: Number, default: 0 },
    healthy:    { type: Boolean, default: true },
  },
  { collection: "db_meta" }
);

module.exports = {
  Log:    mongoose.model("Log",    logSchema),
  Stats:  mongoose.model("Stats",  statsSchema),
  DbMeta: mongoose.model("DbMeta", dbMetaSchema),
};
