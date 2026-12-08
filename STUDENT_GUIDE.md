# PostgreSQL: практика за 15 шагов

Перед началом установите Docker Desktop и Node.js 22+. Откройте папку этого
проекта в редакторе и запустите Docker Desktop. Команды `docker` и `npm`
выполняйте в терминале проекта, SQL — в `psql` или DBeaver.

Используйте файлы этого проекта: для TypeScript понадобятся `package.json`,
`package-lock.json` и `client.ts`. Если `docker-compose.yml` и `.env` уже
созданы, проверьте их содержимое по шагам 1–2.

Инструкция рассчитана на **демобазу от 15.08.2017** (`demo-small.zip`).
Её [описание объектов схемы](https://postgrespro.ru/docs/postgrespro/13/demodb-schema-objects)
соответствует запросам ниже. На [странице загрузки](https://postgrespro.ru/education/demodb)
основной текст описывает версию **01.09.2025**: там используются `airplanes`
и `segments`, а структура рейсов и маршрутов изменена. Ссылка «одним PDF-файлом»
внизу страницы относится к версии **13.10.2016**, где `airports` и `aircrafts`
ещё были таблицами. Для этого занятия используйте раздел **«Версия от 15.08.2017»**.

## 1. Создайте Docker Compose

В корне проекта создайте `docker-compose.yml`. Значения `${...}` будут взяты
из файла `.env`, который создадим в следующем шаге:

```yaml
services:
  db:
    image: postgres:16
    restart: unless-stopped
    ports:
      - "${POSTGRES_PORT}:5432"
    volumes:
      - postgres:/var/lib/postgresql/data
      - ./backup/postgres:/var/lib/postgresql/dump:delegated
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DATABASE}

volumes:
  postgres:
```

Том `postgres` хранит данные PostgreSQL. Второй mount связывает папку
`backup/postgres` на компьютере с `/var/lib/postgresql/dump` внутри контейнера.
Локальную папку с именем `dump` создавать не нужно. Сам mount не скачивает
SQL-файл и не загружает его в базу — это отдельные шаги 4–5.

## 2. Создайте файл .env

В корне проекта создайте `.env` с настройками подключения:

```dotenv
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=65432
POSTGRES_DATABASE=demo
POSTGRES_USER=demo
POSTGRES_PASSWORD=secret
```

Один файл `.env` используется и Docker Compose, и TypeScript:

- Compose подставляет значения в `${...}` и передаёт переменные из
  `environment` контейнеру PostgreSQL. Образ PostgreSQL ожидает имя
  `POSTGRES_DB`, поэтому ему передаём значение `${POSTGRES_DATABASE}`.
- Команды `npm run script`, `npm run example` и `npm run lesson:airports`
  загружают этот же файл через `node --env-file=.env`. В `client.ts` настройки
  доступны как `process.env.POSTGRES_USER`, `process.env.POSTGRES_PASSWORD`
  и `process.env.POSTGRES_DATABASE`.
- `POSTGRES_PORT` задаёт порт на компьютере для Compose и TypeScript.
  Внутри контейнера PostgreSQL продолжает слушать порт `5432`.

Сохраните значения базы и пользователя `demo` для команд и демобазы ниже.
Настройки базы, пользователя и пароля применяются образом PostgreSQL при
первой инициализации пустого тома. Изменение `.env` не меняет уже созданную
базу и её учётные данные.

## 3. Запустите PostgreSQL

В терминале:

```sh
docker compose config --quiet
docker compose up -d
docker compose ps
docker compose port db 5432
docker compose logs -f db
```

В выводе `ps` у сервиса `db` должен быть статус `Up`, а команда `port`
должна показать адрес с портом `65432`. На компьютере подключайтесь к
`127.0.0.1:65432`; `5432` — порт PostgreSQL внутри контейнера.

Дождитесь `database system is ready to accept connections`.
Нажмите `Ctrl+C`, чтобы закончить просмотр логов. База продолжит работать.

## 4. Скачайте демобазу

На [сайте Postgres Professional](https://postgrespro.ru/education/demodb)
выберите раздел **«Версия от 15.08.2017»** и скачайте
[demo-small.zip](https://edu.postgrespro.ru/demo-small.zip).

Сохраните архив в папку `backup/postgres` внутри проекта. Если папки ещё нет,
создайте её. В PowerShell:

```powershell
New-Item -ItemType Directory -Force ./backup/postgres | Out-Null
```

В архиве находится **`demo-small-20170815.sql`**. Распакуйте его и переименуйте
в **`demo-small.sql`**, чтобы имя совпадало с командой импорта ниже.
В PowerShell, после сохранения ZIP в `backup/postgres`:

```powershell
Expand-Archive -LiteralPath ./backup/postgres/demo-small.zip -DestinationPath ./backup/postgres -Force
Rename-Item -LiteralPath ./backup/postgres/demo-small-20170815.sql -NewName demo-small.sql
```

Если `demo-small.sql` уже распакован и переименован, эти две команды пропустите.
На macOS/Linux можно распаковать и переименовать файл через файловый менеджер.
Должен получиться файл:

```text
backup/postgres/demo-small.sql
```

Проверьте, что этот файл виден внутри контейнера:

```sh
docker compose exec -T db ls -l /var/lib/postgresql/dump/demo-small.sql
```

Если получаете `No such file or directory`, проверьте имя и расположение файла
на компьютере. К импорту переходите только после успешной проверки.

## 5. Загрузите данные

**Импорт удаляет и заново создаёт базу `demo`.** Выполните его один раз для
учебной базы. Перед запуском отключите источник данных в DBeaver/WebStorm
через **Disconnect / «Отключить»**, выйдите из `psql` командой `\q` и завершите
скрипты, подключённые к `demo`. Закрытие вкладки SQL-редактора может оставить
соединение активным. Если демобаза уже загружена, пропустите импорт и выполните
только проверку ниже.

В терминале проекта:

```sh
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U demo -d postgres -f /var/lib/postgresql/dump/demo-small.sql
```

Если появляется `database "demo" is being accessed by other users`, импорт
остановился: к базе ещё подключены клиенты. Отключите их перед повторной
попыткой. Параметр `ON_ERROR_STOP=1` останавливает выполнение при первой ошибке.

Дождитесь завершения команды без ошибок. Затем проверьте результат:

```sh
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U demo -d demo -c "SELECT count(*) AS airports FROM bookings.airports;"
```

Ожидается **104** аэропорта. Ошибка `relation "bookings.airports" does not exist`
означает, что демобаза не загружена полностью. Сам по себе `docker compose up -d`
создаёт сервер и пустую базу, но не выполняет импорт SQL-файла.

Версию загруженных данных можно проверить отдельно:

```sh
docker compose exec -T db psql -U demo -d demo -c "SELECT bookings.now();"
```

Для этой демобазы дата среза — **15 августа 2017 года**. Часы в выводе зависят
от часового пояса сеанса. Версия сервера PostgreSQL (`16`) и версия набора
данных (`2017`) — разные вещи.

## 6. Откройте SQL-консоль

В терминале:

```sh
docker compose exec db psql -U demo -d demo
```

Теперь вы в `psql`. Установите русский язык названий:

```sql
SET bookings.lang = 'ru';
```

## 7. Посмотрите таблицы и представления

В `psql`:

```text
\dt bookings.*
\dv bookings.*
```

`airports` и `aircrafts` находятся среди представлений. Запрашивать их можно
через `SELECT`, как таблицы. SQL-запросы заканчиваются `;`.

## 8. Получите данные о самолётах

```sql
SELECT * FROM aircrafts;
SELECT aircraft_code, model FROM aircrafts;
```

Первый запрос выводит все столбцы, второй — только код и модель. Будет 9 строк.

## 9. Найдите аэропорты Москвы

```sql
SELECT * FROM airports WHERE city = 'Москва';
SELECT count(*) FROM airports WHERE city = 'Москва';
```

Первый запрос вернёт аэропорты, второй — их количество: **3**.

## 10. Отсортируйте и ограничьте результат

```sql
SELECT * FROM airports ORDER BY city, airport_code LIMIT 5;
```

`ORDER BY` задаёт порядок, `LIMIT 5` оставляет пять строк.

## 11. Найдите города по окончанию названия

```sql
SELECT airport_name, city
FROM airports
WHERE city LIKE '%бург'
ORDER BY city;
```

`%` означает любое количество символов. Запрос найдёт города,
названия которых заканчиваются на «бург».

## 12. Объедините данные через JOIN

```sql
SELECT f.flight_no, a.model
FROM flights AS f
JOIN aircrafts AS a ON a.aircraft_code = f.aircraft_code
ORDER BY f.flight_id
LIMIT 5;
```

Запрос показывает номер рейса и модель самолёта.
Чтобы выйти из `psql` в терминал, выполните `\q`.

## 13. Подключитесь через DBeaver или WebStorm

Создайте подключение PostgreSQL:

- Хост: `127.0.0.1`
- Порт: `65432`
- База: `demo`
- Пользователь: `demo`
- Пароль: `secret`

Это значения из `.env`. Если вы изменили их, используйте свои значения.
Для подключения с компьютера нужен порт **65432**, а не **5432**.

Нажмите «Проверить соединение», откройте SQL-редактор и выполните:

```sql
SET bookings.lang = 'ru';
SELECT * FROM bookings.airports WHERE city = 'Москва';
```

## 14. Выполните запрос из TypeScript

В терминале проекта установите зависимости:

```sh
npm ci
```

Создайте `query.ts` рядом с существующим `client.ts`:

```typescript
import { createClient } from './client.ts'

const client = createClient()

try {
    await client.connect()
    await client.query("SET bookings.lang = 'ru'")
    const result = await client.query(
        'SELECT airport_name, city FROM bookings.airports WHERE city = $1',
        ['Москва'],
    )
    console.table(result.rows)
} finally {
    await client.end()
}
```

Запустите:

```sh
npm run script -- query.ts
```

Команда загружает `.env` и запускает TypeScript через `tsx`. В терминале
появятся три аэропорта Москвы. `$1` получает значение из массива `['Москва']` —
так параметры передаются отдельно от текста SQL.

Если нужен готовый пример без создания файла, выполните `npm run lesson:airports`:
он использует английские названия и выводит аэропорты Москвы и городов
с окончанием `burg`.

`npm run example` запускает отдельную демонстрацию CRUD: `example.ts` создаёт
временную таблицу `demo_users`, выполняет INSERT, SELECT, UPDATE и DELETE,
затем закрывает соединение. Эта таблица не входит в схему демобазы авиаперевозок.
С данными `bookings.airports` работают `airports.ts` и созданный выше `query.ts`.

Проверить типы без выполнения запросов можно командой `npm run check`.

## 15. Остановите базу

Выполняйте этот шаг только после окончания работы: он останавливает сервер,
и подключиться к нему будет нельзя. Закройте SQL-клиенты и выполните в терминале:

```sh
docker compose down
```

Данные сохранятся. Для следующего занятия выполните `docker compose up -d`;
повторно импортировать демобазу не нужно.
