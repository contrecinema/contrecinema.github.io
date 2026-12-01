import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SITE = 'https://contrecinema.com';
const DEFAULT_IMG = `${SITE}/assets/og-image.png`;
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const esc = s => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const abs = u => {
  if (!u) return DEFAULT_IMG;
  const s = String(u).trim();
  if (!s) return DEFAULT_IMG;
  if (/^https?:\/\//i.test(s)) return s;
  return `${SITE}/${s.replace(/^\//, '')}`;
};

// أول صورة متاحة: image_1 ثم أول صورة في قائمة images
const pickImage = a => {
  if (a.image_1 && String(a.image_1).trim()) return a.image_1;
  if (Array.isArray(a.images)) {
    const first = a.images.find(x => x && x.url);
    if (first) return first.url;
  }
  return '';
};

// وصف مختصر من النص إن لم يوجد excerpt
const pickDesc = a => {
  if (a.excerpt && String(a.excerpt).trim()) return String(a.excerpt).trim();
  if (a.content) {
    const plain = String(a.content)
      .replace(/^##[ \t]+/gm, '')
      .replace(/^>[ \t]?/gm, '')
      .replace(/\*\*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (plain) return plain.length > 160 ? plain.slice(0, 157) + '...' : plain;
  }
  return a.category || 'ضد السينما !؟ — مجلة عربية مستقلة للنقد السينمائي';
};

const { data, error } = await sb
  .from('articles')
  .select('id,title,excerpt,content,category,image_1,images,visible')
  .or('visible.is.null,visible.eq.true');

if (error) throw error;

for (const a of data) {
  const dir = `share/${a.id}`;
  fs.mkdirSync(dir, { recursive: true });

  const target = `${SITE}/?a=${a.id}#article-${a.id}`;
  const desc = pickDesc(a);
  const img = abs(pickImage(a));
  const title = a.title || 'ضد السينما !؟';

  fs.writeFileSync(`${dir}/index.html`, `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ضد السينما">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${SITE}/share/${a.id}/">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="canonical" href="${SITE}/share/${a.id}/">
<script>location.replace(${JSON.stringify(target)});</script>
<noscript><meta http-equiv="refresh" content="0;url=${SITE}/?a=${a.id}"></noscript>
</head>
<body><a href="${SITE}/?a=${a.id}">${esc(title)}</a></body>
</html>`);
}

console.log(`Generated ${data.length} share pages`);
