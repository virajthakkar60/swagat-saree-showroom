/*
 * Swagat Sarees — catalogue publisher
 *
 * Runs on Netlify (free tier). The admin page talks to this function with a
 * password; the function talks to GitHub with a token that lives only in
 * Netlify's environment variables. The browser never sees the token.
 *
 * Environment variables to set in Netlify (Site configuration → Environment variables):
 *   ADMIN_PASSWORD   the password the admin page asks for
 *   GITHUB_TOKEN     fine-grained token, Contents: Read and write, this repo only
 *   GITHUB_OWNER     e.g. virajthakkar60
 *   GITHUB_REPO      e.g. swagat-saree-showroom
 *   GITHUB_BRANCH    optional, defaults to main
 *
 * Actions (POST JSON):
 *   { action: "load",   password }                       → current catalogue from GitHub
 *   { action: "upload", password, files: [{path, base64}] } → commits photos
 *   { action: "save",   password, catalog }              → commits data/catalog.json
 */

const CATALOG_PATH = 'data/catalog.json';
const MAX_FILES_PER_CALL = 10;

const json = (status, body) => ({
    statusCode: status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
});

function safeEqual(a, b) {
    // constant-time comparison so password length/prefix can't be probed
    const crypto = require('crypto');
    const ba = Buffer.from(String(a || ''));
    const bb = Buffer.from(String(b || ''));
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
}

function env() {
    const e = process.env;
    const missing = ['ADMIN_PASSWORD', 'GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO'].filter(k => !e[k]);
    if (missing.length) throw new Error('Netlify environment variables not set: ' + missing.join(', '));
    return {
        password: e.ADMIN_PASSWORD,
        token: e.GITHUB_TOKEN,
        owner: e.GITHUB_OWNER,
        repo: e.GITHUB_REPO,
        branch: e.GITHUB_BRANCH || 'main'
    };
}

function ghHeaders(token) {
    return {
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'swagat-sarees-admin'
    };
}

function ghUrl(cfg, path) {
    return 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' +
           encodeURIComponent(cfg.repo) + '/contents/' + path.split('/').map(encodeURIComponent).join('/');
}

async function ghRead(cfg, path) {
    const res = await fetch(ghUrl(cfg, path) + '?ref=' + encodeURIComponent(cfg.branch), { headers: ghHeaders(cfg.token) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('GitHub ' + res.status + ' reading ' + path + ': ' + (await res.text()).slice(0, 200));
    return res.json();
}

async function ghWrite(cfg, path, base64content, message, sha) {
    const body = { message, content: base64content, branch: cfg.branch };
    if (sha) body.sha = sha;
    const res = await fetch(ghUrl(cfg, path), { method: 'PUT', headers: ghHeaders(cfg.token), body: JSON.stringify(body) });
    if (!res.ok) throw new Error('GitHub ' + res.status + ' writing ' + path + ': ' + (await res.text()).slice(0, 200));
    return res.json();
}

function decodeBase64Utf8(b64) {
    return Buffer.from(String(b64).replace(/\n/g, ''), 'base64').toString('utf8');
}

function validPath(p) {
    // photos may only land inside images/, with a plain file name
    return typeof p === 'string' && /^images\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(p);
}

exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'POST only' });

    let body;
    try { body = JSON.parse(event.body || '{}'); }
    catch (e) { return json(400, { ok: false, error: 'Bad JSON' }); }

    let cfg;
    try { cfg = env(); }
    catch (e) { return json(500, { ok: false, error: e.message }); }

    if (!safeEqual(body.password, cfg.password)) {
        return json(401, { ok: false, error: 'Wrong password' });
    }

    try {
        if (body.action === 'load') {
            const file = await ghRead(cfg, CATALOG_PATH);
            const catalog = file ? JSON.parse(decodeBase64Utf8(file.content)) : { categories: [], products: [] };
            return json(200, { ok: true, catalog });
        }

        if (body.action === 'upload') {
            const files = Array.isArray(body.files) ? body.files : [];
            if (!files.length) return json(400, { ok: false, error: 'No files' });
            if (files.length > MAX_FILES_PER_CALL) return json(400, { ok: false, error: 'Too many files in one call' });
            const written = [];
            for (const f of files) {
                if (!validPath(f.path)) return json(400, { ok: false, error: 'Invalid photo path: ' + f.path });
                if (typeof f.base64 !== 'string' || f.base64.length < 100) return json(400, { ok: false, error: 'Invalid photo data for ' + f.path });
                await ghWrite(cfg, f.path, f.base64, 'Add photo ' + f.path);
                written.push(f.path);
            }
            return json(200, { ok: true, written });
        }

        if (body.action === 'save') {
            const catalog = body.catalog;
            if (!catalog || !Array.isArray(catalog.categories) || !Array.isArray(catalog.products)) {
                return json(400, { ok: false, error: 'Catalogue is malformed' });
            }
            const current = await ghRead(cfg, CATALOG_PATH);
            const content = Buffer.from(JSON.stringify(catalog, null, 2) + '\n', 'utf8').toString('base64');
            await ghWrite(cfg, CATALOG_PATH, content,
                'Update catalogue (' + catalog.products.length + ' products)', current ? current.sha : undefined);
            return json(200, { ok: true, products: catalog.products.length });
        }

        return json(400, { ok: false, error: 'Unknown action' });
    } catch (e) {
        return json(502, { ok: false, error: e.message });
    }
};
