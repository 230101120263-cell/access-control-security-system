const { MongoClient, ObjectId } = require('mongodb');

let client;
let db;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not set in environment variables');
  }

  if (db) {
    return { client, db };
  }

  try {
    client = new MongoClient(uri, {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      retryWrites: true
    });

    await client.connect();
    db = client.db();

    await Promise.all([
      db.collection('users').createIndex({ email: 1 }, { unique: true }),
      db.collection('users').createIndex({ role: 1 }),
      db.collection('users').createIndex({ isActive: 1 }),
      db.collection('users').createIndex({ 'activeDevices.lastSeen': -1 }),
      db.collection('logs').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('logs').createIndex({ action: 1, createdAt: -1 }),
      db.collection('logs').createIndex({ severity: 1, createdAt: -1 }),
      db.collection('logs').createIndex({ outcome: 1, createdAt: -1 })
    ]);

    console.log('MongoDB Connected');
    console.log(`Database Name: ${db.databaseName}`);

    return { client, db };
  } catch (error) {
    if (client) {
      await client.close().catch(() => {});
    }

    client = null;
    db = null;
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
};

const isDBConnected = () => Boolean(db && client);

const getDB = () => {
  if (!db) {
    throw new Error('Database not connected. Call connectDB() first.');
  }
  return db;
};

const toObjectId = (id) => {
  if (!ObjectId.isValid(id)) {
    throw new Error('Invalid ObjectId');
  }
  return new ObjectId(id);
};

const closeDB = async () => {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
};

module.exports = {
  connectDB,
  isDBConnected,
  getDB,
  toObjectId,
  closeDB
};

