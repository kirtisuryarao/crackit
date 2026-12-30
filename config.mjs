import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const envFile=fileURLToPath(new URL('./.env',import.meta.url));
if(existsSync(envFile))process.loadEnvFile(envFile);

export function demoPassword(){
  const password=process.env.DEMO_PASSWORD;
  if(typeof password!=='string'||password.length<12)throw new Error('Set DEMO_PASSWORD to at least 12 characters in the environment or run npm run setup:env before creating demo accounts.');
  return password;
}
