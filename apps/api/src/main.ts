import { apiEnvSchema, loadDotEnv, parseEnv } from '@futuretech/backend-core';
import { createApp } from './create-app.js';

loadDotEnv();
const env = parseEnv(apiEnvSchema, process.env);
const app = await createApp(env);
await app.listen(env.API_PORT);
