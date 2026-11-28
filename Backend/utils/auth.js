// Backend/utils/auth.js – JWT authentication & role-based authorization middleware
import { verify } from "./jwt.js";

export function authGuard(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required. Please log in.", msg: "No token" });
  }
  try {
    const payload = verify(auth.split(" ")[1]);
    req.user = payload; // { id, email, role }
    next();
  } catch (e) {
    return res.status(401).json({ error: "Session expired or invalid token. Please log in again.", msg: "Invalid token" });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have permission to perform this action." });
    }
    next();
  };
}

export default authGuard;
