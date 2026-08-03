# 🔍 Discord Logger Bot — Ultimate Edition v2.0

Bot do logowania **dosłownie wszystkiego** na serwerze Discord.  
Każde zdarzenie trafia na kanał logów **i** do bazy **MongoDB** (logi + statystyki).

---

## 📁 Struktura projektu

```
discord-logger-bot/
├── .env                        ← tokeny i sekrety (NIE commitować!)
├── package.json
├── README.md
└── src/
    ├── index.js                ← główny plik bota (wszystkie eventy)
    ├── config.js               ← konfiguracja (kolory, eventy, filtry)
    ├── deploy-commands.js      ← rejestracja komend slash
    ├── commands/
    │   └── index.js            ← obsługa /db-reset /db-test /db-stats /stats
    └── db/
        ├── database.js         ← połączenie MongoDB + helpery
        └── models.js           ← schematy: Log, Stats, DbMeta
```

---

## ⚡ Szybki start

### 1. Instalacja zależności
```bash
npm install
```

### 2. Uzupełnij `.env`
```env
DISCORD_TOKEN=twój_token
CLIENT_ID=id_aplikacji
GUILD_ID=id_serwera
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/discord_logger
LOG_CHANNEL_ID=id_kanalu_logow
```

### 3. Zarejestruj komendy slash
```bash
npm run deploy
```
> Robi to jednorazowo (lub po zmianie komend). Komendy pojawią się na serwerze po chwili.

### 4. Uruchom bota
```bash
npm start          # produkcja
npm run dev        # development (auto-restart)
```

---

## 🗄️ MongoDB — co jest przechowywane?

### Kolekcja `logs` — każde zdarzenie jako dokument
Pola: `guildId`, `category`, `action`, `userId`, `userTag`, `channelId`, `content`, `contentBefore`, `contentAfter`, `extra`, `timestamp`

**Kategorie zdarzeń:**
| Kategoria | Zdarzenia |
|---|---|
| `message` | delete, bulkDelete, edit, typingStart |
| `reaction` | add, remove, removeAll |
| `member` | join, leave, ban, unban, nick, role, timeout, verified, avatar |
| `voice` | join, leave, move, selfMute, selfDeaf, serverMute, serverDeaf, streaming, camera, stage |
| `channel` | create, delete, update, pins |
| `thread` | create, delete, update, members |
| `role` | create, delete, update |
| `emoji` | create, delete, update, sticker* |
| `invite` | create, delete |
| `server` | guildUpdate, webhooks, integrations |
| `stage` | create, delete, update |
| `scheduled_event` | create, delete, update, userAdd, userRemove |
| `automod` | ruleCreate, ruleDelete, ruleUpdate, actionExecution |
| `boost` | add, remove |
| `presence` | statusChange, activityChange |

### Kolekcja `stats` — statystyki per użytkownik
Zlicza dla każdego użytkownika:
- wiadomości (total/deleted/edited)
- reakcje (added/removed)
- voice (joins/leaves/mutes/deafs/streaming/camera)
- moderacja (bans/unbans/timeouts/roles/nicks)
- statusy (online/offline/idle/dnd/activities)
- boosty

### Kolekcja `db_meta` — metadata bazy
Przechowuje wersję schematu, liczbę resetów, kto i kiedy resetował, łączną liczbę logów.

---

## 🎮 Komendy slash

### `/db-reset`
> 🗑️ Resetuje bazę danych — usuwa WSZYSTKIE logi i statystyki serwera

```
/db-reset potwierdzenie:True
```
- Wymaga uprawnień Administratora (lub roli z `adminRoleIds` w config.js)
- Opcja `potwierdzenie` musi być ustawiona na `True` — zabezpieczenie przed przypadkowym resetem
- Po resecie bot natychmiast zaczyna zbierać dane od nowa
- Zapisuje w `db_meta`: kto zresetował, kiedy, ile razy

**Przykładowa odpowiedź:**
```
✅ Baza danych zresetowana
🗑️ Usunięte logi:       1337
📊 Usunięte statystyki:  42 użytkowników
🔢 Liczba resetów:       3 (łącznie)
👤 Zresetował:          @admin#0001
```

---

### `/db-test`
> 🔍 Testuje zgodność i stan bazy danych — pełna diagnostyka

Wykonuje **10 testów**:
1. ✅ Ping MongoDB (ms)
2. ✅ Stan połączenia
3. ✅ Kolekcja `logs` (liczba docs, ostatni log)
4. ✅ Kolekcja `stats` (liczba użytkowników, top aktywny)
5. ✅ Kolekcja `db_meta` (wersja, resetCount, totalLogs)
6. ✅ Test zapisu (tworzy i usuwa doc testowy)
7. ✅ Test odczytu z indeksem (ms)
8. ✅ Test agregacji (ms)
9. ✅ Indeksy kolekcji logs
10. ✅ Rozmiar bazy (MB)

**Przykładowa odpowiedź:**
```
✅ Baza danych w pełni sprawna

✅ Połączenie MongoDB        12ms
✅ Stan połączenia           połączono
✅ Kolekcja: logs            1337 dokumentów | ostatni: voiceJoin
✅ Kolekcja: stats           42 użytkowników | top: user#1234 (512 wiad.)
✅ Kolekcja: db_meta         v1 | resetów: 2 | łącznie logów: 1337
✅ Test zapisu (Log)         8ms
✅ Test odczytu z indeksem   3ms
✅ Test agregacji            15ms
✅ Indeksy kolekcji logs     6 indeksów
✅ Rozmiar bazy danych       2.41 MB (3 kolekcji)

📋 Podsumowanie: ✅ 10  ⚠️ 0  ❌ 0
```

---

### `/db-stats`
> 📊 Statystyki bazy danych serwera

Wyświetla:
- łączną liczbę logów
- liczbę śledzonych użytkowników
- liczbę resetów i kto ostatnio resetował
- rozbicie logów według kategorii

---

### `/stats [uzytkownik]`
> 📈 Statystyki aktywności użytkownika

Wyświetla pełny profil aktywności: wiadomości, reakcje, voice (mute/deaf/stream/kamera), moderacja, statusy, boosting.

---

## ⚙️ Konfiguracja (`src/config.js`)

### Uprawnienia do komend DB
```js
adminRoleIds: ["123456789"], // ID ról z dostępem do /db-reset i /db-test
                             // [] = tylko Administratorzy serwera
```

### Wyłączanie zdarzeń
```js
events: {
  typingStart: false,  // domyślnie wyłączone (bardzo duże obciążenie)
  voiceMute:   true,   // śledzenie wyciszenia mikrofonu
  voiceDeaf:   true,   // śledzenie wyciszenia słuchawek
  // ...
}
```

### Filtrowanie
```js
filters: {
  ignoreBots:      true,
  ignoredChannels: ["ID_KANALU"],
  ignoredUsers:    ["ID_UZYTKOWNIKA"],
}
```

---

## 🔐 Wymagane uprawnienia bota i intenty

W **Discord Developer Portal** włącz:
- ✅ Presence Intent
- ✅ Server Members Intent
- ✅ Message Content Intent

Uprawnienia bota na serwerze:
- `View Audit Log`, `Read Messages`, `Send Messages`, `Embed Links`, `Read Message History`

---

## 🗃️ Indeksy MongoDB (automatyczne)

Kolekcja `logs` ma indeksy na:
- `guildId` + `category` + `timestamp`
- `guildId` + `userId` + `timestamp`
- `guildId` + `action` + `timestamp`

Zapewnia to szybkie filtrowanie nawet przy milionach dokumentów.
