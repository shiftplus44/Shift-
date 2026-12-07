"use strict";

/* =========================================================
   Shift+ 認証・データ管理
   localStorageを使用するデモ版です。
   本番運用ではSupabase Authへの切り替えが必要です。
========================================================= */

const SHIFTPLUS_DATA_KEY = "shiftPlusDemo_v2";
const SHIFTPLUS_SESSION_KEY = "shiftPlusSession_v2";
const SHIFTPLUS_OLD_DATA_KEY = "shiftPlusDemo_v1";
const SHIFTPLUS_OLD_SESSION_KEY = "shiftPlusSession_v1";

const SHIFTPLUS_INDUSTRIES = [
  "学校", "福祉施設", "介護施設", "医療機関",
  "保育施設", "宿泊施設", "飲食店", "小売店", "その他"
];

function authId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function authEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function authReadAll() {
  try {
    const data = JSON.parse(localStorage.getItem(SHIFTPLUS_DATA_KEY) || '{"organizations":[]}');
    if (!Array.isArray(data.organizations)) data.organizations = [];
    return data;
  } catch {
    return { organizations: [] };
  }
}

function authSaveAll(data) {
  localStorage.setItem(SHIFTPLUS_DATA_KEY, JSON.stringify(data));
}

function authGetSession() {
  try {
    return JSON.parse(localStorage.getItem(SHIFTPLUS_SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

function authSetSession(session) {
  localStorage.setItem(SHIFTPLUS_SESSION_KEY, JSON.stringify(session));
}

function authClearSession() {
  localStorage.removeItem(SHIFTPLUS_SESSION_KEY);
}

function authDefaultShiftTypes() {
  return [
    { id: authId("type"), name: "早番", start: "07:00", end: "16:00", color: "#f59e0b", breakMode: "auto", breakMinutes: 60 },
    { id: authId("type"), name: "日勤", start: "09:00", end: "18:00", color: "#3b82f6", breakMode: "auto", breakMinutes: 60 },
    { id: authId("type"), name: "遅番", start: "12:00", end: "21:00", color: "#8b5cf6", breakMode: "auto", breakMinutes: 60 },
    { id: authId("type"), name: "夜勤", start: "17:00", end: "09:00", color: "#475569", breakMode: "auto", breakMinutes: 60 },
    { id: authId("type"), name: "明", start: "05:30", end: "11:15", color: "#14b8a6", breakMode: "auto", breakMinutes: 0 },
    { id: authId("type"), name: "休み", start: "", end: "", color: "#94a3b8", breakMode: "manual", breakMinutes: 0 }
  ];
}

function authNormalizeOrganization(org) {
  if (!org || typeof org !== "object") return null;

  org.id ||= authId("org");
  org.name ||= "事業所";
  org.industry ||= "その他";
  org.staff = Array.isArray(org.staff) ? org.staff : (Array.isArray(org.staffs) ? org.staffs : []);
  org.shiftTypes = Array.isArray(org.shiftTypes) ? org.shiftTypes : authDefaultShiftTypes();
  org.shifts = Array.isArray(org.shifts) ? org.shifts : [];
  org.attendance = Array.isArray(org.attendance) ? org.attendance : [];
  org.requests = Array.isArray(org.requests) ? org.requests : [];
  org.messages = Array.isArray(org.messages) ? org.messages : [];
  org.leaveTypes = Array.isArray(org.leaveTypes) && org.leaveTypes.length
    ? org.leaveTypes
    : ["有給休暇", "希望休", "特別休暇", "その他"];
  org.settings ||= {};

  org.staff = org.staff.map(person => ({
    ...person,
    id: person.id || authId("staff"),
    name: person.name || "名前未設定",
    email: authEmail(person.email),
    role: person.role === "admin" ? "admin" : "staff",
    roleLabel: String(person.roleLabel || (person.role === "admin" ? "管理者" : "スタッフ")),
    employmentType: String(person.employmentType || "正規職員"),
    position: String(person.position || ""),
    active: person.active !== false
  }));

  org.shiftTypes = org.shiftTypes.map(type => ({
    ...type,
    id: type.id || authId("type"),
    name: type.name || "勤務",
    start: type.start || "",
    end: type.end || "",
    color: type.color || "#3b82f6",
    breakMode: type.breakMode || "auto",
    breakMinutes: Number(type.breakMinutes || 0)
  }));

  org.shifts = org.shifts.map(shift => ({
    ...shift,
    id: shift.id || authId("shift"),
    staffId: shift.staffId || "",
    staffName: shift.staffName || "",
    date: shift.date || "",
    typeId: shift.typeId || "",
    typeName: shift.typeName || "",
    start: shift.start || "",
    end: shift.end || "",
    breakMode: shift.breakMode || "auto",
    breakMinutes: Number(shift.breakMinutes || 0)
  }));

  return org;
}

function authMigrateOldData() {
  if (localStorage.getItem(SHIFTPLUS_DATA_KEY)) return;

  let old = null;
  try {
    old = JSON.parse(localStorage.getItem(SHIFTPLUS_OLD_DATA_KEY) || "null");
  } catch {
    old = null;
  }
  if (!old) return;

  let organizations = [];

  if (Array.isArray(old.organizations)) {
    organizations = old.organizations;
  } else if (old.organization) {
    organizations = [{
      ...old.organization,
      staff: old.staffs || old.staff || old.organization.staff || [],
      shiftTypes: old.shiftTypes || old.organization.shiftTypes || authDefaultShiftTypes(),
      shifts: old.shifts || old.organization.shifts || [],
      attendance: old.attendance || old.organization.attendance || [],
      requests: old.requests || old.organization.requests || [],
      messages: old.messages || old.organization.messages || []
    }];
  }

  authSaveAll({
    organizations: organizations.map(authNormalizeOrganization).filter(Boolean)
  });
}

function authFindAccount(email) {
  const target = authEmail(email);
  const data = authReadAll();

  for (const org of data.organizations) {
    const person = (org.staff || []).find(staff => authEmail(staff.email) === target);
    if (person) return { organization: org, staff: person };
  }
  return null;
}

async function authHashPassword(password, saltHex = "") {
  if (!crypto?.subtle) {
    throw new Error("安全なパスワード処理が利用できません。HTTPSでアクセスしてください。");
  }

  const encoder = new TextEncoder();
  let salt;

  if (saltHex) {
    salt = new Uint8Array(saltHex.match(/.{1,2}/g).map(v => parseInt(v, 16)));
  } else {
    salt = crypto.getRandomValues(new Uint8Array(16));
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: 150000,
    hash: "SHA-256"
  }, key, 256);

  const hash = Array.from(new Uint8Array(bits))
    .map(v => v.toString(16).padStart(2, "0")).join("");

  const saltValue = Array.from(salt)
    .map(v => v.toString(16).padStart(2, "0")).join("");

  return { hash, salt: saltValue };
}

function authCreateOrganization(formData, passwordData) {
  const now = new Date().toISOString();

  const admin = {
    id: authId("staff"),
    name: String(formData.adminName).trim(),
    email: authEmail(formData.email),
    role: "admin",
    active: true,
    passwordHash: passwordData.hash,
    passwordSalt: passwordData.salt,
    createdAt: now
  };

  return {
    id: authId("org"),
    name: String(formData.orgName).trim(),
    industry: formData.industry || "その他",
    createdAt: now,
    staff: [admin],
    shiftTypes: authDefaultShiftTypes(),
    shifts: [],
    attendance: [],
    requests: [],
    messages: [],
    leaveTypes: ["有給休暇", "希望休", "特別休暇", "その他"],
    settings: {}
  };
}

async function authSignup(formData) {
  const orgName = String(formData.orgName || "").trim();
  const adminName = String(formData.adminName || "").trim();
  const email = authEmail(formData.email);
  const password = String(formData.password || "");
  const passwordConfirm = String(formData.passwordConfirm || "");

  if (!orgName || !adminName || !email || !password) {
    throw new Error("必須項目を入力してください。");
  }
  if (password.length < 8) {
    throw new Error("パスワードは8文字以上にしてください。");
  }
  if (password !== passwordConfirm) {
    throw new Error("パスワードと確認用パスワードが一致しません。");
  }
  if (authFindAccount(email)) {
    throw new Error("このメールアドレスはすでに登録されています。");
  }

  const passwordData = await authHashPassword(password);
  const data = authReadAll();
  const org = authCreateOrganization(formData, passwordData);

  data.organizations.push(org);
  authSaveAll(data);

  authSetSession({
    organizationId: org.id,
    staffId: org.staff[0].id,
    loggedInAt: new Date().toISOString()
  });

  return org;
}

async function authLogin(email, password) {
  const account = authFindAccount(email);

  if (!account || account.staff.active === false) {
    throw new Error("メールアドレスまたはパスワードが正しくありません。");
  }

  if (!account.staff.passwordHash || !account.staff.passwordSalt) {
    throw new Error("このアカウントにはパスワードが登録されていません。管理者に確認してください。");
  }

  const result = await authHashPassword(String(password || ""), account.staff.passwordSalt);

  if (result.hash !== account.staff.passwordHash) {
    throw new Error("メールアドレスまたはパスワードが正しくありません。");
  }

  authSetSession({
    organizationId: account.organization.id,
    staffId: account.staff.id,
    loggedInAt: new Date().toISOString()
  });

  return account;
}

function authLogout() {
  authClearSession();
  location.href = "login.html";
}

function authGetOrganization() {
  const session = authGetSession();
  if (!session) return null;

  const data = authReadAll();
  const org = data.organizations.find(item => item.id === session.organizationId);
  return org ? authNormalizeOrganization(org) : null;
}

function authGetCurrentStaff() {
  const session = authGetSession();
  const org = authGetOrganization();
  if (!session || !org) return null;

  return org.staff.find(person => person.id === session.staffId) || null;
}

function authRequireLogin() {
  const session = authGetSession();
  if (!session) {
    location.href = "login.html";
    return false;
  }

  const org = authGetOrganization();
  const staff = authGetCurrentStaff();

  if (!org || !staff || staff.active === false) {
    authClearSession();
    location.href = "login.html";
    return false;
  }
  return true;
}

function authIsAdmin() {
  return authGetCurrentStaff()?.role === "admin";
}

function authSaveOrganization(updatedOrg) {
  const data = authReadAll();
  const index = data.organizations.findIndex(org => org.id === updatedOrg.id);

  if (index < 0) throw new Error("事業所データが見つかりません。");

  data.organizations[index] = updatedOrg;
  authSaveAll(data);
}

function authEnsureData() {
  authMigrateOldData();

  const data = authReadAll();
  data.organizations = data.organizations.map(authNormalizeOrganization).filter(Boolean);
  authSaveAll(data);
}

document.addEventListener("DOMContentLoaded", () => {
  authEnsureData();

  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventDefault();

      const error = document.getElementById("loginError");
      const button = loginForm.querySelector('[type="submit"]');
      if (error) error.textContent = "";
      if (button) button.disabled = true;

      try {
        await authLogin(
          document.getElementById("loginEmail").value,
          document.getElementById("loginPassword").value
        );
        location.href = "index.html";
      } catch (err) {
        if (error) error.textContent = err.message || "ログインできませんでした。";
      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  const signupForm = document.getElementById("signupForm");
  if (signupForm) {
    signupForm.addEventListener("submit", async event => {
      event.preventDefault();

      const error = document.getElementById("signupError");
      const button = signupForm.querySelector('[type="submit"]');
      if (error) error.textContent = "";
      if (button) button.disabled = true;

      try {
        await authSignup({
          orgName: document.getElementById("orgName").value,
          industry: document.getElementById("industry").value,
          adminName: document.getElementById("adminName").value,
          email: document.getElementById("signupEmail").value,
          password: document.getElementById("signupPassword").value,
          passwordConfirm: document.getElementById("signupPasswordConfirm").value
        });

        location.href = "index.html";
      } catch (err) {
        if (error) error.textContent = err.message || "登録できませんでした。";
      } finally {
        if (button) button.disabled = false;
      }
    });
  }
});