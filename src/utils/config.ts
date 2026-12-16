const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim();

const DEV_SERVER_IP = "172.20.10.12";
const DEV_PORT = "8000";

//export const API_BASE_URL =
//  ENV_API_URL || `http://${DEV_SERVER_IP}:${DEV_PORT}`;

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || "http://localhost:8000";
