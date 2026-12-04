# Реестр заглушек (stubs) — DepMap frontend MVP

Все данные UI идут через [`src/lib/api/client.ts`](src/lib/api/client.ts).  
Реализации сейчас: [`src/lib/api/stubs/`](src/lib/api/stubs/).  
Фикстуры: [`src/lib/fixtures/`](src/lib/fixtures/).

При подключении FastAPI замените тела методов в `stubs/*` (или добавьте `http/*` и переключите реэкспорт в `client.ts`). UI трогать не нужно, если сигнатуры фасада сохранены.

Статус везде: **`stub`**.

| ID | Что подменяет | Файл(ы) | Будущий API (requirements.md, модули A–K) | Потребители UI |
|----|---------------|---------|---------------------|----------------|
| STUB-AUTH-LOGIN | проверка email/пароля, выдача сессии | `api/stubs/auth.ts`, `fixtures/users.ts` (`DEMO_PASSWORD`) | `POST /auth/login` | `LoginForm` |
| STUB-AUTH-SESSION | чтение/запись сессии в localStorage | `api/stubs/auth.ts` | cookie/JWT + `GET /auth/me` | `AppShell`, формы |
| STUB-AUTH-LOGOUT | очистка сессии | `api/stubs/auth.ts` | `POST /auth/logout` | `AppShell` |
| STUB-AUTH-CHANGE-PASSWORD | смена пароля (localStorage per user) | `api/stubs/auth.ts`, `api/stubs/passwords.ts` | `POST /auth/change-password` | `AccountPage` |
| STUB-USER-PREFS | настройки уведомлений кабинета | `api/stubs/preferences.ts` | `GET/PUT /users/me/preferences` | `AccountPage` |
| STUB-USERS-LIST | список пользователей | `api/stubs/users.ts`, `fixtures/users.ts` | `GET /users` | `UsersList` |
| STUB-USERS-GET | карточка пользователя | `api/stubs/users.ts` | `GET /users/{id}` | `UserForm` |
| STUB-USERS-UPDATE | имя, email, роль, статус | `api/stubs/users.ts` | `PATCH /users/{id}` | `UserForm` |
| STUB-USERS-INVITES | список invite | `api/stubs/users.ts`, `fixtures/users.ts` | `GET /invites` | (внутренне) |
| STUB-USERS-CREATE-INVITE | создание invite + черновик user | `api/stubs/users.ts` | `POST /invites` | `InviteForm` |
| STUB-USERS-ACTIVATE | активация по token (имя+пароль) | `api/stubs/users.ts` | `POST /invites/{token}/activate` | `ActivateForm` |
| STUB-THRESHOLDS-GET | пороги latency/error | `api/stubs/thresholds.ts`, `fixtures/graph.ts` | `GET /thresholds` | `ThresholdSection`, map stubs |
| STUB-THRESHOLDS-PUT | сохранение порогов (localStorage) | `api/stubs/thresholds.ts` | `PUT /thresholds` | `ThresholdSection` |
| STUB-THRESHOLDS-RESET | сброс порогов к default | `api/stubs/thresholds.ts` | `DELETE /thresholds` | `ThresholdSection` |
| STUB-MAP-GRAPH | граф сервисов/рёбер + фильтры; пустое состояние вне mock-окна; слоистый автолэйаут | `api/stubs/map.ts`, `fixtures/graph.ts`, `lib/health.ts`, `lib/graph-layout.ts`, `ServiceMap` | `GET /map` | `MapPage`, `ServiceMap` |
| STUB-MAP-NODE-LAYOUT | позиция, label, icon узла (localStorage) | `api/stubs/map.ts` (`updateNodeLayout`) | `PATCH /map/nodes/{id}` | `ServiceMap`, `NodeEditor` |
| STUB-MAP-LAYOUT-RESET | сброс кастомного layout узлов | `api/stubs/map.ts` (`resetNodeLayout` / `resetNodePositions`) | `DELETE /map/layout` | `MapSection`, `ServiceMap` |
| STUB-MAP-SLOW | топ медленных рёбер | `api/stubs/map.ts` | `GET /map/slow-edges` | `SlowEdgesList` |
| STUB-MAP-VIOLATIONS | рёбра с нарушением порогов | `api/stubs/map.ts` | `GET /map/violations` | `ViolationsPanel` |
| STUB-EDGE-GET | одно ребро с пересчётом state | `api/stubs/map.ts` | `GET /edges/{id}` (metrics) | `getEdgeDetail` |
| STUB-EDGE-SPANS | span’ы ребра | `api/stubs/traces.ts`, `fixtures/traces.ts` | `GET /edges/{id}` (spans) | `EdgeDetail` |
| STUB-TRACE | waterfall трассы | `api/stubs/traces.ts`, `fixtures/traces.ts` | `GET /traces/{id}` | `TraceTimeline` |
| STUB-COMPARE | дельты периодов A/B | `api/stubs/compare.ts`, `fixtures/compare.ts` | `GET /compare` | `CompareView` |
| STUB-TRACE-SEARCH | поиск трасс (фильтры, таблица) | `api/stubs/search.ts` | `GET /api/traces/search` | `TraceSearchPage` |
| STUB-OPS | RED по operation | `api/stubs/operations.ts` | `GET /api/services/{}/operations` | `OperationsPage` |
| STUB-RED | временной ряд RED | `api/stubs/operations.ts` | `GET /api/services/{}/red` | `OperationsPage` |
| STUB-HISTOGRAM | гистограмма latency | `api/stubs/operations.ts` | `GET /api/histogram` | `OperationsPage` |
| STUB-VIOLATIONS-FEED | лента активных нарушений | `api/stubs/map.ts` (`getViolations`) | `GET /violations` | `ViolationsPage`, шапка |
| STUB-INVESTIGATIONS | расследования, закрепления, заметки, статусы | `api/stubs/investigations.ts` | `GET/POST /investigations` | `InvestigationsPage`, `AddToInvestigation` |

## Поведение stub, важное для замены

1. **Auth:** пароль demo-учёток по умолчанию — `demo1234` (`fixtures/users.ts`); после смены/активации invite — в `localStorage` (`depmap-passwords`). Сессия и мутации users/invites/thresholds — тоже `localStorage`.
2. **Карта:** сырые метрики в `fixtures/graph.ts`; `state` рёбер/узлов считается от текущих порогов (`lib/health.ts`). Позиции — слоистый автолэйаут (`layoutLayered`) при первом заходе, далее из localStorage (`saveGraphPositions` / camera); «Пересобрать» пишет layout заново.
3. **Пустая карта:** произвольный период (`period=custom`), не пересекающийся с `FIXTURE_DATA_WINDOW` (2026-10-07), или фильтр без совпадений.
4. **Compare:** аргументы дат принимаются, но строки результата пока фиксированы в `fixtures/compare.ts`.
5. **Фильтры карты в URL:** `period`, `service`, `errors`, `from`, `to` — клиентская навигация (`lib/map-query.ts`), не stub API.

## Как подставлять настоящие данные

1. Добавить `src/lib/api/http.ts` (fetch к `NEXT_PUBLIC_API_URL`).
2. Для каждого ID из таблицы заменить тело в соответствующем `stubs/*.ts` или сделать thin-wrapper, вызывающий HTTP.
3. Убрать зависимость UI от localStorage для auth (кроме UX-кэша), когда бэкенд отдаёт cookie/JWT.
4. Отметить в этой таблице статус `live` по мере замены.
