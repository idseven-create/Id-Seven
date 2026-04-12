import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";
import Stripe from "stripe";
import { Twilio } from "twilio";
import { Resend } from "resend";
import * as admin from "firebase-admin";
import { getTenantPool, queryTenant, TenantConfig } from "./src/lib/db.ts";

dotenv.config();

// Initialize Firebase Admin if Service Account is provided
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log("Firebase Admin initialized successfully.");
    }
  } catch (error) {
    console.error("Failed to initialize Firebase Admin:", error);
  }
}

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
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Master Pool to store tenant metadata
const masterPool = new Pool({
  host: process.env.MASTER_DB_HOST || 'localhost',
  port: parseInt(process.env.MASTER_DB_PORT || '5432'),
  user: process.env.MASTER_DB_USER || 'postgres',
  password: process.env.MASTER_DB_PASSWORD,
  database: process.env.MASTER_DB_NAME || 'idmedic_master',
});

// Basic Rate Limiting
const requestCounts: Record<string, { count: number, resetAt: number }> = {};
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100;

const rateLimitMiddleware = (req: any, res: any, next: any) => {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  const now = Date.now();
  
  if (!requestCounts[ip] || now > requestCounts[ip].resetAt) {
    requestCounts[ip] = { count: 1, resetAt: now + RATE_LIMIT_WINDOW };
  } else {
    requestCounts[ip].count++;
  }
  
  if (requestCounts[ip].count > MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({ error: 'Too many requests' });
  }
  next();
};

app.use(rateLimitMiddleware);

// Middleware to identify tenant by hostname
const tenantMiddleware = async (req: any, res: any, next: any) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const hostname = host.split(':')[0]; // Remove port if present
  
  try {
    // 1. Lookup tenant in Master DB (only if configured)
    if (process.env.MASTER_DB_HOST || process.env.DATABASE_URL) {
      const result = await masterPool.query(
        'SELECT * FROM tenants WHERE hostname = $1 OR $1 LIKE hostname || "%"', 
        [hostname]
      );

      if (result.rows.length > 0) {
        req.tenant = result.rows[0] as TenantConfig;
        return next();
      }
    }

    // Fallback for development/preview if no master DB is set up yet
    if (process.env.NODE_ENV !== 'production') {
      req.tenant = {
        id: 0,
        name: 'IDMedic Default',
        hostname: host,
        db_config: {
          host: process.env.DEFAULT_DB_HOST || 'localhost',
          port: 5432,
          user: process.env.DEFAULT_DB_USER || 'postgres',
          database: 'idmedic_default'
        },
        branding: {
          name: 'IDMedic',
          primaryColor: '#2563eb',
          secondaryColor: '#4f46e5'
        },
        modules: { telemedicine: true, exams: true }
      };
      return next();
    }
    res.status(404).json({ error: 'Tenant not found' });
  } catch (error: any) {
    // Only log if it's not a connection error in dev
    if (process.env.NODE_ENV === 'production' || !error.message.includes('ECONNREFUSED')) {
      console.error('Tenant lookup error:', error);
    }
    
    // If master DB fails, we still want to allow dev mode
    if (process.env.NODE_ENV !== 'production') {
       req.tenant = { 
         id: 0, 
         name: 'IDMedic Dev', 
         hostname: host, 
         branding: { name: 'IDMedic' }, 
         modules: { telemedicine: true, exams: true } 
       };
       return next();
    }
    res.status(500).json({ error: 'Internal server error during tenant identification' });
  }
};

// Apply tenant identification to API and Favicon only to avoid interfering with Vite/Static assets
app.use("/api", tenantMiddleware);
app.use("/favicon.ico", tenantMiddleware);

// Dynamic Favicon
app.get("/favicon.ico", (req: any, res) => {
  if (req.tenant.branding?.faviconUrl) {
    return res.redirect(req.tenant.branding.faviconUrl);
  }
  // Fallback to default
  const defaultFavicon = path.join(process.cwd(), 'public', 'favicon.ico');
  res.sendFile(defaultFavicon);
});

// API Routes
app.post("/api/notifications/verify", async (req, res) => {
  const { phone, code } = req.body;
  
  if (!twilioClient || !process.env.TWILIO_PHONE_NUMBER) {
    console.log(`[Twilio Simulation] Sending code ${code} to ${phone}`);
    return res.json({ success: true, status: 'mocked', message: 'Código enviado (Simulação)' });
  }

  try {
    await twilioClient.messages.create({
      body: `Seu código de verificação IDMedic é: ${code}`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone.startsWith('+') ? phone : `+55${phone.replace(/\D/g, '')}`
    });
    res.json({ success: true, status: 'sent', message: 'Código enviado via SMS' });
  } catch (error: any) {
    console.error('Twilio Error:', error);
    res.status(500).json({ success: false, error: 'Falha ao enviar SMS', details: error.message });
  }
});

app.post("/api/admin/approve", async (req, res) => {
  const { userId, email, name, role, password } = req.body;
  
  if (!admin.apps.length) {
    return res.status(500).json({ error: 'Firebase Admin not configured' });
  }

  try {
    // Update user in Firestore
    await admin.firestore().collection('users').doc(userId).update({
      status: 'approved',
      role: role
    });

    // Send Email via Resend
    if (resend && process.env.RESEND_FROM_EMAIL) {
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL,
        to: email,
        subject: 'Sua conta IDMedic foi aprovada!',
        html: `
          <h1>Olá, ${name}!</h1>
          <p>Sua conta profissional na IDMedic foi aprovada.</p>
          <p><strong>Acesse a plataforma:</strong> https://idmedic.com.br</p>
          <p><strong>Login:</strong> ${email}</p>
          <p><strong>Senha Temporária:</strong> ${password}</p>
          <p>Recomendamos que você altere sua senha no primeiro acesso.</p>
        `
      });
      console.log(`Approval email sent to ${email}`);
    } else {
      console.log(`[Resend Simulation] Approval email would be sent to ${email}`);
    }

    res.json({ success: true, message: 'Usuário aprovado com sucesso' });
  } catch (error: any) {
    console.error('Approval Error:', error);
    res.status(500).json({ error: 'Erro ao aprovar usuário', details: error.message });
  }
});

const sendWhatsAppMessage = async (to: string, message: string) => {
  let url = process.env.WHATSAPP_API_URL || '';
  const key = process.env.WHATSAPP_API_KEY || '';
  const instance = process.env.WHATSAPP_INSTANCE || '';
  const token = process.env.WHATSAPP_CLIENT_TOKEN || '';

  if (!url || !key) {
    console.log(`[WhatsApp Simulation] To: ${to}, Message: ${message}`);
    return { 
      success: true, 
      status: 'mocked', 
      message: 'Mensagem enviada com sucesso (Simulação)' 
    };
  }

  // Support for placeholders in URL
  if (instance) {
    url = url.replace('{{INSTANCE}}', instance).replace('{instance}', instance);
  }
  if (token) {
    url = url.replace('{{TOKEN}}', token).replace('{token}', token);
  }

  try {
    // Mask sensitive parts of URL for logging
    const maskedUrl = url.replace(/\/token\/[^\/]+/, '/token/********');
    console.log(`[WhatsApp Real] Calling URL: ${maskedUrl}`);
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'apikey': key,
        'Client-Token': token
      },
      body: JSON.stringify({
        phone: to,
        number: to,
        message: message,
        text: message
      })
    });

    const data = await response.json();
    
    if (!response.ok) {
      const errorStr = JSON.stringify(data);
      if (errorStr.includes('Instance not found')) {
        throw new Error('Instância não encontrada. Verifique se o ID da instância na URL está correto e se ela existe no seu painel da API.');
      }
      throw new Error(errorStr);
    }

    return { 
      success: true, 
      status: 'sent', 
      message: 'Mensagem enviada com sucesso',
      data
    };
  } catch (error: any) {
    console.error('WhatsApp Error:', error);
    throw error;
  }
};

app.post("/api/notifications/whatsapp", async (req, res) => {
  const { to, message } = req.body;
  try {
    const result = await sendWhatsAppMessage(to, message);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      error: 'Falha ao enviar mensagem via WhatsApp',
      details: error.message 
    });
  }
});

app.get("/api/notifications/whatsapp/test", async (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.status(400).json({ error: 'Número não informado' });
  
  const message = "Teste de integração IDMedic. Se você recebeu esta mensagem, sua configuração está correta!";
  
  try {
    const result = await sendWhatsAppMessage(phone as string, message);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ 
      success: false, 
      error: 'Erro no teste de WhatsApp',
      details: error.message 
    });
  }
});

app.post("/api/notifications/push", (req, res) => {
  const { token, title, body } = req.body;
  console.log(`[Push Simulation] Token: ${token}, Title: ${title}, Body: ${body}`);
  res.json({ success: true, status: 'mocked' });
});

app.get("/api/branding", (req: any, res) => {
  res.json(req.tenant.branding);
});

app.get("/api/modules", (req: any, res) => {
  res.json(req.tenant.modules);
});

// Stripe Checkout Session
app.post("/api/create-checkout-session", async (req: any, res) => {
  const { amount, title, subtitle, userId } = req.body;

  if (!stripe) {
    return res.status(500).json({ error: 'Stripe not configured' });
  }

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'brl',
            product_data: {
              name: title,
              description: subtitle,
            },
            unit_amount: Math.round(amount * 100), // Stripe expects cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      metadata: {
        userId: userId || 'unknown',
        plan: title.toLowerCase().includes('pro') ? 'pro' : 'premium'
      },
      success_url: `${req.headers.origin}/?payment=success`,
      cancel_url: `${req.headers.origin}/?payment=cancel`,
    });

    res.json({ id: session.id });
  } catch (error: any) {
    console.error('Stripe session error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stripe Webhook
app.post("/api/webhooks/stripe", express.raw({ type: 'application/json' }), async (req: any, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.warn('Stripe Webhook received but secret not configured.');
    return res.status(400).send('Webhook Error: Secret not configured');
  }

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    console.error(`Webhook Error: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const { userId, plan } = session.metadata || {};

    if (userId && plan) {
      console.log(`Payment successful for user ${userId}, plan ${plan}`);
      // In a real app, you would update Firestore here.
      // Since we are server-side, we'd use firebase-admin.
      // For now, we log it.
    }
  }

  res.json({ received: true });
});

// Example of tenant-isolated query
app.get("/api/users", async (req: any, res) => {
  try {
    const result = await queryTenant(req.tenant, 'SELECT id, name, email, role FROM users');
    res.json(result.rows);
  } catch (error) {
    console.error('Query error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Provisioning Route (Admin only)
app.post("/api/admin/tenants", async (req: any, res: any) => {
  // Security check: Verify admin token from header
  const adminToken = req.headers['x-admin-token'];
  if (adminToken !== process.env.ADMIN_PROVISIONING_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { name, hostname, db_name } = req.body;
  
  try {
    // 1. Create entry in Master
    const db_config = {
      host: process.env.DEFAULT_DB_HOST || 'localhost',
      port: 5432,
      user: process.env.DEFAULT_DB_USER || 'postgres',
      database: db_name
    };

    if (process.env.MASTER_DB_HOST || process.env.DATABASE_URL) {
      await masterPool.query(
        'INSERT INTO tenants (name, hostname, db_config, branding, modules) VALUES ($1, $2, $3, $4, $5)',
        [name, hostname, db_config, { name }, { telemedicine: true }]
      );
    } else {
      console.warn('Master DB not configured. Skipping persistence.');
    }

    res.status(201).json({ message: 'Tenant provisioned successfully (Simulation)' });
  } catch (error) {
    console.error('Provisioning error:', error);
    res.status(500).json({ error: 'Failed to provision tenant' });
  }
});

// Vite integration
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
    app.use(express.static(distPath));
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
