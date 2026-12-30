import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';

try{
  writeFileSync(new URL('./.env',import.meta.url),`DEMO_PASSWORD=${randomBytes(24).toString('base64url')}\n`,{flag:'wx',mode:0o600});
  console.log('Created local .env with a generated demo password. Read it locally when signing in; do not commit this file.');
}catch(error){
  if(error.code==='EEXIST')console.log('.env already exists; it was left unchanged.');
  else throw error;
}
