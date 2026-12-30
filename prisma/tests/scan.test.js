process.env.JWT_SECRET = 'test_secret';
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');

// Mocking لـ Gemini AI و Prisma باش التيست يكون سريع ومجاني
jest.mock('../../src/services/ai.service', () => ({
  analyzePlantImage: jest.fn().mockResolvedValue({
    plantName: 'Dahlia',
    scientificName: 'Dahlia pinnata',
    healthScore: 85,
    status: 'healthy',
    waterNeeds: 'Every 3 days',
    lightNeeds: 'Sunny',
    diagnosis: 'النبتة بصحة جيدة',
    checks: { plantIdentified: true, petalsAndLeaves: 'Healthy', insects: 'None', soilCondition: 'Moist' },
    suggestedTasks: [{ title: 'اسقِ النبتة', category: 'water', daysFromNow: 2 }],
  }),
}));

describe('Security & Scan API Tests', () => {
  const validToken = jwt.sign({ userId: 'test-user-uuid' }, process.env.JWT_SECRET || 'test_secret');

  test('1. منع الوصول لـ /api/scans بدون Token (401 Unauthorized)', async () => {
    const res = await request(app).post('/api/scans');
    expect(res.statusCode).toBe(401);
  });

  test('2. رفض رفع ملف نصي غير مسموح به (Security Upload Check)', async () => {
    const res = await request(app)
      .post('/api/scans')
      .set('Authorization', `Bearer ${validToken}`)
      .attach('image', Buffer.from('fake file content'), {
        filename: 'virus.txt',
        contentType: 'text/plain',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toContain('نوع الملف غير مدعوم');
  });
});
