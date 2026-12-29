const UPSTREAM = 'https://api.guerrillamail.com/ajax.php';
const ALLOWED_ACTIONS = new Set([
  'get_email_address',
  'set_email_user',
  'get_email_list',
  'fetch_email',
  'del_email'
]);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const action = String(req.query.f || '').trim();
  if (!ALLOWED_ACTIONS.has(action)) {
    return res.status(400).json({ error: 'Action tidak valid.' });
  }

  const params = new URLSearchParams();
  params.set('f', action);
  params.set('ip', '127.0.0.1');
  params.set('agent', 'VercelTempMail/2.0');

  const sid = String(req.query.sid_token || '').trim();
  if (sid) params.set('sid_token', sid);

  if (action === 'set_email_user') {
    const user = String(req.query.email_user || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    if (!user || user.length < 3) {
      return res.status(400).json({ error: 'Username minimal 3 karakter.' });
    }
    params.set('email_user', user);
    params.set('lang', 'en');
  }

  if (action === 'get_email_list') {
    params.set('offset', String(Number.parseInt(req.query.offset || '0', 10) || 0));
  }

  if (action === 'fetch_email') {
    const emailId = String(req.query.email_id || '').trim();
    if (!emailId) {
      return res.status(400).json({ error: 'Parameter email_id wajib diisi.' });
    }
    params.set('email_id', emailId);
  }

  if (action === 'del_email') {
    const emailId = String(req.query.email_id || '').trim();
    if (!emailId) {
      return res.status(400).json({ error: 'Parameter email_id wajib diisi.' });
    }
    params.append('email_ids[]', emailId);
  }

  try {
    const upstreamRes = await fetch(`${UPSTREAM}?${params.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VercelTempMail/2.0'
      }
    });

    if (!upstreamRes.ok) {
      return res.status(502).json({
        error: `Upstream Guerrilla Mail error (${upstreamRes.status}).`
      });
    }

    const data = await upstreamRes.json();
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({
      error: `Gagal menghubungi server email: ${err.message}`
    });
  }
}
