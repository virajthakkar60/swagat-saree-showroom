# સ્વાગત સાડી શો રૂમ — website

Static site. No server, no database, no monthly cost.

```
index.html          the website
admin.html          catalog manager (add/edit sarees + photos)
data/catalog.json   all categories and products live here
images/             saree photos uploaded from the admin panel
```

The site reads `data/catalog.json` at load. The admin panel edits that file and
uploads photos straight into this repository through GitHub's API, so publishing
a new saree is just: open admin → add → publish.

---

## 1. Put the site on GitHub

1. Go to <https://github.com/new>, name it `swagat-sarees`, keep it **Public**
   (public repos get free Netlify + free GitHub Pages), create.
2. On the repo page → **Add file → Upload files** → drag in everything from this
   folder (keep the `data/` and `images/` folders) → **Commit changes**.

## 2. Host it on Netlify (free)

1. <https://app.netlify.com> → sign in with GitHub.
2. **Add new site → Import an existing project → GitHub →** pick `swagat-sarees`.
3. Build command: leave empty. Publish directory: `.` → **Deploy**.
4. You get a live URL like `swagat-sarees.netlify.app` straight away.

Every time the repo changes — including from the admin panel — Netlify redeploys
in about a minute.

## 3. Point your domain at it

In Netlify: **Domain management → Add a domain** → type your domain → follow the
verification. Then at your registrar's DNS panel:

| Record | Host / Name | Value |
|---|---|---|
| A | `@` (or blank) | `75.2.60.5` |
| CNAME | `www` | `your-site-name.netlify.app` |

If your registrar supports ALIAS / ANAME / CNAME flattening, use that for `@`
pointing at `apex-loadbalancer.netlify.com` instead of the A record — it is
faster than the plain A record.

DNS usually takes 15 minutes to a few hours. Netlify issues the free SSL
certificate automatically once the records resolve, so the site ends up on
`https://` with no extra step.

---

## 4. Set up the admin panel (one time)

The admin panel needs a GitHub token so it can save changes.

1. GitHub → click your avatar → **Settings → Developer settings →
   Personal access tokens → Fine-grained tokens → Generate new token**.
2. Fill in:
   - **Token name:** `swagat-admin`
   - **Expiration:** 1 year (set a reminder to regenerate)
   - **Repository access:** *Only select repositories* → `swagat-sarees`
   - **Permissions → Repository permissions → Contents → Read and write**
     (leave everything else as No access)
3. **Generate token** and copy it — GitHub shows it only once.
4. Open `https://your-domain.com/admin.html`, open **GitHub કનેક્શન સેટિંગ્સ**,
   fill in username, repo name, branch `main`, paste the token, press
   **કનેક્ટ કરો**.

The token is saved in that browser's local storage only. It is never written
into the site, never sent anywhere except GitHub. On a shared computer, press
**ટોકન ભૂલી જાઓ** when finished. If a token ever leaks, delete it on GitHub and
generate a new one — it can only touch this one repository.

## 5. Daily use

- **નવી સાડી ઉમેરો** → choose the photo, fill the name, pick the category, save.
- Reorder with the up/down arrows — that is the order shown on the site.
- **કેટેગરી મેનેજ કરો** → add or rename a category. New categories appear as
  filter pills on the site automatically.
- Nothing is live until you press **સાઇટ પર પબ્લિશ કરો**. Netlify updates the
  site about a minute later.
- No GitHub token? Use **JSON ડાઉનલોડ** and upload `catalog.json` into the
  repo's `data/` folder by hand.

Photos are shrunk to max 1000px JPEG in the browser before upload, so the repo
stays small and the site stays fast on mobile data. A saree with no photo shows
a maroon-and-gold "photo coming soon" panel rather than a broken image.

## Editing the page text

Everything outside the product grid — the hero, about, trust pillars, reviews,
address, timings — is plain HTML in `index.html`. Search for the Gujarati text
and change it. The phone number appears as `917016837641` (WhatsApp links) and
`+917016837641` (tel links).

## A note on previewing locally

Double-clicking `index.html` opens it from `file://`, where browsers refuse to
read `data/catalog.json`. The page falls back to the copy embedded in
`#catalog-seed`, so it still renders, but it will not show your newest products.
To preview properly, run a tiny local server in the folder:

```
python -m http.server 8080
```

then open <http://localhost:8080>. The admin panel also needs this (or the live
site) to work.
