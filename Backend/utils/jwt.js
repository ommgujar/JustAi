import jwt from "jsonwebtoken";

function getSecret() {
  return process.env.JWT_SECRET || "dev-secret-change-me";
}

export function sign(payload) {
  return jwt.sign(payload, getSecret(), { expiresIn: "7d" });
}

export function verify(token) {
  return jwt.verify(token, getSecret());
}

export default { sign, verify };
