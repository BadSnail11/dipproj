# DepMap — frontend

Веб-UI анализа сетевых зависимостей микросервисов.

Технический реестр точек подключения API (для разработки): [`STUBS.md`](STUBS.md).

## Запуск

```bash
npm install
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Учётные записи для локального запуска

Пароль: **`demo1234`**

| Email | Роль |
|-------|------|
| `admin@depmap.local` | admin |
| `analyst@depmap.local` | analyst |
| `viewer@depmap.local` | viewer |

Invite: [/invite/invite-demo-token](http://localhost:3000/invite/invite-demo-token)

## Экраны

`/login`, `/invite/[token]`, `/account`, `/map`, `/violations`, `/investigations`, `/edges/[id]`, `/traces/[id]`, `/search`, `/operations`, `/compare`, `/config`, `/users`

`/thresholds` редиректит на `/config`.

Фильтры карты сохраняются в URL query (`period`, `service`, `errors`, `from`, `to`).

## Связь с ИнИС

Эргономический отчёт: [`../ИнИС/Отчет_эргономика_юзабилити_DepMap.docx`](../ИнИС/Отчет_эргономика_юзабилити_DepMap.docx).
