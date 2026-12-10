// RUNAVAR — cópia dos backups para fora do servidor
// ------------------------------------------------------------------------------------------------
// Depois de cada backup (.json.gz), manda uma cópia para:
//   1) uma pasta em outro disco ou sincronizada com a nuvem (pendrive, HD externo, Google Drive, Dropbox):
//        RUNAVAR_BACKUP_COPY_DIR=/media/pixel/PENDRIVE/runavar-backups      (guarda os últimos "backupKeep")
//   2) um armazenamento compatível com S3 (Cloudflare R2, Backblaze B2, Wasabi, AWS...):
//        RUNAVAR_BACKUP_S3=https://<endpoint>/<bucket>        (ex.: https://<conta>.r2.cloudflarestorage.com/runavar)
//        RUNAVAR_BACKUP_S3_KEY=...  RUNAVAR_BACKUP_S3_SECRET=...  RUNAVAR_BACKUP_S3_REGION=auto (R2) ou a região do provedor
// Assinatura AWS Signature V4 feita aqui mesmo, sem dependências.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const sha = (d) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
function signingKey(secret, date, region, service) { return hmac(hmac(hmac(hmac('AWS4' + secret, date), region), service), 'aws4_request'); }
// cabeçalhos assinados para um PUT (path-style: https://endpoint/bucket/chave)
function signPut({ url, body, key, secret, region = 'auto', now = new Date() }) {
  const u = new URL(url); const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); const day = amzDate.slice(0, 8);
  const hash = sha(body); const canonPath = u.pathname.split('/').map((s) => encodeURIComponent(decodeURIComponent(s))).join('/');
  const canon = ['PUT', canonPath, '', `host:${u.host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${amzDate}`, '', 'host;x-amz-content-sha256;x-amz-date', hash].join('\n');
  const scope = `${day}/${region}/s3/aws4_request`; const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha(canon)].join('\n');
  const sig = hmac(signingKey(secret, day, region, 's3'), toSign).toString('hex');
  return { 'x-amz-date': amzDate, 'x-amz-content-sha256': hash, authorization: `AWS4-HMAC-SHA256 Credential=${key}/${scope}, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=${sig}` };
}

function setupOffsite({ RV, log, fetchImpl }) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  const COPY = process.env.RUNAVAR_BACKUP_COPY_DIR || RV.CONFIG.backupCopyDir || '';
  const S3 = (process.env.RUNAVAR_BACKUP_S3 || RV.CONFIG.backupS3 || '').replace(/\/$/, '');
  const KEY = process.env.RUNAVAR_BACKUP_S3_KEY || RV.CONFIG.backupS3Key || '', SECRET = process.env.RUNAVAR_BACKUP_S3_SECRET || RV.CONFIG.backupS3Secret || '';
  const REGION = process.env.RUNAVAR_BACKUP_S3_REGION || RV.CONFIG.backupS3Region || 'auto';
  const KEEP = RV.CONFIG.backupKeep || 14;
  const status = { copy: COPY ? { where: COPY } : null, s3: S3 && KEY && SECRET ? { where: S3.replace(/^https?:\/\//, '') } : null };
  async function send(file) {
    const name = path.basename(file); const out = [];
    if (status.copy) {
      try { fs.mkdirSync(COPY, { recursive: true }); fs.copyFileSync(file, path.join(COPY, name + '.tmp')); fs.renameSync(path.join(COPY, name + '.tmp'), path.join(COPY, name));
        const all = fs.readdirSync(COPY).filter((f) => /^runavar-.*\.json\.gz$/.test(f)).sort(); while (all.length > KEEP) fs.unlinkSync(path.join(COPY, all.shift()));
        Object.assign(status.copy, { ok: true, at: Date.now(), file: name, err: '' }); out.push('pasta');
      } catch (e) { Object.assign(status.copy, { ok: false, at: Date.now(), err: e.message }); log('backup externo (pasta) falhou:', e.message); }
    }
    if (status.s3) {
      try { const body = fs.readFileSync(file); const url = `${S3}/${name}`;
        const r = await doFetch(url, { method: 'PUT', headers: { ...signPut({ url, body, key: KEY, secret: SECRET, region: REGION }), 'content-type': 'application/gzip' }, body });
        if (r.status >= 300) throw new Error('HTTP ' + r.status + ' ' + String(await r.text()).slice(0, 200));
        Object.assign(status.s3, { ok: true, at: Date.now(), file: name, err: '' }); out.push('nuvem');
      } catch (e) { Object.assign(status.s3, { ok: false, at: Date.now(), err: e.message }); log('backup externo (nuvem) falhou:', e.message); }
    }
    if (out.length) log('backup externo:', name, '→', out.join(' e '));
    return out;
  }
  return { send, status, enabled: !!(status.copy || status.s3) };
}
module.exports = { setupOffsite, signPut, signingKey };
