import mongoose, { type ClientSession } from "mongoose";
import { env } from "./env";

export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
  console.log("✅ MongoDB connected");
}

function isUnsupportedTransactionError(error: unknown): boolean {
  const err = error as {
    code?: number;
    codeName?: string;
    message?: string;
    originalError?: unknown;
  } | null;
  if (!err) return false;
  if (err.code === 20 || err.codeName === "IllegalOperation") return true;
  if (
    typeof err.message === "string" &&
    (err.message.includes("replica set") || err.message.includes("retryable writes"))
  ) {
    return true;
  }
  return isUnsupportedTransactionError(err.originalError);
}

/**
 * Run work inside a MongoDB transaction on replica sets/Atlas,
 * falling back cleanly on standalone local MongoDB instances.
 */
export async function runWithOptionalTransaction<T>(
  work: (session?: ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    if (isUnsupportedTransactionError(error)) {
      return await work(undefined);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
