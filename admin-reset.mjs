// For an admin who forgot their password: npm run admin:reset -- name@example.com
import {openCentral,hashPassword,temporaryPassword} from './central.mjs';
const email=(process.argv[2]||'').trim(),central=openCentral(),row=email&&central.sql.prepare('SELECT * FROM admins WHERE email=?').get(email);
if(!row){console.error(email?`No admin uses ${email}.`:'Usage: npm run admin:reset -- name@example.com');process.exitCode=1;}
else{const password=temporaryPassword(),h=hashPassword(password);central.sql.prepare('UPDATE admins SET password_hash=?,salt=?,must_change=1,disabled=0 WHERE id=?').run(h.hash,h.salt,row.id);central.sql.prepare('DELETE FROM sessions WHERE admin_id=?').run(row.id);central.audit(null,'Reset an admin password from the command line',null,row.email);console.log(`Temporary password for ${row.email}: ${password}\nYou choose a new one when you sign in.`);}
central.close();
