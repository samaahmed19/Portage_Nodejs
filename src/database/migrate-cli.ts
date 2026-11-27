import { migrate } from './migrator';

// Usage: DATABASE_URL=... node dist/database/migrate-cli.js
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
migrate({ databaseUrl: url })
  .then((applied) => {
    console.log(applied.length ? `Done: ${applied.join(', ')}` : 'Database is up to date');
  })
  .catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
