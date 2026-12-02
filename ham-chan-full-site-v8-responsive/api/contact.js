// Vercel Serverless Function: sends messages from the website contact form.
// RESEND_API_KEY is configured securely in Vercel; do not put it in browser code.
const from = 'Ham Chan Website <contact@hamchanpianist.com>';
const recipient = 'drhcpiano@gmail.com';

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  console.info('Contact POST received');
  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Invalid request body' }); }
  }
  const { Name, Email, Subject, Message, website } = body;
  // Hidden bot trap if implemented later. Ignore obvious bot submissions.
  if (website) return res.status(200).json({ ok: true });
  if (typeof Name !== 'string' || !Name.trim() || Name.length > 200 ||
      typeof Email !== 'string' || Email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(Email) ||
      typeof Message !== 'string' || !Message.trim() || Message.length > 10000 ||
      (Subject !== undefined && (typeof Subject !== 'string' || Subject.length > 300))) {
    console.warn('Contact validation failed');
    return res.status(400).json({ error: 'Please check your form fields.' });
  }
  if (!process.env.RESEND_API_KEY) {
    console.error('Resend API key missing');
    return res.status(503).json({ error: 'Email service unavailable' });
  }
  const safeSubject = (Subject || 'Website inquiry').replace(/[\r\n]/g, ' ').trim();
  const plain = `New inquiry from hamchanpianist.com

Name: ${Name.trim()}
Email: ${Email.trim()}
Subject: ${safeSubject}

Message:
${Message.trim()}`;
  try {
    console.info('Contact sending via Resend');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        reply_to: Email.trim(),
        subject: `Website inquiry: ${safeSubject || 'No subject'}`,
        text: plain
      })
    });
    if (!response.ok) {
      console.error('Resend rejected contact form email', response.status);
      return res.status(502).json({ error: 'Unable to deliver your message' });
    }
    console.info('Resend accepted contact email');
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Contact form send exception:', error);
    return res.status(502).json({ error: 'Unable to deliver your message' });
  }
};
