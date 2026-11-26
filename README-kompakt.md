# Quiz-pojedynek: wersja skrócona

Webowa gra quizowa dla dwóch osób, wzorowana na Quizwaniu. Gracze rozgrywają na zmianę 4 rundy po 3 pytania
(te same pytania dla obu, 15 s na odpowiedź). Pytania i kategorie są zarządzane w panelu admina.
Gra działa w sieci LAN. Stos: Next.js 16, React-Bootstrap, Prisma + SQLite, Zod, Playwright.

Pełna dokumentacja: [README.md](README.md). Specyfikacja: [docs/PLAN.md](docs/PLAN.md).

## Struktura projektu

Next.js łączy frontend i backend w jednym projekcie. Przepływ żądania:
`strona (React) → fetch → route handler (src/app/api) → logika (src/lib) → Prisma → SQLite`.

**Frontend** (to, co widzi użytkownik)
```
src/app/page.tsx, gry/, admin/   strony; ścieżka katalogu = adres URL (/gry, /admin/pytania...)
src/app/layout.tsx               wspólna rama: Navbar + powiadomienia (Toast)
src/components/                  komponenty wielokrotnego użytku: formularze, modal, timer, tabela rund...
src/hooks/                       useApi (data/loading/error/reload), usePolling (odświeżanie co 5 s)
src/lib/api/client.ts            fetch po stronie przeglądarki
```

**Backend** (API, logika, baza)
```
src/app/api/**/route.ts          REST API; jeden plik = jedna ścieżka, funkcje GET/POST/PUT/DELETE
src/proxy.ts                     ochrona /admin i /api/admin (brak sesji → logowanie / 401)
src/lib/auth/                    podpisane ciasteczka HMAC, „kto jest zalogowany”
src/lib/validation/              schematy Zod, wspólne dla formularzy i API
src/lib/game-modes/              punkt rozszerzeń: interfejs trybu gry, tryb duel, rejestr trybów
src/lib/games/                   silnik gry: tworzenie i dołączanie, tura, kody, tasowanie, wygasanie
src/lib/questions/, categories/  zapytania dla panelu admina
src/lib/db.ts                    klient Prisma
prisma/                          schemat bazy, migracje, seed (40 pytań z geografii)
```

**Testy**
```
tests/e2e/*.spec.ts              87 testów: UI (klikanie w przeglądarce) i API (bezpośrednie żądania)
tests/global-setup.ts            przed testami: nowa baza test.db + seed
tests/helpers/                   tworzenie graczy, bezpośredni dostęp do test.db
playwright.config.ts             Playwright sam buduje i uruchamia aplikację
```

Konfiguracja: `.env.example` (wzór), `.env.test` (testy, fikcyjne sekrety). Plik `.env` nie trafia do repo.

---

## Część 1: API i uruchomienie

Format błędu: `{ "error": "komunikat", "details": { "pole": "komunikat" } }` (`details` tylko przy 400).
Kody: 200, 201 utworzono, 204 usunięto, 400 walidacja, 401 brak sesji, 403 nie twoja gra, 404 nie istnieje, 409 konflikt stanu.

**Gracz** (wymaga ciasteczka `player`, poza utworzeniem gracza)

| Endpoint | Opis |
|---|---|
| `POST /api/players` | utworzenie gracza `{ nick }`, ustawia ciasteczko |
| `GET /api/players/me` | bieżący gracz |
| `GET /api/categories` | kategorie z liczbą pytań (do „Nowej gry”) |
| `GET /api/games` | moje gry ze statusem (twoja tura / czeka / wynik) |
| `POST /api/games` | nowa gra `{ mode, categoryId }` (`null` = „Mieszane”) |
| `POST /api/games/join` | dołączenie kodem `{ code }` |
| `GET /api/games/:id` | szczegóły gry; wyniki przeciwnika ukryte do czasu zagrania rundy |
| `GET /api/games/:id/turn` | następne pytanie (bez poprawnej odpowiedzi) |
| `POST /api/games/:id/answers` | odpowiedź `{ roundQuestionId, chosen }`, zwraca poprawność |
| `POST /api/games/:id/surrender` | poddanie się |
| `POST /api/games/:id/cancel` | anulowanie czekania na przeciwnika (twórca) |

**Admin** (wymaga ciasteczka `admin`, poza logowaniem)

| Endpoint | Opis |
|---|---|
| `POST /api/admin/login`, `/logout` | logowanie hasłem z `.env` / wylogowanie |
| `GET, POST /api/admin/questions` | lista pytań (szukanie, filtry, strony) / dodanie |
| `GET, PUT, DELETE /api/admin/questions/:id` | szczegóły / edycja / miękkie usunięcie |
| `GET, POST /api/admin/categories` | lista kategorii / dodanie |
| `GET, PUT, DELETE /api/admin/categories/:id` | szczegóły / zmiana nazwy / miękkie usunięcie |
| `GET /api/admin/games` | wszystkie gry z filtrem statusu |
| `POST /api/admin/games/:id/cancel` | anulowanie gry |

**Przykład:** utworzenie gracza

```http
POST /api/players
Content-Type: application/json

{ "nick": "Bartek_99" }
```

`201 Created` (oraz nagłówek `Set-Cookie: player=...; HttpOnly; SameSite=Lax`):

```json
{ "id": 1, "nick": "Bartek_99" }
```

Zajęty nick daje `409`: `{ "error": "Ten nick jest już zajęty" }`.
Za krótki nick daje `400`: `{ "error": "Niepoprawne dane", "details": { "nick": "Nick musi mieć co najmniej 3 znaki" } }`.

**Uruchomienie** (Node.js ≥ 20.9):

```bash
npm install
cp .env.example .env              # uzupełnij ADMIN_PASSWORD i SESSION_SECRET
npx prisma migrate deploy         # utworzenie dev.db
npm run db:seed                   # 40 pytań z geografii
npm run dev                       # http://localhost:3000
```

---

## Część 2: Strony aplikacji

| Strona | Opis |
|---|---|
| `/` | podanie nicku albo powitanie |
| `/gry` | moje gry, „Nowa gra” (wybór kategorii), „Dołącz kodem” |
| `/gry/[id]` | ekran gry: kod do skopiowania, wynik, tabela rund, „Zagraj turę”, „Poddaj się” |
| `/gry/[id]/tura` | pytanie, 4 odpowiedzi, zegar 15 s, podsumowanie rundy |
| `/admin/logowanie` | logowanie admina |
| `/admin/pytania` (`/nowe`, `/[id]`) | lista z wyszukiwarką i filtrami, dodawanie, edycja, usuwanie |
| `/admin/kategorie` | lista, dodawanie i zmiana nazwy |
| `/admin/gry` | wszystkie gry, anulowanie |

| Ekran gry (komputer) | Panel admina: pytania | Tura (telefon) |
|---|---|---|
| ![Ekran gry](docs/screenshots/gra-desktop.png) | ![Lista pytań](docs/screenshots/admin-pytania-desktop.png) | <img src="docs/screenshots/tura-telefon.png" alt="Tura na telefonie" width="200"> |

---

## Część 3: Testy

Playwright testuje aplikację z zewnątrz, tak jak użytkownik. **Testy E2E** klikają w przeglądarce,
np. pełny pojedynek dwóch graczy w dwóch oknach. **Testy API** wysyłają żądania bezpośrednio
i sprawdzają kody oraz treść odpowiedzi.

Co jest sprawdzane:
- **admin:** dodawanie, edycja i usuwanie pytań oraz kategorii, walidacja formularzy, 400 / 404 / 409, brak sesji → 401;
- **gracz:** nick (zajęty, niepoprawny), tworzenie gry i dołączanie kodem, anulowanie;
- **rozgrywka:** pełny pojedynek 4 rund, zegar 15 s, odświeżenie strony w trakcie tury, poddanie się;
- **ochrona przed oszustwem:** brak poprawnej odpowiedzi przed odpowiedzią, ukryte wyniki przeciwnika, odpowiedź poza turą → 409;
- **wygasanie:** lobby po 15 min i gra po 72 h (walkower).

Uruchomienie:

```bash
npx playwright install chromium   # jednorazowo
npm test                          # wszystkie testy (osobna baza test.db, port 3100)
npx playwright test duel          # tylko jeden plik
npx playwright test --ui          # tryb graficzny
```

Testy nie ruszają danych z `dev.db`. Playwright sam buduje aplikację i ją uruchamia.

---

## Podsumowanie: jak korzystać

| Cel | Polecenia |
|---|---|
| Instalacja (raz) | `npm install`, skopiuj `.env.example` → `.env`, `npx prisma migrate deploy`, `npm run db:seed` |
| Praca nad kodem (dev) | `npm run dev` → http://localhost:3000, zmiany widoczne od razu |
| Wersja produkcyjna w LAN | `npm run build`, potem `npx next start -H 0.0.0.0 -p 3000` → `http://<IP-komputera>:3000` |
| Testy | `npm test` |
| Panel admina | `/admin/logowanie`, hasło `ADMIN_PASSWORD` z `.env` |
