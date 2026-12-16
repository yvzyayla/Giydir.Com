import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import 'dotenv/config';

const app = express();
const port = Number(process.env.PORT || 3000);

// Render and similar hosts sit behind one trusted reverse proxy.
if (process.env.RENDER || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-origin' } }));
if (process.env.ALLOWED_ORIGIN) app.use(cors({ origin: process.env.ALLOWED_ORIGIN }));
app.use(express.static(new URL('../public', import.meta.url).pathname, { maxAge: '1h' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 7 * 1024 * 1024, files: 2, fields: 4 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    cb(ok ? null : new Error('Yalnızca JPG, PNG veya WEBP görsel kabul edilir.'), ok);
  }
});

const startLimiter = rateLimit({ windowMs: 60_000, limit: 3, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Çok fazla deneme isteği gönderildi. Bir dakika sonra tekrar dene.' } });
const pollLimiter = rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Durum kontrol sınırına ulaşıldı. Biraz bekleyip tekrar dene.' } });

const toDataUri = file => `data:${file.detectedType};base64,${file.buffer.toString('base64')}`;
const categoryMap = { 'Üst giyim': 'tops', 'Alt giyim': 'bottoms', 'Elbise': 'one-pieces', 'Ceket': 'tops' };

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, service: 'Giydir.com API', aiConfigured: Boolean(process.env.FASHN_API_KEY), version: '1.4.0' });
});

app.post('/api/try-on', startLimiter, upload.fields([
  { name: 'person', maxCount: 1 },
  { name: 'garment', maxCount: 1 }
]), async (req, res) => {
  const person = req.files?.person?.[0];
  const garment = req.files?.garment?.[0];
  if (!person || !garment) return res.status(400).json({ error: 'Kişi fotoğrafı ve kıyafet fotoğrafı gerekli.' });
  if (!process.env.FASHN_API_KEY) {
    return res.status(503).json({ error: 'AI bağlantısı henüz etkin değil. Yetkili proje yöneticisi sunucuya güvenli API anahtarı eklemeli.' });
  }

  try {
    // Check actual file signatures; do not trust the browser-supplied MIME type alone.
    for (const file of [person, garment]) {
      const detected = await fileTypeFromBuffer(file.buffer);
      if (!detected || !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime) || detected.mime !== file.mimetype) {
        return res.status(415).json({ error: 'Dosya içeriği geçerli bir JPG, PNG veya WEBP görseli değil.' });
      }
      file.detectedType = detected.mime;
    }

    const category = categoryMap[req.body.category] || 'auto';
    const garmentLabel = category === 'tops' ? 'garment' : category === 'bottoms' ? 'garment' : 'garment';
    const prompt = `Virtual try-on: put the ${garmentLabel} shown in the second image onto the adult person shown in the first image. Preserve the person's identity, pose, body proportions, and the garment's design, color, pattern, and details. Create one realistic, natural-looking fashion try-on image. Do not add extra garments or accessories.`;
    const startResponse = await fetch('https://api.fashn.ai/v1/agent/images/run', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.FASHN_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        images: [toDataUri(person), toDataUri(garment)],
        resolution: '1k',
        return_base64: true
      }),
      signal: AbortSignal.timeout(45_000)
    });
    const started = await startResponse.json().catch(() => ({}));
    if (!startResponse.ok || !started.id) {
      const message = started.error?.message || started.message || started.error || 'AI isteği başlatılamadı.';
      return res.status(startResponse.status === 429 ? 429 : 502).json({ error: String(message) });
    }
    res.set('Cache-Control', 'no-store');
    return res.status(202).json({ ok: true, id: String(started.id) });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return res.status(timeout ? 504 : 502).json({ error: timeout ? 'AI servisine bağlanma zaman aşımına uğradı.' : 'AI servisine şu anda ulaşılamıyor.' });
  }
});

app.get('/api/try-on/:id', pollLimiter, async (req, res) => {
  const id = req.params.id;
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(id)) return res.status(400).json({ error: 'Geçersiz işlem numarası.' });
  if (!process.env.FASHN_API_KEY) return res.status(503).json({ error: 'AI bağlantısı yapılandırılmamış.' });
  try {
    const response = await fetch(`https://api.fashn.ai/v1/agent/status/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${process.env.FASHN_API_KEY}` },
      signal: AbortSignal.timeout(15_000)
    });
    const status = await response.json().catch(() => ({}));
    res.set('Cache-Control', 'no-store');
    if (!response.ok) return res.status(502).json({ error: 'AI sonucu kontrol edilirken bağlantı hatası oluştu.' });
    if (status.status === 'completed') {
      const image = (status.predictions || []).find(p => p.status === 'completed' && p.results?.length)?.results?.[0];
      if (image) return res.json({ ok: true, status: 'completed', image, creditsUsed: status.credits_used ?? null, message: 'Sanal deneme tamamlandı.' });
      return res.status(422).json({ error: 'AI işlemi tamamlandı ancak görüntü sonucu bulunamadı.' });
    }
    if (status.status === 'failed') {
      return res.status(422).json({ error: status.error?.message || 'Bu fotoğraflarla deneme tamamlanamadı. Daha sonra tekrar deneyebilirsin.' });
    }
    return res.json({ ok: true, status: status.status || 'processing' });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return res.status(timeout ? 504 : 502).json({ error: timeout ? 'AI durum kontrolü zaman aşımına uğradı.' : 'AI servisine şu anda ulaşılamıyor.' });
  }
});

app.use((err, _req, res, _next) => {
  const status = err instanceof multer.MulterError ? 400 : 400;
  res.status(status).json({ error: err.message || 'İstek işlenemedi.' });
});

app.listen(port, '0.0.0.0', () => console.log(`Giydir.com hazır: http://0.0.0.0:${port}`));
