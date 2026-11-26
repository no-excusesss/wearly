import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://postgres@127.0.0.1:5432/wearly_dev',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID ?? '',
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3001',
  production: process.env.NODE_ENV === 'production',
  mailDeliveryUrl: process.env.MAIL_DELIVERY_URL ?? '',
  mailDeliverySecret: process.env.MAIL_DELIVERY_SECRET ?? '',
};
