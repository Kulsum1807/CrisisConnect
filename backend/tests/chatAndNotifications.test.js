import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Incident from '../src/models/Incident.js';
import Message from '../src/models/Message.js';
import Notification from '../src/models/Notification.js';
import { ROLES } from '../src/constants/roles.js';
import { STATUSES } from '../src/constants/statuses.js';
import { SEVERITIES } from '../src/constants/severities.js';
import { CATEGORIES } from '../src/constants/categories.js';
import { NOTIFICATION_TYPES } from '../src/constants/responder.js';

let mongoServer;
let creatorToken;
let creatorUser;
let responderToken;
let responderUser;
let outsiderToken;
let outsiderUser;
let adminToken;
let adminUser;
let activeIncident;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Incident.deleteMany({});
  await Message.deleteMany({});
  await Notification.deleteMany({});

  // 1. Create Creator User
  const creatorRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Alice Creator',
      email: 'alice@test.com',
      phone: '1112223333',
      password: 'Password@123',
    });
  creatorToken = creatorRes.headers['set-cookie'].find((c) => c.startsWith('accessToken='));
  creatorUser = creatorRes.body.data.user;

  // 2. Create Responder User
  const responderRes = await request(app)
    .post('/api/auth/register-responder')
    .send({
      name: 'Bob Responder',
      email: 'bob@test.com',
      phone: '2223334444',
      password: 'Password@123',
      responderType: 'PROFESSIONAL',
      organisation: 'City EMT',
      referenceContact: 'Super 123',
    });
  responderToken = responderRes.headers['set-cookie'].find((c) => c.startsWith('accessToken='));
  responderUser = responderRes.body.data.user;

  // 3. Create Outsider Citizen
  const outsiderRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Charlie Outsider',
      email: 'charlie@test.com',
      phone: '3334445555',
      password: 'Password@123',
    });
  outsiderToken = outsiderRes.headers['set-cookie'].find((c) => c.startsWith('accessToken='));
  outsiderUser = outsiderRes.body.data.user;

  // 4. Create Admin User
  adminUser = await User.create({
    name: 'Chief Admin',
    email: 'admin@crisisconnect.org',
    phone: '9999999999',
    password: '$2b$10$wT3WfN9oHh5X2E.97u04A.28XnQJ9Z1aW6F3E6C8V1M2b3C4D5E6F',
    role: ROLES.ADMIN,
  });
  const adminLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@crisisconnect.org', password: 'Password@123' });
  // Set admin cookie manually from token
  const jwt = (await import('jsonwebtoken')).default;
  const token = jwt.sign(
    { userId: adminUser._id.toString(), role: ROLES.ADMIN },
    process.env.JWT_ACCESS_SECRET || 'test_secret'
  );
  adminToken = `accessToken=${token}; Path=/; HttpOnly`;

  // 5. Create an incident with assigned responder
  activeIncident = await Incident.create({
    incidentNumber: 'CC-2001',
    createdBy: creatorUser._id,
    assignedResponder: responderUser._id,
    category: CATEGORIES.MEDICAL,
    severity: SEVERITIES.HIGH,
    status: STATUSES.ACCEPTED,
    location: { type: 'Point', coordinates: [77.5946, 12.9716] },
    locationAvailable: true,
    statusHistory: [{ status: STATUSES.ACCEPTED, changedBy: responderUser._id, at: new Date() }],
  });
});

describe('Phase 10: Chat and Notifications Tests', () => {
  describe('Incident Chat Authorization & IDOR Protection', () => {
    it('allows creator to view chat messages (GET /api/incidents/:id/messages)', async () => {
      await Message.create({
        incidentId: activeIncident._id,
        senderId: responderUser._id,
        text: 'I am on the way, 5 minutes out.',
      });

      const res = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.messages).toHaveLength(1);
      expect(res.body.data.messages[0].text).toBe('I am on the way, 5 minutes out.');
      expect(res.body.data.messages[0].senderName).toBe('Bob Responder');
    });

    it('allows assigned responder to view chat messages', async () => {
      await Message.create({
        incidentId: activeIncident._id,
        senderId: creatorUser._id,
        text: 'Patient is sitting down and conscious.',
      });

      const res = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [responderToken]);

      expect(res.status).toBe(200);
      expect(res.body.data.messages).toHaveLength(1);
      expect(res.body.data.messages[0].text).toBe('Patient is sitting down and conscious.');
    });

    it('allows admin to view incident chat', async () => {
      const res = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [adminToken]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('denies outsider citizen with 404 (IDOR prevention)', async () => {
      const res = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [outsiderToken]);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });
  });

  describe('Sending Chat Messages (POST /api/incidents/:id/messages)', () => {
    it('allows creator to send a message and Derives senderId securely', async () => {
      const res = await request(app)
        .post(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [creatorToken])
        .send({
          text: 'The gate code is 1234.',
          senderId: 'spoofed_fake_id_which_must_be_ignored',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.message.text).toBe('The gate code is 1234.');
      expect(res.body.data.message.senderId.toString()).toBe(creatorUser._id.toString());
      expect(res.body.data.message.senderName).toBe('Alice Creator');

      // Verify in DB
      const dbMsg = await Message.findOne({ incidentId: activeIncident._id });
      expect(dbMsg).toBeDefined();
      expect(dbMsg.senderId.toString()).toBe(creatorUser._id.toString());
    });

    it('rejects sending empty message or message > 500 chars with 400', async () => {
      const emptyRes = await request(app)
        .post(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [creatorToken])
        .send({ text: '   ' });

      expect(emptyRes.status).toBe(400);

      const longRes = await request(app)
        .post(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [creatorToken])
        .send({ text: 'a'.repeat(501) });

      expect(longRes.status).toBe(400);
    });

    it('denies outsider citizen from sending message with 403', async () => {
      const res = await request(app)
        .post(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [outsiderToken])
        .send({ text: 'Hacking the chat.' });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });

    it('rejects messages when incident status is RESOLVED or closed', async () => {
      await Incident.findByIdAndUpdate(activeIncident._id, { status: STATUSES.RESOLVED });

      const res = await request(app)
        .post(`/api/incidents/${activeIncident._id}/messages`)
        .set('Cookie', [creatorToken])
        .send({ text: 'Are you still there?' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_INCIDENT_STATE');
    });
  });

  describe('Message History Order and Cursor Pagination', () => {
    it('returns messages in chronological order and handles cursor pagination', async () => {
      const now = Date.now();
      // Insert 5 messages with distinct timestamps
      for (let i = 1; i <= 5; i++) {
        await Message.create({
          incidentId: activeIncident._id,
          senderId: i % 2 === 0 ? responderUser._id : creatorUser._id,
          text: `Message #${i}`,
          createdAt: new Date(now + i * 1000),
        });
      }

      // Fetch with limit 3
      const res1 = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages?limit=3`)
        .set('Cookie', [creatorToken]);

      expect(res1.status).toBe(200);
      expect(res1.body.data.messages).toHaveLength(3);
      expect(res1.body.data.hasMore).toBe(true);
      // The 3 newest messages returned in chronological order: #3, #4, #5
      expect(res1.body.data.messages[0].text).toBe('Message #3');
      expect(res1.body.data.messages[2].text).toBe('Message #5');

      // Fetch older messages using before cursor (timestamp or _id of message #3)
      const cursor = res1.body.data.nextCursor;
      const res2 = await request(app)
        .get(`/api/incidents/${activeIncident._id}/messages?limit=3&before=${cursor}`)
        .set('Cookie', [creatorToken]);

      expect(res2.status).toBe(200);
      expect(res2.body.data.messages).toHaveLength(2); // remaining #1, #2
      expect(res2.body.data.hasMore).toBe(false);
      expect(res2.body.data.messages[0].text).toBe('Message #1');
      expect(res2.body.data.messages[1].text).toBe('Message #2');
    });
  });

  describe('In-App Notification Endpoints (/api/notifications)', () => {
    beforeEach(async () => {
      // Seed notifications for creator
      await Notification.create([
        {
          userId: creatorUser._id,
          type: NOTIFICATION_TYPES.INCIDENT_ACCEPTED,
          title: 'Responder Dispatched',
          message: 'EMT is en route.',
          relatedIncident: activeIncident._id,
          isRead: false,
        },
        {
          userId: creatorUser._id,
          type: NOTIFICATION_TYPES.STATUS_CHANGED,
          title: 'Incident Update',
          message: 'Status changed to IN_PROGRESS.',
          relatedIncident: activeIncident._id,
          isRead: false,
        },
        {
          userId: creatorUser._id,
          type: NOTIFICATION_TYPES.STATUS_CHANGED,
          title: 'Older Notice',
          message: 'Notice from yesterday.',
          isRead: true,
        },
        // And 1 notification for outsider user
        {
          userId: outsiderUser._id,
          type: NOTIFICATION_TYPES.STATUS_CHANGED,
          title: 'Private to outsider',
          message: 'Only outsider should see this.',
          isRead: false,
        },
      ]);
    });

    it('lists authenticated user notifications with accurate unread count', async () => {
      const res = await request(app)
        .get('/api/notifications')
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(3); // 3 notifications for Alice
      expect(res.body.data.unreadCount).toBe(2);
      expect(res.body.data.total).toBe(3);
    });

    it('filters unread-only notifications when requested', async () => {
      const res = await request(app)
        .get('/api/notifications?unreadOnly=true')
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(2);
      expect(res.body.data.items.every((n) => n.isRead === false)).toBe(true);
    });

    it('marks a single notification as read with ownership check', async () => {
      const notif = await Notification.findOne({ userId: creatorUser._id, isRead: false });

      const res = await request(app)
        .patch(`/api/notifications/${notif._id}/read`)
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(200);
      expect(res.body.data.notification.isRead).toBe(true);

      // Verify in DB
      const updated = await Notification.findById(notif._id);
      expect(updated.isRead).toBe(true);
    });

    it('prevents a user from marking another user notification as read (404 NOT_FOUND)', async () => {
      const outsiderNotif = await Notification.findOne({ userId: outsiderUser._id });

      const res = await request(app)
        .patch(`/api/notifications/${outsiderNotif._id}/read`)
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    });

    it('marks all user notifications as read', async () => {
      const res = await request(app)
        .patch('/api/notifications/read-all')
        .set('Cookie', [creatorToken]);

      expect(res.status).toBe(200);

      // Verify Alice has 0 unread
      const unreadCount = await Notification.countDocuments({
        userId: creatorUser._id,
        isRead: false,
      });
      expect(unreadCount).toBe(0);

      // Verify outsider still has 1 unread (isolated)
      const outsiderUnread = await Notification.countDocuments({
        userId: outsiderUser._id,
        isRead: false,
      });
      expect(outsiderUnread).toBe(1);
    });
  });
});

