const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email().toLowerCase(),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1),
});

const nameSchema = registerSchema.pick({ name: true });

const passwordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: z.string().min(6),
});

const scanBodySchema = z.object({
  scanTarget: z.enum(['flower', 'leaf', 'soil']).optional(), // إلا ما كانتش، الذكاء الاصطناعي كيحدد بوحدو
  lang: z.enum(['ar', 'en']).default('ar'),
  plantId: z.string().optional(),
});

const flowerSchema = z.object({
  name: z.string().trim().min(1).max(16),
  color: z.enum(['pink', 'red', 'orange', 'yellow', 'white', 'purple']),
});

module.exports = { flowerSchema, registerSchema, loginSchema, nameSchema, passwordSchema, scanBodySchema };
