# Quiz-pojedynek

Projekt zaliczeniowy z przedmiotu „Frameworki programowania”: webowa gra quizowa dla dwóch osób
zbudowana z Next.js, Bootstrap (react-bootstrap) i Playwright.

## Spis treści

1. [Opis projektu](#1-opis-projektu)
2. [Wykorzystane frameworki](#2-wykorzystane-frameworki)
3. [Wymagania](#3-wymagania)
4. [Instalacja i uruchomienie](#4-instalacja-i-uruchomienie)
5. [Uruchomienie testów](#5-uruchomienie-testów)
6. [API](#6-api)
7. [Bezpieczeństwo](#7-bezpieczeństwo)
8. [Strony aplikacji i zrzuty ekranu](#8-strony-aplikacji-i-zrzuty-ekranu)

---

## 1. Opis projektu

**Quiz-pojedynek** to gra quizowa wzorowana na Quizwaniu. Dwóch graczy rozgrywa asynchroniczny pojedynek
na zmianę: 4 rundy po 3 pytania, przy czym obaj dostają w danej rundzie te same pytania. Na każde pytanie
jest 15 sekund. Wygrywa gracz z większą liczbą poprawnych odpowiedzi.

**Dla kogo:** dla grupy znajomych, klasy albo zespołu, którzy chcą rywalizować w quizie na telefonach
i komputerach w jednej sieci lokalnej. Aplikacja jest hostowana na jednym komputerze w sieci LAN.

**Najważniejsze funkcje:**

- gracz podaje tylko nick (bez rejestracji i hasła), sesję pamięta podpisane ciasteczko;
- tworzenie gry w wybranej kategorii albo „Mieszane”, dołączanie 6-znakowym kodem;
- rozgrywka turowa: pytanie, 4 odpowiedzi, pasek zegara 15 s, podświetlenie poprawnej odpowiedzi;
- tabela rund z wynikami; wyniki przeciwnika z rundy są ukryte, dopóki samemu się jej nie zagra;
- „Poddaj się”, anulowanie czekania na przeciwnika, automatyczne wygasanie nieaktywnych gier
  (lobby po 15 min, gra po 72 h bez ruchu, wtedy walkower);
- panel administratora (logowanie hasłem z `.env`):
  - **pytania**: pełny CRUD, wyszukiwanie, filtr statusu i kategorii, stronicowanie, miękkie usuwanie;
  - **kategorie**: dodawanie, zmiana nazwy, miękkie usuwanie (blokowane, gdy kategoria ma pytania);
  - **gry**: lista wszystkich gier z filtrem statusu i anulowanie gry;
- baza SQLite (Prisma) z seedem: kategoria „Geografia” z 40 pytaniami.

Kod jest przygotowany na kolejne tryby gry (np. dla większej liczby graczy): reguły pojedynku są
w osobnym module `src/lib/game-modes/duel.ts`, a API korzysta z rejestru trybów.

---

## 2. Wykorzystane frameworki

| Nazwa | Wersja | Kategoria | Rola w projekcie | Wykorzystane elementy |
|---|---|---|---|---|
| **Next.js** (App Router) | 16.4.6 | A – framework aplikacji | struktura aplikacji, strony i REST API w jednym projekcie, ochrona tras | routing oparty na plikach (`src/app`), strony dynamiczne (`/gry/[id]`, `/admin/pytania/[id]`), route handlers jako API REST (`src/app/api/**/route.ts`), `proxy.ts` (dawniej middleware) chroniący panel admina, komponenty serwerowe (layout) i klienckie (`"use client"`), `next/link`, `useRouter`, `cookies()`, `next build` / `next start` |
| **Bootstrap** + **react-bootstrap** | 5.3.9 + 2.10.10 | B – framework UI | wygląd, układ i responsywność interfejsu | siatka (`Container`, `Row`, `Col`), `Navbar` zwijany na telefonie, `Card`, `Form` z `Form.Control.Feedback`, `Table responsive`, `Badge`, `Modal` (potwierdzenia), `Toast` („Zapisano”), `Pagination`, `Spinner`, `Alert`, `ProgressBar` (zegar), `Button`, klasy pomocnicze (`d-none d-md-table-cell` do ukrywania kolumn) |
| **Playwright** (`@playwright/test`) | 1.65.1 | C – framework testowy | automatyczne testy E2E interfejsu i testy API | `test`, `expect`, lokatory po roli i etykiecie (`getByRole`, `getByLabel`), `request` do testów API, dwa konteksty przeglądarki w jednym teście (dwóch graczy), `page.clock` (zegar 15 s), zmiana rozmiaru okna na telefon (`setViewportSize`), `webServer` i `globalSetup` w `playwright.config.ts` |

Pozostałe biblioteki (nie są frameworkami w rozumieniu projektu):

| Nazwa | Wersja | Rola |
|---|---|---|
| React / React DOM | 19.3.0 | biblioteka komponentów, na której opiera się Next.js |
| TypeScript | 5.9.3 | typowanie kodu |
| Prisma (`prisma`, `@prisma/client`, `@prisma/adapter-better-sqlite3`) | 7.10.1 | ORM: schemat, migracje, seed, zapytania do SQLite |
| better-sqlite3 | 12.11.1 | sterownik SQLite używany przez Prismę |
| Zod | 4.6.7 | schematy walidacji wspólne dla formularzy (klient) i API (serwer) |
| ESLint (+ `eslint-config-next`) | 9.39.5 | statyczna analiza kodu |
| tsx | 4.23.15 | uruchamianie skryptów TypeScript (seed, reset bazy testowej) |

---

## 3. Wymagania

- **Node.js ≥ 20.9** (minimalna wersja wymagana przez Next.js 16). Projekt był tworzony i testowany
  na Node.js v26.13.1 z npm 11.20.0.
- npm (instalowany razem z Node.js).
- Przeglądarka Chromium dla Playwright (instalacja w kroku testów).
- Do gry w sieci LAN: komputery i telefony w tej samej sieci co komputer z aplikacją.

---

## 4. Instalacja i uruchomienie

### Krok po kroku

```bash
# 1. Pobranie zależności (postinstall generuje klienta Prismy do src/generated/prisma)
npm install

# 2. Plik z konfiguracją: skopiuj wzór i uzupełnij ADMIN_PASSWORD oraz SESSION_SECRET
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env

# 3. Baza danych: utworzenie dev.db z migracji i wgranie 40 pytań z geografii
npx prisma migrate deploy
npm run db:seed

# 4a. Tryb deweloperski (http://localhost:3000)
npm run dev

# 4b. Wersja produkcyjna dostępna w sieci LAN
npm run build
npx next start -H 0.0.0.0 -p 3000
```

Po kroku 4b aplikacja jest dostępna:

- na tym komputerze pod adresem `http://localhost:3000`;
- na innych urządzeniach w tej samej sieci pod adresem `http://<adres-IP-komputera>:3000`,
  np. `http://192.168.0.109:3000`. Adres IP komputera pokazuje `ipconfig` (Windows) lub `ip addr` (Linux).

Opcja `-H 0.0.0.0` sprawia, że serwer nasłuchuje na wszystkich interfejsach sieciowych, a nie tylko
na `localhost`.

Seed można uruchomić wielokrotnie: jeśli kategoria „Geografia” ma już pytania, nic nie dodaje.

### Zmienne środowiskowe (`.env.example`)

| Zmienna | Przykład | Opis |
|---|---|---|
| `DATABASE_URL` | `"file:./dev.db"` | ścieżka do pliku bazy SQLite (względem katalogu projektu) |
| `ADMIN_PASSWORD` | *(do uzupełnienia)* | hasło do panelu administratora (`/admin/logowanie`); puste hasło blokuje logowanie |
| `SESSION_SECRET` | *(do uzupełnienia)* | sekret do podpisywania ciasteczek sesji (HMAC-SHA256); długi, losowy ciąg znaków, np. wynik `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `LOBBY_EXPIRY_MINUTES` | `15` | po ilu minutach wygasa gra, do której nikt nie dołączył |
| `GAME_EXPIRY_HOURS` | `72` | po ilu godzinach bez ruchu wygasa trwająca gra (walkower dla gracza bez tury) |

Plik `.env` jest w `.gitignore` i nie trafia do repozytorium.

### Przydatne skrypty npm

| Skrypt | Działanie |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` / `npm run start` | build produkcyjny i jego uruchomienie |
| `npm run lint`, `npm run typecheck` | ESLint, sprawdzenie typów (`tsc --noEmit`) |
| `npm test` | testy Playwright |
| `npm run db:seed` | wgranie pytań startowych |
| `npm run db:reset:test` | odtworzenie bazy testowej `test.db` |

---

## 5. Uruchomienie testów

```bash
npx playwright install chromium   # jednorazowo: pobranie przeglądarki
npm test                          # albo: npx playwright test
```

- Testy korzystają z osobnej bazy `test.db` i pliku `.env.test` (z fikcyjnymi, testowymi sekretami),
  więc nie naruszają danych z `dev.db`.
- Playwright sam buduje aplikację i uruchamia wersję produkcyjną (`webServer` w `playwright.config.ts`),
  a `globalSetup` przed testami odtwarza bazę testową i wgrywa seed.
- Domyślny port to 3100; inny można ustawić zmienną `PORT`, np. `PORT=3200 npm test`.
- Testy są w `tests/e2e/*.spec.ts`. Ostatnie uruchomienie: **wszystkie 87 testów przechodzi**.

### Najważniejsze scenariusze

| # | Scenariusz | Typ | Plik |
|---|---|---|---|
| 1 | admin dodaje pytanie, które pojawia się na liście | E2E | `admin-questions.spec.ts` |
| 2 | admin edytuje pytanie, zmiana jest widoczna | E2E | `admin-questions.spec.ts` |
| 3 | admin usuwa pytanie: modal potwierdzenia, plakietka „Usunięte” i brak przycisku Edytuj | E2E | `admin-questions.spec.ts` |
| 4 | walidacja formularza blokuje zapis pustego pytania | E2E, negatywny | `admin-questions.spec.ts` |
| 5 | niepoprawne pytanie zwraca 400 z `details` | API, negatywny | `admin-questions.spec.ts` |
| 6 | API zwraca 404 dla nieistniejącego pytania | API, negatywny | `admin-questions.spec.ts` |
| 7 | API admina bez ciasteczka zwraca 401 | API, negatywny | `admin-auth.spec.ts` |
| 8 | pełny pojedynek: dwóch graczy (dwa konteksty przeglądarki) rozgrywa 4 rundy na zmianę i widzi wynik | E2E | `duel.spec.ts` |
| 9 | poddanie się kończy grę wygraną przeciwnika | E2E | `surrender.spec.ts` |
| 10 | gra bez ruchu przez 72 h wygasa: walkower dla gracza bez tury | API | `expiry-api.spec.ts` |

### Pozostałe grupy testów

- **logowanie admina** (`admin-auth.spec.ts`): złe hasło 401, brak hasła 400, flagi ciasteczka
  `httpOnly` i `sameSite=lax`, wylogowanie, przekierowanie strony admina na logowanie;
- **kategorie** (`admin-categories.spec.ts`): CRUD przez API i UI, zajęta nazwa 409, usunięcie
  kategorii z pytaniami 409;
- **pytania** (`admin-questions.spec.ts`): wyszukiwanie, stronicowanie, filtry, idempotentne usuwanie,
  zakaz edycji usuniętego pytania (409);
- **gracze** (`players.spec.ts`, `home.spec.ts`): nick 201 / 409 / 400, podrobione ciasteczko 401,
  walidacja formularza nicku;
- **gry** (`games-api.spec.ts`, `games-ui.spec.ts`): tworzenie, dołączanie kodem (404 / 409),
  za mała pula pytań (400), anulowanie (403 / 409), lista „Moje gry”;
- **tury** (`turn-api.spec.ts`): API nie zdradza poprawnej odpowiedzi przed odpowiedzią, ta sama
  kolejność odpowiedzi dla obu graczy, odpowiedź poza turą 409, pytanie spoza gry 404, ukrywanie wyników przeciwnika;
- **gry w panelu admina** (`admin-games-api.spec.ts`, `admin-games-ui.spec.ts`): lista, filtr,
  stronicowanie, anulowanie;
- **wygasanie** (`expiry-api.spec.ts`, `expiry-ui.spec.ts`): lobby po 15 min, gra po 72 h;
- **smoke** (`smoke.spec.ts`): strona główna i zwijane menu na telefonie.

---

## 6. API

Wszystkie endpointy przyjmują i zwracają JSON. Wspólny format błędu:

```json
{ "error": "Komunikat po polsku", "details": { "pole": "komunikat" } }
```

`details` pojawia się tylko przy błędach walidacji (400).

Kody odpowiedzi: **200** OK, **201** utworzono, **204** usunięto, **400** błąd walidacji,
**401** brak sesji gracza lub admina, **403** nie twoja gra / akcja tylko dla twórcy, **404** nie istnieje,
**409** konflikt stanu (zły status gry, nie twoja tura, pytanie usunięte, kategoria z pytaniami, nick zajęty).

Listy ze stronicowaniem zwracają `{ items, page, pageSize, total, totalPages }` (domyślnie `pageSize=10`).

### Gracz (wymagają ciasteczka `player`, poza `POST /api/players`)

| Metoda | Ścieżka | Opis |
|---|---|---|
| POST | `/api/players` | utworzenie gracza `{ nick }`, ustawia ciasteczko; 201, 400, 409 (nick zajęty) |
| GET | `/api/players/me` | bieżący gracz `{ id, nick }`; 401 bez ciasteczka |
| GET | `/api/categories` | aktywne kategorie z liczbą aktywnych pytań (formularz „Nowa gra”) |
| GET | `/api/games` | moje gry ze statusem z mojej perspektywy (twoja tura / czeka na X / wynik) |
| POST | `/api/games` | nowa gra `{ mode: "duel", categoryId: number \| null }`; 201, 400 (za mało pytań) |
| GET | `/api/games/:id` | szczegóły gry: gracze, wynik, rundy (z ukrywaniem wyników przeciwnika), czas do wygaśnięcia |
| POST | `/api/games/join` | dołączenie `{ code }`; 404 nieznany kod, 409 własna / pełna / nieaktywna gra |
| GET | `/api/games/:id/turn` | następne pytanie mojej tury (bez poprawnej odpowiedzi); 409 poza turą |
| POST | `/api/games/:id/answers` | odpowiedź `{ roundQuestionId, chosen: "A".."D" \| null }`; zwraca poprawność i poprawny klucz; 404 pytanie spoza tej gry, 409 nie bieżące lub już odpowiedziane |
| POST | `/api/games/:id/surrender` | poddanie się (tylko gra w toku) |
| POST | `/api/games/:id/cancel` | anulowanie czekania na przeciwnika (tylko twórca, tylko gra oczekująca) |

### Administrator (wymagają ciasteczka `admin`, poza logowaniem)

| Metoda | Ścieżka | Opis |
|---|---|---|
| POST | `/api/admin/login` | `{ password }`, ustawia ciasteczko; 401 przy złym haśle |
| POST | `/api/admin/logout` | usuwa ciasteczko |
| GET | `/api/admin/questions` | lista pytań: `?search=&status=active\|deleted\|all&categoryId=&page=&pageSize=` |
| POST | `/api/admin/questions` | dodanie pytania; 201, 400 |
| GET | `/api/admin/questions/:id` | szczegóły pytania (także usuniętego); 404 |
| PUT | `/api/admin/questions/:id` | edycja; 400, 404, 409 dla usuniętego |
| DELETE | `/api/admin/questions/:id` | miękkie usunięcie; 204 (także ponownie) |
| GET | `/api/admin/categories` | lista kategorii (z usuniętymi i liczbą pytań) |
| POST | `/api/admin/categories` | dodanie `{ name }`; 201, 400, 409 (zajęta nazwa) |
| GET | `/api/admin/categories/:id` | szczegóły kategorii; 404 |
| PUT | `/api/admin/categories/:id` | zmiana nazwy; 400, 404, 409 |
| DELETE | `/api/admin/categories/:id` | miękkie usunięcie; 204, 409 gdy ma aktywne pytania |
| GET | `/api/admin/games` | lista wszystkich gier `?status=&page=` |
| POST | `/api/admin/games/:id/cancel` | anulowanie gry oczekującej lub trwającej; 404, 409 |

### Przykład: dodanie pytania

Najpierw logowanie (ciasteczko `admin` zapisywane w pliku `cookies.txt`):

```bash
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"password":"<ADMIN_PASSWORD>"}' http://localhost:3000/api/admin/login
```

```json
{"admin":true}
```

**Żądanie:**

```http
POST /api/admin/questions
Content-Type: application/json
Cookie: admin=...

{
  "text": "Jaka jest stolica Norwegii?",
  "answerA": "Oslo",
  "answerB": "Bergen",
  "answerC": "Sztokholm",
  "answerD": "Helsinki",
  "correctAnswer": "A",
  "categoryId": 1
}
```

**Odpowiedź `201 Created`:**

```json
{
  "id": 41,
  "text": "Jaka jest stolica Norwegii?",
  "answerA": "Oslo",
  "answerB": "Bergen",
  "answerC": "Sztokholm",
  "answerD": "Helsinki",
  "correctAnswer": "A",
  "categoryId": 1,
  "createdAt": "2026-11-24T20:53:29.130Z",
  "updatedAt": "2026-11-24T20:53:29.130Z",
  "deletedAt": null,
  "category": { "id": 1, "name": "Geografia" }
}
```

**Niepoprawne dane** (`{"text":"abc","answerA":"","correctAnswer":"E","categoryId":1}`) dają `400 Bad Request`:

```json
{
  "error": "Niepoprawne dane",
  "details": {
    "text": "Pytanie musi mieć co najmniej 5 znaków",
    "answerA": "Podaj odpowiedź",
    "answerB": "Podaj odpowiedź",
    "answerC": "Podaj odpowiedź",
    "answerD": "Podaj odpowiedź",
    "correctAnswer": "Wybierz poprawną odpowiedź"
  }
}
```

**Nieistniejące pytanie** (`GET /api/admin/questions/999999`) daje `404 Not Found`:

```json
{ "error": "Nie znaleziono pytania" }
```

---

## 7. Bezpieczeństwo

### Audyt zależności (`npm audit`)

Wynik z 24.11.2026:

```
effect  <=3.22.0
Severity: high
ReDoS in Schema.TemplateLiteral compiled regex - https://github.com/advisories/GHSA-7589-6fvf-x4pw
fix available via `npm audit fix --force`
Will install prisma@6.12.0, which is a breaking change
  @prisma/config  >=6.13.0-dev.1   Depends on vulnerable versions of effect
    prisma  >=6.13.0-dev.1         Depends on vulnerable versions of @prisma/config

3 high severity vulnerabilities
```

**Komentarz:**

- Wszystkie 3 zgłoszenia dotyczą jednej podatności w bibliotece `effect`, której używa
  **narzędzie CLI Prismy** (`prisma` → `@prisma/config` → `effect`). To zależność deweloperska:
  CLI służy tylko do migracji, generowania klienta i seeda. Aplikacja w czasie działania używa
  `@prisma/client`, który od `effect` nie zależy, więc podatny kod nie obsługuje żądań HTTP.
- Podatność to ReDoS (bardzo wolne dopasowanie wyrażenia regularnego) w `Schema.TemplateLiteral`.
  Wymaga podania złośliwych danych do tej funkcji, a CLI Prismy przetwarza wyłącznie nasz własny
  plik `prisma.config.ts`.
- Bezpiecznej poprawki nie ma: `npm audit fix` (bez `--force`) niczego nie zmienia, a `--force`
  zainstalowałby starą wersję `prisma@6.12.0`, niezgodną z Prismą 7 używaną w projekcie
  (konfiguracja `prisma.config.ts`, adapter `better-sqlite3`). Dlatego zostawiamy obecną wersję
  i zaktualizujemy Prismę, gdy jej wydanie będzie korzystać z poprawionej wersji `effect`.
- Pozostałe zależności (Next.js, React, react-bootstrap, Zod, Playwright) nie mają zgłoszonych podatności.

### Zastosowane zabezpieczenia

- **Zmienne środowiskowe:** hasło admina i sekret sesji są tylko w `.env`, który jest w `.gitignore`.
  W repozytorium jest `.env.example` bez wartości poufnych oraz `.env.test` z fikcyjnymi wartościami
  wyłącznie do testów. Pliki `.env` i bazy `*.db` nigdy nie trafiły do historii commitów.
- **Podpisane ciasteczka sesji:** ciasteczka `player` i `admin` zawierają wartość z podpisem
  HMAC-SHA256 (Web Crypto, `src/lib/auth/session.ts`), więc nie da się ich podrobić bez `SESSION_SECRET`.
  Mają flagi `httpOnly` (niedostępne dla JavaScriptu na stronie) i `sameSite=lax` (ochrona przed CSRF).
- **Ochrona panelu admina:** `src/proxy.ts` przekierowuje strony `/admin/*` bez sesji na logowanie
  i zwraca **401** dla `/api/admin/*`. Route handlery admina dodatkowo same sprawdzają sesję.
  Hasło jest porównywane w stałym czasie (`timingSafeEqual` na skrótach SHA-256).
- **Walidacja po stronie serwera:** każdy route handler sprawdza dane schematem Zod, niezależnie
  od walidacji w formularzu. Te same schematy są używane w formularzach (komunikaty przy polach).
- **Ochrona gry przed oszukiwaniem:** API nie wysyła poprawnej odpowiedzi przed udzieleniem odpowiedzi,
  odpowiedź ocenia serwer, a wyniki przeciwnika z rundy są ukryte, dopóki gracz sam jej nie zagra.
  Serwer sprawdza też, czy gracz należy do gry (403) i czy jest jego tura (409).
- **SQL injection:** zapytania do bazy idą przez Prismę (zapytania parametryzowane), bez ręcznego SQL.
- **XSS:** React escapuje treści wyświetlane na stronie; aplikacja nie używa `dangerouslySetInnerHTML`.

---

## 8. Strony aplikacji i zrzuty ekranu

| Strona | Zawartość |
|---|---|
| `/` | formularz nicku albo powitanie „Witaj, {nick}!” z przejściem do gier |
| `/gry` | moje gry (karty ze statusem, odświeżanie co 5 s i przycisk „Odśwież”), „Nowa gra”, „Dołącz kodem” |
| `/gry/[id]` | ekran gry: kod z przyciskiem „Kopiuj” i odliczanie wygaśnięcia (lobby), wynik, tabela rund (✔/✘), „Zagraj turę”, „Poddaj się”, „Anuluj czekanie na przeciwnika” |
| `/gry/[id]/tura` | rozgrywka tury: pytanie, 4 odpowiedzi, pasek zegara 15 s, podświetlenie odpowiedzi, podsumowanie rundy |
| `/admin/logowanie` | logowanie hasłem administratora |
| `/admin/pytania` | tabela pytań: wyszukiwarka, filtr statusu i kategorii, stronicowanie, plakietka „Usunięte” |
| `/admin/pytania/nowe` | formularz dodania pytania |
| `/admin/pytania/[id]` | szczegóły pytania, edycja i usuwanie (z potwierdzeniem); usunięte tylko do odczytu |
| `/admin/kategorie` | lista kategorii z formularzem dodawania i zmiany nazwy |
| `/admin/gry` | lista wszystkich gier z filtrem statusu i anulowaniem |

**Ekran gry w trakcie pojedynku** (komputer): wynik i tabela rund. Wyniki przeciwnika z rund,
których gracz jeszcze nie zagrał, są ukryte („? ? ?”).

![Ekran gry na komputerze](docs/screenshots/gra-desktop.png)

**Panel admina – lista pytań** (komputer): wyszukiwarka, filtry, tabela i stronicowanie.

![Lista pytań w panelu admina](docs/screenshots/admin-pytania-desktop.png)

**Rozgrywka tury na telefonie:** zwinięte menu, pasek zegara i przyciski odpowiedzi na całą szerokość.

<img src="docs/screenshots/tura-telefon.png" alt="Rozgrywka tury na telefonie" width="320">

---

### Uruchomienie w sieci LAN – stan sprawdzenia

Build produkcyjny (`npm run build`) i serwer `next start -H 0.0.0.0` zostały uruchomione na komputerze
deweloperskim. Aplikacja odpowiadała zarówno pod `http://localhost:<port>`, jak i pod adresem IP
komputera w sieci LAN (sprawdzone z tego samego komputera).
