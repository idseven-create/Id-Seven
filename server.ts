import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";
import Stripe from "stripe";
import twilio from "twilio";
const { Twilio } = twilio as any;
import { Resend } from "resend";
import adminPkg from "firebase-admin";
const admin = adminPkg;
import { getTenantPool, queryTenant, TenantConfig } from "./src/lib/db.ts";

dotenv.config();

// ─── Firebase Admin ───────────────────────────────────────────────────────────
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    if (!admin.apps?.length) {
      admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
      console.log("Firebase Admin initialized.");
    }
  } catch (error) {
    console.error("Failed to initialize Firebase Admin:", error);
  }
}

// ─── External Services ────────────────────────────────────────────────────────
const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-01-27' as any })
  : null;

const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  ? new Twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const { Pool } = pg;
const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));

// ─── Master DB Pool ───────────────────────────────────────────────────────────
const masterPool = new Pool({
  host: process.env.MASTER_DB_HOST || 'localhost',
  port: parseInt(process.env.MASTER_DB_PORT || '5432'),
  user: process.env.MASTER_DB_USER || 'postgres',
  password: process.env.MASTER_DB_PASSWORD,
  database: process.env.MASTER_DB_NAME || 'idmedic_master',
  connectionTimeoutMillis: 2000,
});

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const requestCounts: Record<string, { count: number, resetAt: number }> = {};
const rateLimitMiddleware = (req: any, res: any, next: any) => {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  const now = Date.now();
  if (!requestCounts[ip] || now > requestCounts[ip].resetAt) {
    requestCounts[ip] = { count: 1, resetAt: now + 60000 };
  } else {
    requestCounts[ip].count++;
  }
  if (requestCounts[ip].count > 200) {
    return res.status(429).json({ error: 'Too many requests' });
  }
  next();
};
app.use(rateLimitMiddleware);

// ─── Tenant Middleware ────────────────────────────────────────────────────────
const tenantMiddleware = async (req: any, res: any, next: any) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const hostname = (host as string).split(':')[0];

  try {
    if (process.env.MASTER_DB_HOST || process.env.DATABASE_URL) {
      const result = await masterPool.query(
        'SELECT * FROM tenants WHERE hostname = $1', [hostname]
      );
      if (result.rows.length > 0) {
        req.tenant = result.rows[0] as TenantConfig;
        return next();
      }
    }
    // Dev fallback
    req.tenant = {
      id: 0, name: 'IDMedic', hostname,
      branding: { name: 'IDMedic', primaryColor: '#007e65', secondaryColor: '#4f46e5' },
      modules: { telemedicine: true, exams: true, pharmacy: false, ai: true }
    };
    return next();
  } catch (error: any) {
    req.tenant = {
      id: 0, name: 'IDMedic Dev', hostname,
      branding: { name: 'IDMedic', primaryColor: '#007e65', secondaryColor: '#4f46e5' },
      modules: { telemedicine: true, exams: true, pharmacy: false, ai: true }
    };
    return next();
  }
};

// ─── Health Check (before tenant middleware) ──────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    services: {
      stripe: !!stripe,
      twilio: !!twilioClient,
      resend: !!resend,
      firebase_admin: !!(admin.apps && admin.apps?.length > 0),
    }
  });
});

app.use("/api", tenantMiddleware);
app.use("/favicon.ico", tenantMiddleware);

// ─── Favicon ──────────────────────────────────────────────────────────────────
app.get("/favicon.ico", (req: any, res) => {
  if (req.tenant?.branding?.faviconUrl) {
    return res.redirect(req.tenant.branding.faviconUrl);
  }
  const defaultFavicon = path.join(process.cwd(), 'public', 'favicon.ico');
  res.sendFile(defaultFavicon);
});

// ─── Branding & Modules ───────────────────────────────────────────────────────
app.get("/api/branding", (req: any, res) => {
  res.json(req.tenant?.branding || { name: 'IDMedic', primaryColor: '#007e65' });
});

app.get("/api/modules", (req: any, res) => {
  res.json(req.tenant?.modules || { telemedicine: true, exams: true, pharmacy: false, ai: true });
});

// Update branding (Admin only)
app.post("/api/branding", async (req: any, res) => {
  const { clinicId, name, primaryColor, secondaryColor, logoUrl, hostname, modules } = req.body;
  if (!clinicId) return res.status(400).json({ error: 'clinicId required' });

  if (admin.apps?.length > 0) {
    try {
      await admin.firestore().collection('clinic_configs').doc(clinicId).set({
        name, primaryColor, secondaryColor, logoUrl, hostname, modules,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  res.json({ success: true, note: 'Firebase Admin not configured, changes not persisted server-side' });
});

// ─── SMS / Phone Verification ─────────────────────────────────────────────────
app.post("/api/notifications/verify", async (req, res) => {
  const { phone, code } = req.body;

  if (!twilioClient || !process.env.TWILIO_PHONE_NUMBER) {
    console.log(`[SMS Simulation] Code ${code} → ${phone}`);
    return res.json({ success: true, status: 'mocked', message: 'Código enviado (simulação)' });
  }

  try {
    await twilioClient.messages.create({
      body: `Seu código de verificação IDMedic: ${code}. Válido por 10 minutos.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone.startsWith('+') ? phone : `+55${phone.replace(/\D/g, '')}`
    });
    res.json({ success: true, status: 'sent' });
  } catch (error: any) {
    console.error('Twilio Error:', error.message);
    res.status(500).json({ success: false, error: 'Falha ao enviar SMS' });
  }
});

// ─── Admin Approve User ───────────────────────────────────────────────────────
app.post("/api/admin/approve", async (req, res) => {
  const { userId, email, name, role, password } = req.body;

  if (!userId) return res.status(400).json({ error: 'userId required' });

  try {
    // Update Firestore via Admin SDK if available
    if (admin.apps?.length > 0) {
      await admin.firestore().collection('users').doc(userId).update({
        status: 'approved',
        role: role || 'doctor',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } else {
      console.log(`[Admin Simulation] Approving user ${userId} as ${role}`);
    }

    // Send approval email
    if (resend && process.env.RESEND_FROM_EMAIL && email) {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL,
        to: email,
        subject: '✅ Sua conta IDMedic foi aprovada!',
        html: `
          <div style="font-family:sans-serif;max-width:500px;margin:auto;">
            <div style="background:#007e65;padding:30px;text-align:center;border-radius:12px 12px 0 0;">
              <h1 style="color:white;margin:0;">IDMedic</h1>
            </div>
            <div style="padding:30px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
              <h2>Olá, ${name}! 🎉</h2>
              <p>Sua conta profissional na IDMedic foi <strong>aprovada</strong>.</p>
              <p><strong>E-mail:</strong> ${email}</p>
              ${password ? `<p><strong>Senha temporária:</strong> ${password}</p><p style="color:#6b7280;font-size:14px;">Altere sua senha no primeiro acesso.</p>` : ''}
              <a href="https://idmedic.com.br" style="display:inline-block;background:#007e65;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px;">Acessar Plataforma</a>
            </div>
          </div>
        `
      });
    } else {
      console.log(`[Email Simulation] Approval email → ${email}`);
    }

    res.json({ success: true, message: 'Usuário aprovado' });
  } catch (error: any) {
    console.error('Approval Error:', error);
    res.status(500).json({ error: 'Erro ao aprovar usuário', details: error.message });
  }
});

// ─── Admin Reject User ────────────────────────────────────────────────────────
app.post("/api/admin/reject", async (req, res) => {
  const { userId, email, name, reason } = req.body;

  try {
    if (admin.apps?.length > 0) {
      await admin.firestore().collection('users').doc(userId).update({
        status: 'rejected',
        rejectionReason: reason || 'Não especificado',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    if (resend && process.env.RESEND_FROM_EMAIL && email) {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL,
        to: email,
        subject: 'Atualização sobre sua solicitação IDMedic',
        html: `<p>Olá ${name},</p><p>Sua solicitação foi analisada. Infelizmente não foi possível aprovar neste momento.</p><p>Motivo: ${reason || 'Não especificado'}</p>`
      });
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Email Notifications ──────────────────────────────────────────────────────
app.post("/api/notifications/email", async (req, res) => {
  const { to, subject, html, name } = req.body;

  if (!resend || !process.env.RESEND_FROM_EMAIL) {
    console.log(`[Email Simulation] To: ${to}, Subject: ${subject}`);
    return res.json({ success: true, status: 'mocked' });
  }

  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL,
      to, subject, html
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── Appointment Confirmation Email ──────────────────────────────────────────
app.post("/api/notifications/appointment-confirmation", async (req, res) => {
  const { patientEmail, patientName, doctorName, date, time, consultationType, protocolNumber } = req.body;

  const html = `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;">
      <div style="background:#007e65;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
        <h1 style="color:white;margin:0;font-size:20px;">IDMedic</h1>
        <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;">Consulta Confirmada ✅</p>
      </div>
      <div style="padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
        <h2 style="color:#111827;">Olá, ${patientName}!</h2>
        <p>Sua consulta foi agendada com sucesso.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#6b7280;">Médico</td><td style="padding:8px;font-weight:600;">${doctorName}</td></tr>
          <tr style="background:#f9fafb;"><td style="padding:8px;color:#6b7280;">Data</td><td style="padding:8px;font-weight:600;">${date}</td></tr>
          <tr><td style="padding:8px;color:#6b7280;">Horário</td><td style="padding:8px;font-weight:600;">${time}</td></tr>
          <tr style="background:#f9fafb;"><td style="padding:8px;color:#6b7280;">Tipo</td><td style="padding:8px;font-weight:600;">${consultationType === 'telemedicina' ? '📹 Telemedicina' : '🏥 Presencial'}</td></tr>
          ${protocolNumber ? `<tr><td style="padding:8px;color:#6b7280;">Protocolo</td><td style="padding:8px;font-weight:600;font-family:monospace;">${protocolNumber}</td></tr>` : ''}
        </table>
        <a href="https://idmedic.com.br" style="display:inline-block;background:#007e65;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;">Acessar Portal do Paciente</a>
      </div>
    </div>
  `;

  if (!resend || !process.env.RESEND_FROM_EMAIL) {
    console.log(`[Email Simulation] Appointment confirmation → ${patientEmail}`);
    return res.json({ success: true, status: 'mocked' });
  }

  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL,
      to: patientEmail,
      subject: `✅ Consulta confirmada com ${doctorName}`,
      html
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── WhatsApp ─────────────────────────────────────────────────────────────────
const sendWhatsAppMessage = async (to: string, message: string) => {
  const url = process.env.WHATSAPP_API_URL || '';
  const key = process.env.WHATSAPP_API_KEY || '';
  const instance = process.env.WHATSAPP_INSTANCE || '';
  const token = process.env.WHATSAPP_CLIENT_TOKEN || '';

  if (!url || !key) {
    console.log(`[WhatsApp Simulation] To: ${to}: ${message.substring(0, 50)}...`);
    return { success: true, status: 'mocked' };
  }

  let apiUrl = url;
  if (instance) apiUrl = apiUrl.replace('{{INSTANCE}}', instance);
  if (token) apiUrl = apiUrl.replace('{{TOKEN}}', token);

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
      'apikey': key,
      'Client-Token': token
    },
    body: JSON.stringify({ phone: to, number: to, message, text: message })
  });

  const data = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(data));
  return { success: true, status: 'sent', data };
};

app.post("/api/notifications/whatsapp", async (req, res) => {
  const { to, message } = req.body;
  try {
    const result = await sendWhatsAppMessage(to, message);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/notifications/whatsapp/test", async (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.status(400).json({ error: 'phone required' });
  try {
    const result = await sendWhatsAppMessage(phone as string, '✅ Teste IDMedic: sua integração está funcionando!');
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── Push Notifications ───────────────────────────────────────────────────────
app.post("/api/notifications/push", async (req, res) => {
  const { token, title, body, data } = req.body;
  if (!token) return res.status(400).json({ error: 'token required' });

  if (admin.apps?.length > 0) {
    try {
      await admin.messaging().send({ token, notification: { title, body }, data: data || {} });
      return res.json({ success: true });
    } catch (err: any) {
      console.error('Push notification error:', err.message);
    }
  }

  console.log(`[Push Simulation] Token: ${token?.substring(0, 20)}... Title: ${title}`);
  res.json({ success: true, status: 'mocked' });
});

// ─── Stripe Checkout ──────────────────────────────────────────────────────────
app.post("/api/create-checkout-session", async (req: any, res) => {
  const { amount, title, subtitle, userId, metadata } = req.body;

  if (!stripe) {
    return res.json({
      id: 'cs_mock_' + Date.now(),
      url: `${req.headers.origin || 'http://localhost:3000'}/?payment=success`,
      mock: true
    });
  }

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'brl',
          product_data: { name: title, description: subtitle },
          unit_amount: Math.round(amount * 100),
        },
        quantity: 1,
      }],
      mode: 'payment',
      metadata: { userId: userId || 'unknown', ...metadata },
      success_url: `${req.headers.origin || 'http://localhost:3000'}/?payment=success`,
      cancel_url: `${req.headers.origin || 'http://localhost:3000'}/?payment=cancel`,
    });
    res.json({ id: session.id, url: session.url });
  } catch (error: any) {
    console.error('Stripe error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stripe Subscription
app.post("/api/create-subscription", async (req: any, res) => {
  const { priceId, customerId, email } = req.body;

  if (!stripe) {
    return res.json({ subscriptionId: 'sub_mock_' + Date.now(), mock: true });
  }

  try {
    let customer = customerId;
    if (!customer && email) {
      const cust = await stripe.customers.create({ email });
      customer = cust.id;
    }

    const subscription = await stripe.subscriptions.create({
      customer,
      items: [{ price: priceId }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    });

    res.json({ subscriptionId: subscription.id, customerId: customer });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Stripe Webhook ───────────────────────────────────────────────────────────
app.post("/api/webhooks/stripe", express.raw({ type: 'application/json' }), async (req: any, res) => {
  const sig = req.headers['stripe-signature'];

  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.warn('Stripe Webhook: secret not configured');
    return res.status(400).send('Webhook Error: Not configured');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const { userId, plan } = session.metadata || {};
      console.log(`Payment success: user=${userId}, plan=${plan}`);
      if (admin.apps?.length > 0 && userId) {
        await admin.firestore().collection('users').doc(userId).update({
          plan: plan || 'pro',
          subscriptionStatus: 'active',
          stripeCustomerId: session.customer as string,
        }).catch(console.error);
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      console.log(`Subscription cancelled: ${sub.id}`);
      break;
    }
  }

  res.json({ received: true });
});

// ─── Doctors API ──────────────────────────────────────────────────────────────
app.get("/api/doctors", async (req: any, res) => {
  const { specialty, location, limit: lim = 20, offset = 0 } = req.query;

  if (admin.apps?.length > 0) {
    try {
      let q = admin.firestore().collection('doctors') as any;
      if (specialty) q = q.where('specialtyName', '==', specialty);
      const snap = await q.limit(Number(lim)).get();
      const doctors = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      return res.json({ doctors, total: doctors.length });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({ doctors: [], total: 0, note: 'Firebase Admin not configured' });
});

app.get("/api/doctors/:id", async (req, res) => {
  const { id } = req.params;

  if (admin.apps?.length > 0) {
    try {
      const doc = await admin.firestore().collection('doctors').doc(id).get();
      if (!doc.exists) return res.status(404).json({ error: 'Doctor not found' });
      return res.json({ id: doc.id, ...doc.data() });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.status(404).json({ error: 'Not found' });
});

// ─── Appointments API ─────────────────────────────────────────────────────────
app.get("/api/appointments", async (req: any, res) => {
  const { patientUid, doctorId, date, status, tenantId } = req.query;

  if (admin.apps?.length > 0) {
    try {
      let q = admin.firestore().collection('appointments') as any;
      if (patientUid) q = q.where('patientUid', '==', patientUid);
      if (doctorId) q = q.where('doctorId', '==', doctorId);
      if (date) q = q.where('date', '==', date);
      if (status) q = q.where('status', '==', status);
      if (tenantId) q = q.where('tenantId', '==', tenantId);
      q = q.orderBy('createdAt', 'desc').limit(50);
      const snap = await q.get();
      return res.json(snap.docs.map((d: any) => ({ id: d.id, ...d.data() })));
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json([]);
});

app.patch("/api/appointments/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status, message } = req.body;

  if (!status) return res.status(400).json({ error: 'status required' });

  if (admin.apps?.length > 0) {
    try {
      await admin.firestore().collection('appointments').doc(id).update({
        status,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        trackingHistory: admin.firestore.FieldValue.arrayUnion({
          status, message: message || status,
          timestamp: new Date().toISOString()
        })
      });
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({ success: true, note: 'Firebase Admin not configured' });
});

// ─── Users API ────────────────────────────────────────────────────────────────
app.get("/api/users", async (req: any, res) => {
  const { tenantId, role, status } = req.query;

  if (admin.apps?.length > 0) {
    try {
      let q = admin.firestore().collection('users') as any;
      if (tenantId) q = q.where('tenantId', '==', tenantId);
      if (role) q = q.where('role', '==', role);
      if (status) q = q.where('status', '==', status);
      const snap = await q.get();
      return res.json(snap.docs.map((d: any) => ({ uid: d.id, ...d.data() })));
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  try {
    const result = await queryTenant(req.tenant, 'SELECT id, name, email, role FROM users');
    res.json(result.rows);
  } catch (error) {
    res.json([]);
  }
});

// ─── Analytics API ────────────────────────────────────────────────────────────
app.get("/api/analytics/summary", async (req: any, res) => {
  const { tenantId } = req.query;
  const tid = tenantId || req.tenant?.hostname;

  if (admin.apps?.length > 0) {
    try {
      const [appts, users, exams] = await Promise.all([
        admin.firestore().collection('appointments').where('tenantId', '==', tid).get(),
        admin.firestore().collection('users').where('tenantId', '==', tid).get(),
        admin.firestore().collection('exam_bookings').where('tenantId', '==', tid).get(),
      ]);

      const appointmentData = appts.docs.map(d => d.data());
      const completedAppts = appointmentData.filter(a => a.status === 'completed');
      const paidAppts = appointmentData.filter(a => a.paymentStatus === 'paid');
      const revenue = paidAppts.reduce((sum, a) => sum + (a.price || 0), 0);

      return res.json({
        totalAppointments: appts.size,
        completedAppointments: completedAppts.length,
        totalUsers: users.size,
        totalExams: exams.size,
        revenue,
        completionRate: appts.size ? (completedAppts.length / appts.size * 100).toFixed(1) : 0,
        avgTicket: completedAppts.length ? (revenue / completedAppts.length).toFixed(0) : 0,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json({ totalAppointments: 0, completedAppointments: 0, totalUsers: 0, revenue: 0 });
});

// ─── Telehealth Room Token ────────────────────────────────────────────────────
app.post("/api/telehealth/token", async (req, res) => {
  const { appointmentId, userId, role } = req.body;
  if (!appointmentId) return res.status(400).json({ error: 'appointmentId required' });

  // In production: integrate with Daily.co, Twilio Video, Agora, etc.
  // For now, return a mock token
  const roomName = `idmedic-${appointmentId}`;
  const mockToken = Buffer.from(JSON.stringify({ roomName, userId, role, exp: Date.now() + 3600000 })).toString('base64');

  res.json({
    roomName,
    token: mockToken,
    roomUrl: `https://meet.jit.si/${roomName}`,
    provider: 'jitsi_mock'
  });
});

// ─── Medical Records API ──────────────────────────────────────────────────────
app.get("/api/medical-records/:patientUid", async (req, res) => {
  const { patientUid } = req.params;

  if (admin.apps?.length > 0) {
    try {
      const snap = await admin.firestore().collection('medical_records')
        .where('patientUid', '==', patientUid)
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get();
      return res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.json([]);
});

// ─── Admin Tenant Provisioning ────────────────────────────────────────────────
app.post("/api/admin/tenants", async (req: any, res: any) => {
  const adminToken = req.headers['x-admin-token'];
  if (adminToken !== process.env.ADMIN_PROVISIONING_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { name, hostname, db_name, branding, modules } = req.body;
  if (!name || !hostname) return res.status(400).json({ error: 'name and hostname required' });

  try {
    const db_config = {
      host: process.env.DEFAULT_DB_HOST || 'localhost',
      port: 5432,
      user: process.env.DEFAULT_DB_USER || 'postgres',
      database: db_name || `idmedic_${hostname.replace(/\./g, '_')}`
    };

    if (process.env.MASTER_DB_HOST || process.env.DATABASE_URL) {
      await masterPool.query(
        'INSERT INTO tenants (name, hostname, db_config, branding, modules) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hostname) DO UPDATE SET name=$1, branding=$4, modules=$5',
        [name, hostname, JSON.stringify(db_config), JSON.stringify(branding || { name }), JSON.stringify(modules || { telemedicine: true, exams: true })]
      );
    }

    // Create Firestore entries if admin SDK available
    if (admin.apps?.length > 0) {
      await admin.firestore().collection('tenants').doc(hostname).set({
        name, hostname, db_config, branding: branding || { name },
        modules: modules || { telemedicine: true, exams: true },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    res.status(201).json({ success: true, message: 'Tenant provisioned', hostname });
  } catch (error: any) {
    console.error('Provisioning error:', error);
    res.status(500).json({ error: 'Failed to provision tenant', details: error.message });
  }
});

// List all tenants
app.get("/api/admin/tenants", async (req: any, res) => {
  const adminToken = req.headers['x-admin-token'];
  if (adminToken !== process.env.ADMIN_PROVISIONING_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    if (admin.apps?.length > 0) {
      const snap = await admin.firestore().collection('tenants').get();
      return res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }
    res.json([]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Vite Integration ─────────────────────────────────────────────────────────
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { maxAge: '1d' }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
