import mongoose, { Connection } from "mongoose";

let platformConnection: Connection | null = null;

export async function connectPlatformDB(uri: string): Promise<Connection> {
  if (platformConnection && platformConnection.readyState === 1) {
    return platformConnection;
  }
  platformConnection = await mongoose.createConnection(uri).asPromise();
  return platformConnection;
}

export function getPlatformConnection(): Connection {
  if (!platformConnection) {
    throw new Error("Platform DB connection not initialized. Call connectPlatformDB first.");
  }
  return platformConnection;
}