// Миграции обоих сервисов: один и тот же скрипт для разработки и production.
//   node scripts/migrate.mjs         — выполнить новые
//   node scripts/migrate.mjs status  — показать, какие выполнены
//   node scripts/migrate.mjs fresh   — удалить все таблицы и выполнить заново (только разработка)
import { readFile } from 'node:fs/promises';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const { DB_HOST, DB_PORT, DB_DATABASE, CONSUMER_DB_DATABASE, DB_USERNAME, DB_PASSWORD, NODE_ENV } =
  process.env;

// У каждого сервиса своя база и своя папка миграций
const services = [
  { name: 'api', database: DB_DATABASE, folder: 'apps/api/drizzle', outbox: true },
  { name: 'consumer', database: CONSUMER_DB_DATABASE, folder: 'apps/consumer/drizzle' },
];

const connect = (database) =>
  drizzle({
    connection: {
      host: DB_HOST,
      port: Number(DB_PORT ?? 5432),
      database,
      user: DB_USERNAME,
      password: DB_PASSWORD,
    },
  });

/** Первую базу создаёт сам PostgreSQL, остальные — этот скрипт. */
async function createDatabases() {
  const db = connect(DB_DATABASE);
  try {
    for (const { database } of services) {
      const { rowCount } = await db.$client.query('select 1 from pg_database where datname = $1', [
        database,
      ]);
      if (!rowCount) await db.$client.query(`create database "${database.replaceAll('"', '""')}"`);
    }
  } finally {
    await db.$client.end();
  }
}

async function status(db, folder) {
  const { entries } = JSON.parse(await readFile(`${folder}/meta/_journal.json`, 'utf8'));
  const table = await db.$client.query(
    `select to_regclass('drizzle.__drizzle_migrations') as name`,
  );
  // Drizzle выполняет миграции новее последней выполненной, поэтому сравниваем так же
  const { rows } = table.rows[0].name
    ? await db.$client.query('select max(created_at) as last from drizzle.__drizzle_migrations')
    : { rows: [{ last: null }] };

  if (entries.length === 0) console.log('  Миграций пока нет');
  for (const { tag, when } of entries) {
    console.log(`  [${when <= Number(rows[0].last ?? 0) ? 'X' : ' '}] ${tag}`);
  }
}

const command = process.argv[2] ?? 'run';
if (command === 'fresh' && NODE_ENV === 'production') {
  console.error('fresh удаляет все данные и в production не выполняется');
  process.exit(1);
}

let current = 'создание баз';
let db;
try {
  await createDatabases();
  for (const { name, database, folder, outbox } of services) {
    current = name;
    db = connect(database);
    if (command === 'status') {
      console.log(`${name}:`);
      await status(db, folder);
    } else {
      if (command === 'fresh') {
        await db.$client.query('drop schema if exists drizzle, nest_outbox, public cascade');
        await db.$client.query('create schema public');
      }
      await migrate(db, { migrationsFolder: folder });
      // Таблицы outbox создаёт сам пакет @nestjs/outbox, в схеме nest_outbox
      if (outbox) await new PostgresOutboxStore({ executor: fromDrizzle(db) }).migrate();
      console.log(`${name}: миграции выполнены`);
    }
    await db.$client.end();
    db = undefined;
  }
} catch (error) {
  console.error(`Миграция не выполнена (${current}): ${error.cause?.message ?? error.message}`);
  if (error.query) console.error(`Запрос: ${error.query.trim()}`);
  process.exitCode = 1;
} finally {
  await db?.$client.end();
}
