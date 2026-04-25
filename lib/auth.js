const USERS_KEY = "sqbbb_users";
const SESSION_KEY = "sqbbb_session";

export function getUsers() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createUser({ fullName, email, password }) {
  const users = getUsers();
  const normalizedEmail = email.trim().toLowerCase();
  if (users.some((user) => user.email === normalizedEmail)) {
    throw new Error("An account with this email already exists.");
  }
  const nextUsers = [
    ...users,
    {
      id: Date.now().toString(),
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
    },
  ];
  window.localStorage.setItem(USERS_KEY, JSON.stringify(nextUsers));
  return nextUsers[nextUsers.length - 1];
}

export function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = getUsers();
  const user = users.find(
    (existingUser) => existingUser.email === normalizedEmail && existingUser.password === password,
  );
  if (!user) {
    throw new Error("Invalid email or password.");
  }
  const session = {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    signedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function getSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function logoutUser() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}
