import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: './organization/schema.prisma',
  migrations: { path: './organization/migrations' },
  datasource: { url: process.env.ORG_V2_STAGING_DATABASE_URL },
});
