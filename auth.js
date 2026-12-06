
"use strict";

const SHIFTPLUS_DATA_KEY = "shiftPlusDemo_v2";
const SHIFTPLUS_SESSION_KEY = "shiftPlusSession_v2";
const SHIFTPLUS_OLD_DATA_KEY = "shiftPlusDemo_v1";
const SHIFTPLUS_OLD_SESSION_KEY = "shiftPlusSession_v1";

const SHIFTPLUS_INDUSTRIES = [
  "学校・教育機関",
  "保育園・幼稚園",
  "福祉施設・介護施設",
  "障害福祉サービス",
  "医療機関・病院",
  "飲食店",
  "小売店・販売",
  "宿泊施設・ホテル",
  "製造業",
  "建設・設備",
  "運送・物流",
  "清掃・ビルメンテナンス",
  "警備",
  "美容・理容",
  "スポーツ・レジャー",
  "公共施設・自治体",
  "事務・一般企業",
  "その他"
];

function authId() {
  return "id_" + Date.now().toString(36) + "_" +
    Math.random().toString(36).slice(2, 9);
}

function authEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function authReadAll() {
  try {
    const raw = localStorage.getItem(SHIFTPLUS_DATA_KEY);
    if (!raw) return { organizations: [] };
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.organizations)) {
      return { organizations: [] };
    }
    return data;
  } catch (error) {
    console.error("データ読み込みエラー", error);
    return { organizations: [] };
  }
}

function authSaveAll(data) {
  localStorage.setItem(SHIFTPLUS_DATA_KEY, JSON.stringify(data));
}

function authGetSession() {
  try {
    const raw = localStorage.getItem(SHIFTPLUS_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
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
    { id: authId(), name: "早番", start: "07:00", end: "16:00", breakMinutes: 60, color: "#3478f6" },
    { id: authId(), name: "日勤", start: "09:00", end: "18:00", breakMinutes: 60, color: "#19a879" },
    { id: authId(), name: "遅番", start: "12:00", end: "21:00", breakMinutes: 60, color: "#e89b35" },
    { id: authId(), name: "夜勤", start: "17:00", end: "翌09:00", breakMinutes: 60, color: "#8668d8" }
  ];
}

function authCreateOrganization(data) {
  const organization = {
    id: authId(),
    name: data.name,
    industry: data.industry || "その他",
    createdAt: new Date().toISOString(),
    staffs: [],
    shiftTypes: authDefaultShiftTypes(),
    shifts: [],
    attendances: [],
    requests: [],
    messages: []
  };

  const admin = {
    id: authId(),
    organizationId: organization.id,
    name: data.adminName,
    email: authEmail(data.email),
    role: "admin",
    active: true,
    createdAt: new Date().toISOString()
  };

  organization.staffs.push(admin);
  return { organization, admin };
}

/*
 * 旧バージョンのデータを新しい形式へ移行する。
 * 元のlocalStorageキーは削除せず、読み取り専用のバックアップとして残す。
 */
function authMigrateOldData() {
  const current = authReadAll();

  if (current.organizations.length > 0) return current;

  let oldData;
  try {
    const raw = localStorage.getItem(SHIFTPLUS_OLD_DATA_KEY);
    if (!raw) return current;
    oldData = JSON.parse(raw);
  } catch (error) {
    console.error("旧データの読み込みに失敗しました", error);
    return current;
  }

  if (!oldData || typeof oldData !== "object") return current;

  let oldOrg = oldData.organization || {};
  let oldStaffs = Array.isArray(oldData.staffs) ? oldData.staffs : [];

  if (!oldStaffs.length) return current;

  const orgId = oldOrg.id || oldStaffs[0].organizationId || authId();

  const migrated = {
    id: orgId,
    name: oldOrg.name || oldData.orgName || "移行した事業所",
    industry: oldOrg.industry || oldData.industry || "その他",
    createdAt: oldOrg.createdAt || new Date().toISOString(),
    staffs: oldStaffs.map(staff => ({
      ...staff,
      id: staff.id || authId(),
      organizationId: orgId,
      email: authEmail(staff.email),
      role: staff.role === "admin" ? "admin" : "staff",
      active: staff.active !== false
    })),
    shiftTypes: Array.isArray(oldData.shiftTypes) && oldData.shiftTypes.length
      ? oldData.shiftTypes
      : authDefaultShiftTypes(),
    shifts: Array.isArray(oldData.shifts) ? oldData.shifts : [],
    attendances: Array.isArray(oldData.attendances) ? oldData.attendances : [],
    requests: Array.isArray(oldData.requests) ? oldData.requests : [],
    messages: Array.isArray(oldData.messages) ? oldData.messages : []
  };

  current.organizations.push(migrated);
  authSaveAll(current);
  return current;
}

function authNormalizeOrganization(org) {
  org.staffs = Array.isArray(org.staffs) ? org.staffs : [];
  org.shiftTypes = Array.isArray(org.shiftTypes) ? org.shiftTypes : authDefaultShiftTypes();
  org.shifts = Array.isArray(org.shifts) ? org.shifts : [];
  org.attendances = Array.isArray(org.attendances) ? org.attendances : [];
  org.requests = Array.isArray(org.requests) ? org.requests : [];
  org.messages = Array.isArray(org.messages) ? org.messages : [];

  org.staffs.forEach(staff => {
    staff.email = authEmail(staff.email);
    staff.active = staff.active !== false;
  });

  return org;
}

function authFindAccount(email) {
  const normalized = authEmail(email);
  if (!normalized) return null;

  const data = authMigrateOldData();

  for (const org of data.organizations) {
    authNormalizeOrganization(org);
    const staff = org.staffs.find(s =>
      s.active !== false && authEmail(s.email) === normalized
    );
    if (staff) return { organization: org, staff };
  }
  return null;
}

function authSignup(formData) {
  const name = String(formData.orgName || "").trim();
  const industry = String(formData.industry || "その他").trim();
  const adminName = String(formData.adminName || "").trim();
  const email = authEmail(formData.email);

  if (!name || !adminName || !email) {
    return { ok: false, message: "事業所名・管理者名・メールアドレスを入力してください。" };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "メールアドレスの形式を確認してください。" };
  }

  const data = authMigrateOldData();

  if (authFindAccount(email)) {
    return { ok: false, message: "このメールアドレスは既に登録されています。" };
  }

  const created = authCreateOrganization({
    name,
    industry,
    adminName,
    email
  });

  data.organizations.push(created.organization);
  authSaveAll(data);

  authSetSession({
    organizationId: created.organization.id,
    staffId: created.admin.id
  });

  return { ok: true, organization: created.organization, staff: created.admin };
}

function authLogin(email) {
  const normalized = authEmail(email);

  if (!normalized) {
    return { ok: false, message: "メールアドレスを入力してください。" };
  }

  const account = authFindAccount(normalized);

  if (!account) {
    return {
      ok: false,
      message: "登録されたメールアドレスが見つかりません。メールアドレスを確認してください。"
    };
  }

  authSetSession({
    organizationId: account.organization.id,
    staffId: account.staff.id
  });

  return { ok: true, organization: account.organization, staff: account.staff };
}

function authLogout() {
  authClearSession();
  location.href = "login.html";
}

function authGetOrganization() {
  const session = authGetSession();
  if (!session) return null;

  const data = authMigrateOldData();
  const org = data.organizations.find(o => o.id === session.organizationId);
  if (!org) return null;

  return authNormalizeOrganization(org);
}

function authGetCurrentStaff() {
  const session = authGetSession();
  const org = authGetOrganization();
  if (!session || !org) return null;

  return org.staffs.find(s => s.id === session.staffId && s.active !== false) || null;
}

function authRequireLogin() {
  const session = authGetSession();
  const org = authGetOrganization();
  const staff = authGetCurrentStaff();

  if (!session || !org || !staff) {
    authClearSession();
    location.href = "login.html";
    return false;
  }
  return true;
}

function authIsAdmin(staff) {
  return !!staff && staff.role === "admin";
}

function authSaveOrganization(org) {
  const data = authMigrateOldData();
  const index = data.organizations.findIndex(o => o.id === org.id);

  if (index < 0) return false;

  data.organizations[index] = org;
  authSaveAll(data);
  return true;
}

function authEnsureData() {
  const data = authMigrateOldData();
  data.organizations.forEach(authNormalizeOrganization);
  authSaveAll(data);
  return data;
}

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");

  if (loginForm) {
    loginForm.addEventListener("submit", event => {
      event.preventDefault();

      const email = document.getElementById("loginEmail").value;
      const error = document.getElementById("loginError");
      const result = authLogin(email);

      if (!result.ok) {
        error.textContent = result.message;
        error.classList.add("show");
        return;
      }

      location.href = "index.html";
    });
  }

  const signupForm = document.getElementById("signupForm");

  if (signupForm) {
    signupForm.addEventListener("submit", event => {
      event.preventDefault();

      const error = document.getElementById("signupError");
      const result = authSignup({
        orgName: document.getElementById("orgName").value,
        industry: document.getElementById("industry").value,
        adminName: document.getElementById("adminName").value,
        email: document.getElementById("signupEmail").value
      });

      if (!result.ok) {
        error.textContent = result.message;
        error.classList.add("show");
        return;
      }

      location.href = "index.html";
    });
  }

  const industrySelect = document.getElementById("industry");
  if (industrySelect) {
    industrySelect.innerHTML = SHIFTPLUS_INDUSTRIES
      .map(name => `<option value="${name}">${name}</option>`)
      .join("");
  }

  const settingsIndustry = document.getElementById("settingsIndustry");
  if (settingsIndustry) {
    settingsIndustry.innerHTML = SHIFTPLUS_INDUSTRIES
      .map(name => `<option value="${name}">${name}</option>`)
      .join("");
  }
});
