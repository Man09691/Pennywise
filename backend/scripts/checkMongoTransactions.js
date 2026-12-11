
import "dotenv/config";
import mongoose from "mongoose";

const probeCollectionName = `__pennywise_txn_probe_${Date.now()}`;

const options = {
  tls: true,
  tlsAllowInvalidCertificates: true,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  family: 4,
};

let collectionCreated = false;

try {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing from .env");
  }

  await mongoose.connect(process.env.MONGO_URI, options);

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("MongoDB database connection is unavailable");
  }

  console.log("Connected database:", mongoose.connection.name);

  // Create a dedicated collection before starting the transaction.
  await db.createCollection(probeCollectionName);
  collectionCreated = true;
  console.log("Temporary collection created.");

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    await db.collection(probeCollectionName).insertOne(
      { probe: "rollback-test-1" },
      { session }
    );

    await db.collection(probeCollectionName).insertOne(
      { probe: "rollback-test-2" },
      { session }
    );

    console.log("Two test documents inserted inside transaction.");

    // Intentionally abort: neither test document should persist.
    await session.abortTransaction();
    console.log("Transaction aborted as intended.");
  } finally {
    await session.endSession();
  }

  const countAfterAbort = await db
    .collection(probeCollectionName)
    .countDocuments({});

  console.log("Documents remaining after rollback:", countAfterAbort);

  if (countAfterAbort !== 0) {
    throw new Error("Rollback verification failed.");
  }

  console.log("PASS: MongoDB transactions and rollback are supported.");
} catch (error) {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
} finally {
  try {
    if (collectionCreated && mongoose.connection.db) {
      await mongoose.connection.db.dropCollection(probeCollectionName);
      console.log("Temporary collection cleaned up.");
    }
  } catch (cleanupError) {
    console.error(
      "WARNING: Could not clean up temporary collection:",
      cleanupError.message
    );
    console.error("Temporary collection name:", probeCollectionName);
    process.exitCode = 1;
  }

  await mongoose.disconnect().catch(() => {});
}
