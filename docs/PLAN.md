# PLAN — Quiz-pojedynek (gra w stylu Quizwania)

Dokument zbiera wszystkie ustalenia projektowe. Jest punktem odniesienia przy implementacji.
Wymagania prowadzącego: `../Frameworki_programowania_projekt_zaliczeniowy.pdf`.

---

## 1. Opis

Webowa gra quizowa dla dwóch osób, wzorowana na Quizwaniu. Gracze rozgrywają asynchroniczny pojedynek
na zmianę: 4 rundy po 3 pytania, te same pytania dla obu. Pytania i kategorie są zarządzane w panelu
administracyjnym. Aplikacja jest hostowana lokalnie w sieci LAN.

Na start jedynym trybem jest **pojedynek 1 na 1**. Kod musi pozwalać na dodanie w przyszłości innych
trybów dla większej liczby graczy, które nie muszą być turowe (zob. §5).

**Zasada nadrzędna:** proste rozwiązania, każdy fragment kodu do wyjaśnienia na prezentacji.
Projekt powstaje jednorazowo w całości, bez podziału na części i bez tagów. Potem są tylko ewentualne poprawki.

**Poza zakresem:** GitHub Actions, Docker, publikacja w internecie, konta z hasłem i rejestracją,
NextAuth, websockety, crony i zadania w tle, pytania z obrazkami.

---

## 2. Stos technologiczny

| Element | Wybór | Rola |
|---|---|---|
| Framework aplikacji (A) | **Next.js** (App Router) | strony, routing plikowy, route handlers jako REST API, middleware |
| Framework UI (B) | **Bootstrap** + **react-bootstrap** | siatka, responsywność, komponenty: Navbar, Card, Form, Table, Badge, Modal, Toast, Pagination, Spinner, Alert |
| Framework testowy (C) | **Playwright** | testy E2E (UI) i testy API (`request`) |
| Język | TypeScript | |
| Baza danych | SQLite przez **Prisma** | schemat, migracje, seed |
| Walidacja | **Zod** | wspólne schematy dla formularzy (klient) i API (serwer) |

**Konwencje:**
- identyfikatory, nazwy plików, ścieżki API i komentarze w kodzie są po **angielsku**;
- teksty UI, komunikaty błędów API i README są po **polsku**;
- adresy stron są po polsku (`/gry`, `/admin/pytania`).
- Fragmenty skopiowane z dokumentacji lub kursów oznaczamy komentarzem ze źródłem (wymóg regulaminu).

---

## 3. Tożsamość i bezpieczeństwo

### Gracz
- Na stronie `/` gracz podaje **nick**: 3–20 znaków (litery, cyfry, `_`), unikalny bez rozróżniania wielkości liter.
- Serwer tworzy rekord `Player` i ustawia ciasteczko `player` zawierające `"<playerId>.<podpis HMAC>"`.
  Ciasteczko ma flagi `httpOnly`, `sameSite=lax` i ważność 1 rok.
- Brak hasła i brak odzyskiwania: zgubione ciasteczko oznacza nowy nick, a stary przepada.

### Admin
- Logowanie jednym hasłem `ADMIN_PASSWORD` z `.env` na stronie `/admin/logowanie`.
- Po poprawnym logowaniu serwer ustawia podpisane ciasteczko `admin` (`httpOnly`, `sameSite=lax`).
- `middleware.ts` (w nowszych wersjach Next.js `proxy.ts`, zgodnie z zainstalowaną wersją) chroni:
  - `/admin/*` (poza `/admin/logowanie`): brak sesji oznacza przekierowanie na logowanie;
  - `/api/admin/*` (poza `/api/admin/login`): brak sesji oznacza **401**.
- Podpis HMAC liczymy przez Web Crypto (`crypto.subtle`) z sekretem `SESSION_SECRET`, co działa i w middleware, i w route handlers.
  Całość to ok. 30 linii w `lib/auth/session.ts`, bez bibliotek.

### Ochrona gry przed oszustwami
- API gry **nigdy nie wysyła** `correctAnswer` przed udzieleniem odpowiedzi. Odpowiedź ocenia serwer.
- Wyniki przeciwnika z rundy N są widoczne dopiero, gdy pytający gracz sam ukończył rundę N (albo gra się zakończyła).
- Endpointy `/api/admin/questions*` (zwracające poprawne odpowiedzi) są dostępne tylko dla admina.

### Zmienne środowiskowe
`.env` jest w `.gitignore`. W repozytorium leży `.env.example`:

```
DATABASE_URL="file:./dev.db"
ADMIN_PASSWORD=
SESSION_SECRET=
LOBBY_EXPIRY_MINUTES=15
GAME_EXPIRY_HOURS=72
```

Testy używają `.env.test` z `DATABASE_URL="file:./test.db"`.

### Pozostałe wymagania bezpieczeństwa
- Walidacja Zod **po stronie serwera** w każdym route handlerze, niezależnie od walidacji formularzy.
- `npm audit` z komentarzem wyniku w README.
- Brak sekretów w repo, również w historii commitów.

---

## 4. Model danych (Prisma, SQLite)

```prisma
model Category {
  id        Int        @id @default(autoincrement())
  name      String     @unique
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
  deletedAt DateTime?              // soft delete
  questions Question[]
  games     Game[]
}

model Question {
  id            Int       @id @default(autoincrement())
  text          String
  answerA       String
  answerB       String
  answerC       String
  answerD       String
  correctAnswer String              // "A" | "B" | "C" | "D"
  categoryId    Int
  category      Category  @relation(fields: [categoryId], references: [id])
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  deletedAt     DateTime?            // soft delete
  roundQuestions RoundQuestion[]
}

model Player {
  id             Int          @id @default(autoincrement())
  nick           String
  nickNormalized String       @unique   // nick.toLowerCase(), unikalność bez wielkości liter
  createdAt      DateTime     @default(now())
  gamePlayers    GamePlayer[]
  answers        Answer[]
}

model Game {
  id                  Int       @id @default(autoincrement())
  code                String    @unique   // 6 znaków, np. "K7XQ2M"
  mode                String              // "duel" (rejestr trybów, §5)
  status              String              // waiting | in_progress | finished | expired | cancelled
  endReason           String?             // completed | surrender | turn_timeout | lobby_timeout | cancelled_by_creator | cancelled_by_admin
  categoryId          Int?                // null = "Mieszane"
  category            Category? @relation(fields: [categoryId], references: [id])
  roundsCount         Int       @default(4)
  questionsPerRound   Int       @default(3)
  shuffleSeed         Int                 // deterministyczne tasowanie odpowiedzi w obrębie gry
  createdById         Int
  currentTurnPlayerId Int?                // używane przez tryby turowe; null w trybach nieturowych
  winnerId            Int?                // null = remis lub brak zwycięzcy
  createdAt           DateTime  @default(now())
  startedAt           DateTime?
  finishedAt          DateTime?
  lastActivityAt      DateTime  @default(now())
  players             GamePlayer[]
  rounds              Round[]
}

model GamePlayer {
  id       Int      @id @default(autoincrement())
  gameId   Int
  game     Game     @relation(fields: [gameId], references: [id])
  playerId Int
  player   Player   @relation(fields: [playerId], references: [id])
  seat     Int                 // 0 = twórca
  score    Int      @default(0)
  status   String   @default("active")   // active | surrendered
  joinedAt DateTime @default(now())
  @@unique([gameId, playerId])
  @@unique([gameId, seat])
}

model Round {
  id        Int             @id @default(autoincrement())
  gameId    Int
  game      Game            @relation(fields: [gameId], references: [id])
  number    Int                     // 1..roundsCount
  questions RoundQuestion[]
  @@unique([gameId, number])
}

model RoundQuestion {
  id         Int      @id @default(autoincrement())
  roundId    Int
  round      Round    @relation(fields: [roundId], references: [id])
  questionId Int
  question   Question @relation(fields: [questionId], references: [id])
  position   Int                    // 1..questionsPerRound
  answers    Answer[]
}

model Answer {
  id              Int           @id @default(autoincrement())
  roundQuestionId Int
  roundQuestion   RoundQuestion @relation(fields: [roundQuestionId], references: [id])
  playerId        Int
  player          Player        @relation(fields: [playerId], references: [id])
  chosen          String?               // "A".."D" albo null = koniec czasu
  isCorrect       Boolean
  answeredAt      DateTime      @default(now())
  @@unique([roundQuestionId, playerId])
}
```

Model z `GamePlayer`, `Round`, `RoundQuestion` i `Answer` nie zakłada liczby graczy ani turowości, więc nadaje się dla przyszłych trybów.

### Soft delete (`deletedAt`, jednakowo w `Question` i `Category`)

**Pytanie:**
- `DELETE` ustawia `deletedAt` i zwraca **204**. Ponowny `DELETE` też zwraca **204** (operacja idempotentna).
- Usunięte pytanie **zostaje na liście admina** z czerwoną plakietką „Usunięte” i wyszarzonym wierszem.
  Filtr statusu: Aktywne / Usunięte / Wszystkie (domyślnie Wszystkie).
- `GET /:id` zwraca je normalnie (200, z `deletedAt`).
- Jest tylko do odczytu: brak przycisku Edytuj, a `PUT` zwraca **409** „Nie można edytować usuniętego pytania”.
- Nie jest losowane do nowych gier, ale historia rozegranych gier dalej je pokazuje.
- Brak przywracania.

**Kategoria:**
- Jeśli ma aktywne pytania, `DELETE` zwraca **409** „Najpierw usuń lub przenieś pytania z tej kategorii”.
- W przeciwnym razie zostaje usunięta miękko:
  - znika z formularza „Nowa gra” i z selecta w formularzu pytania;
  - w adminie zostaje z plakietką „Usunięta”;
  - trwające gry w tej kategorii toczą się normalnie.

**Edycja pytania** już użytego w grach jest dozwolona. To świadome uproszczenie.

### Seed (`prisma/seed.ts`)
Kategoria **„Geografia”** z **40 pytaniami** (stolice, rzeki i jeziora, góry, kontynenty i państwa, Polska),
wszystkie w jednej kategorii, po 4 odpowiedzi każde. Poprawne odpowiedzi rozłożone na A–D.

---

## 5. Tryby gry: punkt rozszerzeń

Route handlery API nie znają reguł konkretnego trybu. Pytają tryb o decyzje.

```ts
// lib/game-modes/types.ts
interface GameMode {
  id: string;                    // "duel"
  label: string;                 // "Pojedynek 1 na 1"
  minPlayers: number;
  maxPlayers: number;
  canSurrender: boolean;
  onStart(game): Promise<void>;                       // np. losuje pytania, ustawia pierwszą turę
  canPlayerAnswer(game, playerId): boolean;            // czy ten gracz może teraz grać
  onAnswerSubmitted(game, playerId): Promise<void>;    // przesunięcie tury / rundy, zakończenie gry
  onSurrender(game, playerId): Promise<void>;
  onInactivityTimeout(game): Promise<void>;            // reakcja na 72 h bez ruchu
  getWinner(game): number | null;
}
```

- `lib/game-modes/duel.ts` to jedyna implementacja na start.
- `lib/game-modes/index.ts` to rejestr `{ duel }`, z którego korzystają API i formularz „Nowa gra”.
- Nowy tryb wymaga trzech kroków: nowy plik, wpis w rejestrze i opcja w formularzu. Model danych zostaje bez zmian.

---

## 6. Reguły pojedynku (`duel`)

### Tworzenie i dołączanie
- Gracz tworzy grę i wybiera kategorię albo **„Mieszane”** (pula ze wszystkich aktywnych kategorii).
- Wymagane jest **≥ 12 aktywnych pytań** w puli (`roundsCount × questionsPerRound`).
  W przeciwnym razie API zwraca **400**, a w UI opcja jest wyłączona z adnotacją.
- Powstaje gra `waiting` z 6-znakowym **kodem**: wielkie litery i cyfry bez `0 O 1 I L`.
  Twórca dostaje `seat 0` i widzi kod z przyciskiem „Kopiuj”.
- Drugi gracz wpisuje kod w „Dołącz do gry”. Kod działa tylko dla gier `waiting`.
- Błędy dołączania:
  - nieznany kod: **404**;
  - własna gra: **409**;
  - gra pełna lub nie `waiting`: **409**.
- Po dołączeniu drugiego gracza gra przechodzi w `in_progress` i uruchamia się `onStart`:
  - losuje **12 różnych pytań** (4 rundy × 3) i tworzy `Round` i `RoundQuestion`;
  - ustawia `startedAt`;
  - ustawia `currentTurnPlayerId` = twórca.

### Przebieg
- Kolejność tur: gracz seat 0 gra rundę 1, potem seat 1 gra rundę 1, potem seat 0 rundę 2, potem seat 1 rundę 2, i tak dalej.
- Obaj gracze dostają w danej rundzie **te same pytania**.
- Gracz na turze odpowiada na 3 pytania rundy **po jednym**:
  - `GET /turn` zwraca następne pytanie bez odpowiedzi. Odpowiedzi są przetasowane deterministycznie
    (`shuffleSeed` + id pytania), czyli identycznie dla obu graczy.
  - Klient wysyła klucz odpowiedzi (`"A".."D"`) albo `null` po upływie **15 s** (zegar tylko w przeglądarce).
  - Serwer zapisuje `Answer`, liczy `isCorrect`, aktualizuje `score` i `lastActivityAt`.
    W odpowiedzi zwraca poprawność i poprawny klucz, bo po odpowiedzi nie jest to już tajemnica.
  - Odświeżenie strony w trakcie tury pokazuje pozostałe, jeszcze nieodpowiedziane pytania.
    Odpowiedzi już udzielonej nie da się zmienić.
- Po 3. odpowiedzi tura przechodzi na drugiego gracza. Gdy obaj ukończą rundę 4, gra kończy się (`finished`, `endReason=completed`):
  - zwycięzca to gracz z większą liczbą poprawnych odpowiedzi;
  - przy równej liczbie jest **remis** (`winnerId = null`).

### Zakończenia inne niż normalne
| Sytuacja | Kto / kiedy | Wynik |
|---|---|---|
| „Anuluj czekanie na przeciwnika” | tylko twórca, tylko `waiting`, z potwierdzeniem | `cancelled`, `cancelled_by_creator`, brak zwycięzcy |
| Lobby bez przeciwnika | 15 min od utworzenia (`LOBBY_EXPIRY_MINUTES`) | `expired`, `lobby_timeout`, brak zwycięzcy |
| „Poddaj się” | uczestnik, tylko `in_progress` (także poza swoją turą), z potwierdzeniem; tylko w trybie `duel` (`canSurrender`) | `finished`, `surrender`, wygrywa przeciwnik |
| Brak ruchu 72 h | od `lastActivityAt` (`GAME_EXPIRY_HOURS`), gra `in_progress` | `expired`, `turn_timeout`, **walkower**: wygrywa gracz, który nie miał tury |
| Anulowanie przez admina | admin, gra `waiting` lub `in_progress` | `cancelled`, `cancelled_by_admin`, brak zwycięzcy |

### Wygasanie: sprawdzanie leniwe
`lib/games/expiry.ts` sprawdza i aktualizuje status gry przy każdym jej odczycie lub akcji:
lista gier gracza, szczegóły gry, tura, odpowiedź, dołączenie i lista gier admina. Bez crona i bez zadań w tle.
Ekran gry w lobby pokazuje odliczanie „Gra wygaśnie za X min”.

---

## 7. API REST

Wspólny format błędu: `{ "error": "Komunikat po polsku", "details": { "pole": "komunikat" } }`
(`details` tylko przy błędach walidacji).

Kody odpowiedzi:
- **200**: OK;
- **201**: utworzono;
- **204**: usunięto;
- **400**: walidacja;
- **401**: brak sesji gracza lub admina;
- **403**: nie twoja gra albo akcja tylko dla twórcy;
- **404**: nie istnieje;
- **409**: konflikt stanu (zły status gry, nie twoja tura, pytanie usunięte, kategoria z pytaniami, nick zajęty).

### Gracz (publiczne, wymagają ciasteczka `player` poza `POST /api/players`)
| Metoda | Ścieżka | Opis |
|---|---|---|
| POST | `/api/players` | utworzenie gracza `{ nick }`, ustawia ciasteczko, zwraca 201 (409 przy zajętym nicku) |
| GET | `/api/players/me` | bieżący gracz (401 bez ciasteczka) |
| GET | `/api/categories` | aktywne kategorie z liczbą aktywnych pytań (do formularza „Nowa gra”) |
| GET | `/api/games` | moje gry ze statusem z mojej perspektywy (twoja tura / czeka na X / wynik) |
| POST | `/api/games` | nowa gra `{ mode, categoryId \| null }`, zwraca 201 |
| GET | `/api/games/:id` | szczegóły gry: gracze, wyniki, rundy (z ukrywaniem wyników zgodnie z §3), czas do wygaśnięcia |
| POST | `/api/games/join` | dołączenie `{ code }` |
| GET | `/api/games/:id/turn` | następne pytanie mojej tury (bez poprawnej odpowiedzi) |
| POST | `/api/games/:id/answers` | odpowiedź `{ roundQuestionId, chosen: "A".."D" \| null }` |
| POST | `/api/games/:id/surrender` | poddanie się (tylko `in_progress`) |
| POST | `/api/games/:id/cancel` | anulowanie czekania (tylko twórca, tylko `waiting`) |

### Admin (wymagają ciasteczka `admin` poza logowaniem)
| Metoda | Ścieżka | Opis |
|---|---|---|
| POST | `/api/admin/login` | `{ password }`, ustawia ciasteczko (401 przy złym haśle) |
| POST | `/api/admin/logout` | usuwa ciasteczko |
| GET | `/api/admin/questions` | lista: `?search=&status=active\|deleted\|all&categoryId=&page=&pageSize=` |
| POST | `/api/admin/questions` | dodanie, zwraca 201 |
| GET | `/api/admin/questions/:id` | szczegóły (także usuniętego) |
| PUT | `/api/admin/questions/:id` | edycja (409 dla usuniętego) |
| DELETE | `/api/admin/questions/:id` | soft delete, zwraca 204 |
| GET | `/api/admin/categories` | lista (z usuniętymi, z liczbą pytań) |
| POST | `/api/admin/categories` | dodanie `{ name }`, zwraca 201 (409 przy zajętej nazwie) |
| GET | `/api/admin/categories/:id` | szczegóły |
| PUT | `/api/admin/categories/:id` | zmiana nazwy |
| DELETE | `/api/admin/categories/:id` | soft delete, zwraca 204 (409 przy aktywnych pytaniach) |
| GET | `/api/admin/games` | lista wszystkich gier `?status=&page=` |
| POST | `/api/admin/games/:id/cancel` | anulowanie gry `waiting` lub `in_progress` |

Lista ze stronicowaniem zwraca `{ items, page, pageSize, total, totalPages }` (domyślnie `pageSize=10`).

---

## 8. Interfejs użytkownika

| Strona | Zawartość |
|---|---|
| `/` | formularz nicku (gdy brak ciasteczka) albo „Witaj, {nick}” i przejście do gier |
| `/gry` | moje gry (karty ze statusem, polling co 5 s + przycisk „Odśwież”), „Nowa gra” (wybór kategorii), „Dołącz kodem” |
| `/gry/[id]` | ekran gry: kod + „Kopiuj” (lobby), odliczanie wygaśnięcia, gracze i wynik, tabela rund (✔/✘), „Zagraj turę”, „Poddaj się”, „Anuluj czekanie na przeciwnika”; polling co 5 s |
| `/gry/[id]/tura` | rozgrywka tury: pytanie, 4 przyciski odpowiedzi, pasek zegara 15 s, podświetlenie poprawnej/błędnej, na końcu podsumowanie rundy |
| `/admin/logowanie` | formularz hasła |
| `/admin/pytania` | tabela: wyszukiwarka, filtr statusu i kategorii, stronicowanie, plakietka „Usunięte”, akcje |
| `/admin/pytania/nowe` | formularz dodania |
| `/admin/pytania/[id]` | szczegóły + edycja; dla usuniętego tylko odczyt |
| `/admin/kategorie` | lista + formularz dodawania/zmiany nazwy w jednym widoku, plakietka „Usunięta” |
| `/admin/gry` | lista gier (kod, gracze, status, ostatnia aktywność, filtr statusu) + „Anuluj” |

**Zasady UI:**
- Strony z danymi to komponenty klienckie (`"use client"`) pobierające dane z naszego API przez `fetch`.
  Wspólny hook `hooks/useApi.ts` udostępnia `{ data, loading, error, reload }`. Nie używamy SWR ani React Query.
- Każdy widok ma **spinner** w trakcie ładowania i **Alert** przy błędzie, nigdy pusty ekran.
- Formularze używają tych samych schematów Zod co API: komunikaty przy polach (`Form.Control.Feedback`)
  i zablokowane wysyłanie niepoprawnych danych.
- Usuwanie i inne nieodwracalne akcje (poddanie się, anulowanie) wymagają **Modalu potwierdzenia**.
- Po zapisie pojawia się **Toast „Zapisano”** (wspólny `ToastProvider`).
- Responsywność zapewnia siatka Bootstrapa, a Navbar zwija się na telefonie.
  Tabele admina są w `Table responsive`, a na telefonie część kolumn jest ukrywana.
- Komponenty wielokrotnego użytku to m.in.:
  - `AppNavbar`, `LoadingState`, `ErrorAlert`, `ConfirmModal`;
  - `QuestionForm`, `CategoryForm`;
  - `StatusBadge`, `GameCard`, `RoundsTable`, `AnswerButton`, `TimerBar`, `PaginationBar`.

---

## 9. Struktura projektu

```
prisma/
  schema.prisma
  seed.ts
src/
  app/
    layout.tsx, page.tsx
    gry/page.tsx, gry/[id]/page.tsx, gry/[id]/tura/page.tsx
    admin/logowanie/page.tsx, admin/pytania/..., admin/kategorie/page.tsx, admin/gry/page.tsx
    api/players/..., api/categories/..., api/games/...
    api/admin/login, logout, questions/..., categories/..., games/...
  components/            # komponenty UI wielokrotnego użytku
  hooks/useApi.ts
  lib/
    db.ts                # klient Prisma (singleton)
    auth/session.ts      # podpisywanie/weryfikacja ciasteczek (HMAC, Web Crypto)
    auth/current.ts      # getCurrentPlayer(), isAdmin()
    api/responses.ts     # helpery: jsonError(), validationError(), notFound()...
    validation/          # schematy Zod: player, question, category, game, answer
    game-modes/          # types.ts, duel.ts, index.ts (rejestr)
    games/               # code.ts (generator kodu), shuffle.ts, expiry.ts, service.ts
  middleware.ts          # (lub proxy.ts, zależnie od wersji Next.js)
tests/
  global-setup.ts        # reset test.db + seed
  e2e/*.spec.ts
playwright.config.ts     # webServer: build + start na bazie testowej
.env.example
README.md
```

---

## 10. Testy (Playwright)

- Osobna baza `test.db` z `.env.test`. `globalSetup` robi `prisma migrate reset --force` i wgrywa seed.
- Playwright sam uruchamia aplikację (`webServer` w `playwright.config.ts`).
- Czytelne nazwy testów po polsku.

| # | Scenariusz | Typ |
|---|---|---|
| 1 | admin dodaje pytanie, które pojawia się na liście | E2E |
| 2 | admin edytuje pytanie, zmiana jest widoczna | E2E |
| 3 | admin usuwa pytanie: modal potwierdzenia, potem plakietka „Usunięte” i brak przycisku Edytuj | E2E |
| 4 | walidacja formularza blokuje zapis pustego pytania | E2E, negatywny |
| 5 | API zwraca 400 z `details` dla niepoprawnego pytania | API, negatywny |
| 6 | API zwraca 404 dla nieistniejącego pytania | API, negatywny |
| 7 | API admina bez ciasteczka zwraca 401 | API, negatywny |
| 8 | pełny pojedynek: dwa konteksty przeglądarki, utworzenie gry, dołączenie kodem, 4 rundy na zmianę, wynik | E2E |
| 9 | poddanie się kończy grę wygraną przeciwnika | E2E |
| (opcjonalnie) | wygasanie 72 h: ręcznie cofnięte `lastActivityAt` w bazie, potem odczyt gry zwraca `expired` i walkower | API |

---

## 11. README (wymagana struktura, rozdział 12 regulaminu)

1. **Opis projektu**: temat, dla kogo, najważniejsze funkcje.
2. **Wykorzystane frameworki**: tabela z kolumnami nazwa, wersja, kategoria, rola, wykorzystane elementy.
3. **Wymagania**: wersja Node.js.
4. **Instalacja i uruchomienie**: krok po kroku (instalacja, `.env`, migracja + seed, dev, `next build` i
   `next start -H 0.0.0.0` do uruchomienia w LAN), opis zmiennych z `.env.example`.
   Bez instrukcji konfiguracji zapory Windows.
5. **Uruchomienie testów**: polecenie i opis scenariuszy.
6. **API**: lista endpointów + przykład żądania i odpowiedzi.
7. **Bezpieczeństwo**: wynik `npm audit` z komentarzem, zastosowane zabezpieczenia.
8. **Strony aplikacji i zrzuty ekranu**: opis stron i 2–3 zrzuty, w tym widok na telefonie.

---

## 12. Kolejność implementacji (jednorazowo, w całości)

1. `git init`, szkielet Next.js (TypeScript, App Router, `src/`), Bootstrap + react-bootstrap, `.gitignore`, `.env.example`.
2. Prisma: schemat, migracja, seed z 40 pytaniami z geografii.
3. Warstwa wspólna: `db.ts`, `session.ts`, helpery odpowiedzi, schematy Zod, middleware.
4. API admina: logowanie, CRUD kategorii i pytań (wyszukiwanie, filtry, stronicowanie, soft delete), lista i anulowanie gier.
5. Logika gry: kody, tasowanie, wygasanie, rejestr trybów + `duel`, API gracza i gier.
6. UI: layout i Navbar, `useApi`, komponenty wspólne, strony gracza, strony admina, toasty i modale, responsywność.
7. Testy Playwright (9 scenariuszy) na osobnej bazie, wszystkie muszą przechodzić.
8. `npm audit`, `next build` i `next start`, ręczne sprawdzenie w LAN.
9. README zgodne z §11 i zrzuty ekranu.
10. Commity po kolejnych krokach. Repozytorium zdalne (GitHub) użytkownik dodaje sam. Bez tagów.
