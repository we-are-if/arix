import { createTcmbRateService } from "./tcmbRateService.js";
import {touchTyping,getTyping} from "./chatTyping.js";
import {chatProfile,saveChatProfile,changeChatMessage,chatPreference,chatDetails,updateChatGroup} from "./chatExperience.js";
import { openChatStream, notifyChatStreams } from "./chatRealtime.js";
import { appendChatArchive, chatArchiveLimits, selectChatArchive } from "./chatArchive.js";
import { chatRateLimit, configureChatRateLimit } from "./chatRateLimit.js";
import { approvalSlaLevel, approvalSlaLimits, approvalWaitHours, describeApprovalWait, pendingApprovalItems } from "./approvalSla.js";
import { createChatTask, dueTaskReminders, listChatTasks, setChatTaskStatus } from "./chatTasks.js";
import { chatPriceAnswer } from "./chatPriceQuery.js";
import { answerAssistant, answerAssistantAsync } from "./chatAssistant.js";
import { resolvedCustomerPrice } from "./customerPricing.js";
import { canWithdrawApproval } from "../shared/approvalPermissions.js";
import { createExportPdfAuthority, selectExportDocument } from "./exportPdfAuthority.js";
import { createPdfRenderEngine } from "./pdfRenderEngine.js";
import { prepareDraftItems } from "./orderPreparationDraft.js";
import { preparationContentPatch } from "./orderPreparationContent.js";
import { upsertSequencedInvoice } from "./dailyInvoiceSequence.js";
import { personalNotices, readAllNotices } from "./dailyNotificationRead.js";
import "dotenv/config";
import { stageDailyPush } from "./dailyPushOutbox.js";
import { sendDailySnapshot } from "./dailySnapshotResponse.js";
import { createMutationScheduler } from "./mutationScheduler.js";
import { createDailyImages } from "./dailyImages.js";
import { removeSourcePreviews } from "./dailyPreviewRetention.js";
import { AsyncLocalStorage } from "node:async_hooks";
import dns from "node:dns";
import { createServer } from "node:http";
import { access, mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { createCipheriv, createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { XMLValidator } from "fast-xml-parser";
import nodemailer from "nodemailer";
import webPush from "web-push";
import { lotAccountingForProduct, rebuildLotAccounting } from "./lotAccounting.js";
import { buildProductLedger } from "./productLedger.js";
import { createAutomaticSaleRollSelection, validateAutomaticSaleRollSelection } from "./rollAllocation.js";
import { normalizeDocumentFinancials, resolveDocumentInvoiceType, validateDocumentFinancials } from "./documentTotals.js";
import { gibCodeCatalog } from "./gibCodes.js";
import {
  accountingOverview,
  accountingTrialBalance,
  ensureCounterpartyAccounting,
  normalizeAccountingStore,
  upsertDocumentJournal,
} from "./accounting.js";
import { normalizeCounterparty, validateCounterparty } from "./counterparties.js";
import { calculateCounterpartyAging } from "./counterpartyAging.js";
import { defaultOrderAliases, parseOrderText } from "./orderMatching.js";
import { defaultOrderCatalog } from "./orderCatalog.js";
import { getChatChannels, createChatChannel, getChatMessages, postChatMessage, markChatRead, toggleChatPin, canAccessChatMedia, setChatMuted, assertChatAccess, touchChatPresence, getChatAvatar, canChatSeeUser, postSystemMessage } from "./teamChat.js";
import { matchOrderFormItems, mergeFormWarning } from "../shared/orderFormItems.js";
import { removeLoanReturn, undoReadyMerge } from "./orderRecovery.js";
import { collapseMergedApprovalRows, isReadOnlyApprovalPreview, mergedApprovalHistory } from "../shared/approvalFormHistory.js";
import { parseJsonBody, runQueuedRequest } from "./requestBody.js";
import { createSQLiteStateStore } from "./database.js";
import {
  applyDailyEntryChange,
  createDailyEntryChangeRequest,
  dailyEntryEditFingerprint,
} from "./dailyApprovals.js";
import { applyDailyEntryCreation } from "./dailyEntryPersistence.js";
import { buildAuditChanges, buildDailySnapshotAudit, findInvoiceIdentityReplacements, hasInvoiceApprovalChange, hasInvoiceRestartChange } from "./dailyAudit.js";
import { applyInvoiceUpsert, applyInvoiceAction } from "./dailyInvoices.js";
import { protectAzartInvoiceSnapshot, invoiceResponseEffects, normalizeDailyCompanyId } from "./azartInvoiceProtection.js";
import { buildSparexpertSeedData } from "./dailySparexpertSeed.js";
import { withAzartNotifications, allowsDailyNotice, DAILY_NOTICE_CATEGORIES } from "./dailyNotifications.js";
import {
  capabilityLabels,
  normalizeProviderConnections,
  paymentProviderCatalog,
  publicProviderConnection,
  validateProviderConnectionInput,
} from "./paymentProviders.js";
import {
  externalPaymentOverview,
  importExternalPayments,
  manuallyMatchExternalPayment,
} from "./externalPayments.js";
import {
  bankTransactionSuggestions,
  createCompanyCard,
  createFinancialAccount,
  createRoutingRule,
  financialAccountDetails,
  importCardTransactions,
  importBankTransactions,
  manuallyMatchBankTransaction,
  manuallyMatchSettlement,
  normalizeReconciliationStore,
  reconciliationOverview,
} from "./paymentReconciliation.js";
import {
  applyRegistryToCounterparties,
  lookupEDocumentRegistry,
  parseEDocumentRegistry,
  registryOverview,
} from "./eInvoiceRegistry.js";
import {
  buildEDocumentDraft,
  buildGibComplianceReport,
  buildGibDocumentModel,
  buildGibQrPayload,
  buildUblTrXml,
  eDocumentOverview,
  normalizeEDocumentSettings,
  normalizeEDocumentStore,
  publicEDocumentSettings,
  queueMockEDocument,
  resolveEDocumentSupplier,
  resolveEDocumentPlan,
  resolveSourceDocumentLock,
  testEDocumentConnection,
  syncMockEDocumentStatuses,
  validateEDocumentForSending,
  validateUblTrTemplate,
} from "./eDocuments.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const FULL_ROLL_LENGTHS = new Set([100, 120, 130]);
const CUT_ALLOWANCE_REQUIRED_BELOW_METERS = 70;
const CATALOG_PRODUCT_UNITS = new Set(["MT", "M", "RULO", "ROLL", "PCS", "KG", "LT", "ML", "GR", "BOX", "BUCKET", "M2", "SET", "BUNDLE", "BAG", "CRATE", "PALLET"]);

function normalizeCatalogProductUnit(value) {
  const requested = String(value ?? "mt").trim();
  const upper = requested.toLocaleUpperCase("tr");
  if (["MT", "M"].includes(upper)) return "mt";
  if (["RULO", "ROLL"].includes(upper)) return "rulo";
  return CATALOG_PRODUCT_UNITS.has(upper) ? upper : "PCS";
}

function isFullRollQuantity(value) {
  const quantity = Number(value);
  return Number.isFinite(quantity) && [...FULL_ROLL_LENGTHS].some((length) => Math.abs(quantity - length) < 0.000001);
}

function isCustomUnitOrderItem(item) {
  const unit = String(item?.unit || "").trim().toUpperCase();
  if (unit && unit !== "M" && unit !== "MT" && unit !== "M2") return true;
  if (item?.manual === true || item?.isExternal === true) return true;
  if ((item?.productId === null || item?.productId === undefined || item?.productId === "") && String(item?.productName || "").trim()) return true;
  return false;
}

function isOrderItemValid(item) {
  if (!item || typeof item !== "object") return false;
  if (isCustomUnitOrderItem(item)) {
    return Boolean(String(item.productName || "").trim()) && (Number(item.quantity) > 0 || Number(item.orderedRollCount) > 0);
  }
  return Boolean(item.productId) && (Number(item.quantity) > 0 || Number(item.orderedRollCount) > 0);
}

function normalizeOrderCutAllowance(item, { infer = false } = {}) {
  const quantity = Math.max(0, Number(item?.preparedQuantity ?? item?.quantity) || 0);
  if (isCustomUnitOrderItem(item)) {
    return {
      cutAllowanceApplied: false,
      cutPieceCount: 0,
      cutAllowancePerPiece: 0,
      cutAllowanceMeters: 0,
      stockConsumptionQuantity: Number(quantity.toFixed(3)),
    };
  }
  const explicitlyConfigured = item?.cutAllowanceApplied !== undefined;
  const applied = explicitlyConfigured ? item.cutAllowanceApplied === true : infer && !isFullRollQuantity(quantity);
  const pieceCount = applied ? Math.max(1, Math.trunc(Number(item?.cutPieceCount) || 1)) : 0;
  const requestedPerPiece = Number(item?.cutAllowancePerPiece);
  const perPieceMeters = applied ? Math.max(0, Math.min(5, Number.isFinite(requestedPerPiece) ? requestedPerPiece : 0.2)) : 0;
  const allowanceMeters = Number((pieceCount * perPieceMeters).toFixed(3));
  return {
    cutAllowanceApplied: applied,
    cutPieceCount: pieceCount,
    cutAllowancePerPiece: perPieceMeters,
    cutAllowanceMeters: allowanceMeters,
    stockConsumptionQuantity: Number((quantity + allowanceMeters).toFixed(3)),
  };
}

function requiredCutAllowanceError(items) {
  const missing = (items || []).find((item) => {
    if (isCustomUnitOrderItem(item)) return false;
    const quantity = Number(item?.preparedQuantity ?? item?.quantity) || 0;
    if (!(quantity > 0 && quantity < CUT_ALLOWANCE_REQUIRED_BELOW_METERS)) return false;
    const allowance = normalizeOrderCutAllowance(item);
    return allowance.cutAllowanceApplied !== true || allowance.cutAllowanceMeters <= 0;
  });
  return missing
    ? `${missing.productName || "Ürün"}: 70 mt'den küçük hazırlamalarda kesim payı zorunludur.`
    : "";
}

function requiredPreparedRollError(items) {
  const missing = (items || []).find((item) => {
    if (isCustomUnitOrderItem(item)) return false;
    const quantity = Number(item?.preparedQuantity ?? item?.quantity) || 0;
    const rollCount = Number(item?.preparedRollCount);
    return quantity > 0 && (!Number.isInteger(rollCount) || rollCount <= 0);
  });
  return missing
    ? `${missing.productName || "Ürün"}: hazırlanan rulo sayısı en az 1 olmalıdır.`
    : "";
}
const DATA_DIR = join(__dirname, "data");
const PRICE_QUOTE_PDF_DIR = join(DATA_DIR, "price-quote-pdfs");
const ORDER_UPLOAD_DIR = join(DATA_DIR, "order-uploads");
const STOCK_IMPORT_DIR = join(DATA_DIR, "stock-imports");
const ORDER_ARCHIVE_ROOT = String(
  process.env.ARIX_ORDER_ARCHIVE_ROOT ?? "\\\\ERSARIF\\SharedFolder\\ErsaShare\\YURT İÇİ",
).trim();
const EXPORT_ARCHIVE_ROOT = String(
  process.env.ARIX_EXPORT_ARCHIVE_ROOT ?? "\\\\ERSARIF\\SharedFolder\\ErsaShare\\IHRACAT",
).trim();
const ARCHIVE_SYNC_TOKEN = String(process.env.ARIX_ARCHIVE_SYNC_TOKEN ?? "").trim();
const PDF_BROWSER_EXECUTABLE = String(
  process.env.ARIX_PDF_BROWSER_PATH ?? process.env.ARIX_EDGE_PATH ?? "",
).trim();
let resolvedPdfBrowserExecutable = "";
const execFileAsync = promisify(execFile);
const DB_PATH = join(DATA_DIR, "db.json");
const SQLITE_PATH = join(DATA_DIR, "arix.sqlite");
const DAILY_DATA_DIR = join(DATA_DIR, "daily");
const dailyImages = createDailyImages(DAILY_DATA_DIR);
const DAILY_DB_PATH = join(DAILY_DATA_DIR, "db.json");
const DAILY_SQLITE_PATH = join(DAILY_DATA_DIR, "daily.sqlite");

const DAILY_COMPANIES = {
  azartmembran: {
    id: "azartmembran",
    name: "Azart Membran",
    sqliteFile: "daily.sqlite",
    jsonFile: "db.json",
    features: { qaime: true },
    defaultJoinCode: "BFCLTMYJ",
  },
  sparexpert: {
    id: "sparexpert",
    name: "SparExpert",
    sqliteFile: "sparexpert.sqlite",
    jsonFile: "sparexpert-db.json",
    features: { qaime: false },
    defaultJoinCode: "SPAREXPERT",
  },
};
const DAILY_COMPANY_IDS = Object.keys(DAILY_COMPANIES);

const dailyStateStores = new Map();
function getDailyStateStore(companyId = "azartmembran") {
  const normId = normalizeDailyCompanyId(companyId);
  let store = dailyStateStores.get(normId);
  if (!store) {
    const comp = DAILY_COMPANIES[normId];
    store = createSQLiteStateStore({
      dataDir: DAILY_DATA_DIR,
      jsonPath: join(DAILY_DATA_DIR, comp.jsonFile),
      sqlitePath: join(DAILY_DATA_DIR, comp.sqliteFile),
      pushDelivery: deliverDailyPushJob,
      prepareWrite: normId === "azartmembran" ? removeSourcePreviews : null,
    });
    dailyStateStores.set(normId, store);
  }
  return store;
}
const dailyStateStore = getDailyStateStore("azartmembran");

const dailySseClients = new Map();

export function broadcastDailySse(companyId, eventName, payload) {
  const normId = normalizeDailyCompanyId(companyId);
  const clients = dailySseClients.get(normId);
  if (!clients || clients.size === 0) return;
  const message = `event: ${eventName}\ndata: ${JSON.stringify(dailyImages.project(payload, normId))}\n\n`;
  for (const client of [...clients]) {
    try {
      client.write(message);
    } catch {
      clients.delete(client);
    }
  }
}

setInterval(() => {
  for (const [_, clients] of dailySseClients.entries()) {
    for (const client of [...clients]) {
      try {
        client.write(": ping\n\n");
      } catch {
        clients.delete(client);
      }
    }
  }
}, 15_000).unref();
const CREDENTIAL_KEY_PATH = join(DATA_DIR, "payment-credentials.key");
const PORT = Number(process.env.API_PORT ?? 8787);
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID ?? "").trim();
const COMPANY_JOIN_CODE = String(process.env.ARIX_COMPANY_JOIN_CODE ?? "").trim().toUpperCase();
const DAILY_COMPANY_JOIN_CODE = String(process.env.ARIX_DAILY_COMPANY_JOIN_CODE ?? "").trim().toUpperCase();
const AUTH_REQUIRED = process.env.ARIX_AUTH_REQUIRED === "1" || Boolean(GOOGLE_CLIENT_ID);
const VAPID_PUBLIC_KEY = String(process.env.ARIX_VAPID_PUBLIC_KEY ?? "").trim();
const VAPID_PRIVATE_KEY = String(process.env.ARIX_VAPID_PRIVATE_KEY ?? "").trim();
const VISION_OCR_API_KEY = String(process.env.ARIX_VISION_OCR_API_KEY ?? "").trim();
const VISION_OCR_MONTHLY_LIMIT = Math.max(1, Math.min(1000, Math.trunc(Number(process.env.ARIX_VISION_OCR_MONTHLY_LIMIT ?? 1000) || 1000)));
// Order documents are never blocked by this allowance. Once the monthly free
// pool is exhausted, each newly created document remains available and is
// simply added to the usage total.
const ORDER_DOCUMENT_CREDITS = Object.freeze({ freePerMonth: 200, unitPriceTry: 10 });

function orderDocumentCreditMonth(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit" }).format(now);
}

function orderDocumentCreditCompanyKey(db) {
  // Kontör kullanıcıya değil şirkete aittir. Oturumdaki companyId bazı
  // hesaplarda farklı olduğu için aynı şirketin kullanımını 0 gösteriyordu.
  const raw = String(db?.companySettings?.profile?.organizationName || "arix-order").trim();
  return raw.toLocaleLowerCase("tr").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "arix-order";
}

function orderDocumentCreditMeterKey(db, user, month = orderDocumentCreditMonth()) {
  return `order-document-credits:${orderDocumentCreditCompanyKey(db, user)}:${month}`;
}
// The Vision key is intentionally restricted to the server's public IPv4 address.
// Prefer IPv4 for outbound DNS so Node's fetch cannot silently bypass that restriction
// by choosing Hetzner's IPv6 address.
dns.setDefaultResultOrder("ipv4first");
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) webPush.setVapidDetails("mailto:info@arix.az", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const SESSION_COOKIE = "arix_session";
const DAILY_SESSION_COOKIE = "arix_daily_session";
const SESSION_TTL_MS = Math.max(24 * 60 * 60 * 1000, Number(process.env.ARIX_SESSION_TTL_HOURS ?? 720) * 60 * 60 * 1000);
const SESSION_SHORT_TTL_MS = 12 * 60 * 60 * 1000;
const SMTP_HOST = String(process.env.ARIX_SMTP_HOST ?? "").trim();
const SMTP_PORT = Number(process.env.ARIX_SMTP_PORT ?? 587);
const SMTP_SECURE = process.env.ARIX_SMTP_SECURE === "1";
const SMTP_USER = String(process.env.ARIX_SMTP_USER ?? "").trim();
const SMTP_PASS = String(process.env.ARIX_SMTP_PASS ?? "");
const SMTP_FROM = String(process.env.ARIX_SMTP_FROM ?? SMTP_USER).trim();
const SMTP_NOREPLY_FROM = SMTP_FROM.includes("<") ? SMTP_FROM : `AriX Sipariş Sistemi <${SMTP_FROM || "noreply@arix.az"}>`;
const SMTP_INFO_FROM = `AriX Belge Yönetimi <${String(process.env.ARIX_SMTP_INFO_FROM || "info@arix.az").trim()}>`;
const googleAuthClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
const mailTransport = SMTP_HOST && SMTP_USER && SMTP_PASS && SMTP_FROM
  ? nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_SECURE, auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : null;
const mailRateLimits = new Map();
const dailyPasswordResetRateLimits = new Map();
const orderPasswordResetRateLimits = new Map();
const DAILY_PUBLIC_URL = String(process.env.ARIX_DAILY_PUBLIC_URL || "https://daily.arix.az").trim().replace(/\/+$/, "");
const ORDER_PUBLIC_URL = String(process.env.ARIX_ORDER_PUBLIC_URL || "https://order.arix.az").trim().replace(/\/+$/, "");
const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...String(process.env.ARIX_ALLOWED_ORIGINS ?? "").split(",").map((item) => item.trim()).filter(Boolean),
]);
const stateStore = createSQLiteStateStore({ dataDir: DATA_DIR, jsonPath: DB_PATH, sqlitePath: SQLITE_PATH });
configureChatRateLimit((key, limit, windowMs, now) => stateStore.rateLimitHit(key, limit, windowMs, now));
// dailyStateStore is initialized above via getDailyStateStore("azartmembran")
const databaseReadContext = new AsyncLocalStorage();

const DAILY_PERMISSION_CATALOG = [
  { key: "daily.view", group: "Gündəlik", label: "Gündəlik məlumatları görmək" },
  { key: "daily.entries.create", group: "Əməliyyatlar", label: "Yeni əməliyyat yaratmaq" },
  { key: "daily.entries.edit", group: "Əməliyyatlar", label: "Əməliyyat düzəlişi istəmək" },
  { key: "daily.entries.approve", group: "Əməliyyatlar", label: "Düzəliş, silmə və keçmiş tarix sorğularını təsdiqləmək" },
  { key: "daily.entries.delete", group: "Əməliyyatlar", label: "Əməliyyatın silinməsini istəmək" },
  { key: "daily.day.close", group: "Gündəlik", label: "Günü bağlamaq və yenidən açmaq" },
  { key: "daily.invoices.view", group: "Qaimələr", label: "Qaimələri görmək" },
  { key: "daily.invoices.manage", group: "Qaimələr", label: "Qaimə yaratmaq və dəyişmək" },
  { key: "daily.invoices.approve", group: "Qaimələr", label: "Qaimələri təsdiqləmək və ləğv etmək" },
  { key: "daily.invoices.restart", group: "Qaimələr", label: "Qaiməni geri alıb başdan başlamaq" },
  { key: "daily.invoices.delete_permanent", group: "Qaimələr", label: "Qaiməni qalıcı silmək" },
  { key: "daily.directories.manage", group: "Şirkət", label: "Hesab, şəxs, müştəri və kateqoriyaları idarə etmək" },
  { key: "daily.reports.view", group: "Hesabatlar", label: "Hesabatları görmək" },
  { key: "daily.settings.manage", group: "Şirkət", label: "Hesablama qaydalarını dəyişmək" },
  { key: "daily.users.manage", group: "İdarəetmə", label: "İstifadəçiləri və icazələri idarə etmək" },
  { key: "daily.notifications.manage", group: "İdarəetmə", label: "Toplu bildiriş göndərmək" },
  { key: "daily.audit.view", group: "İdarəetmə", label: "Bütün dəyişiklik tarixçəsini görmək" },
];
const DAILY_ALL_PERMISSIONS = DAILY_PERMISSION_CATALOG.map((item) => item.key);
const DAILY_ROLE_PERMISSIONS = {
  "sahib": DAILY_ALL_PERMISSIONS,
  "rəhbər": DAILY_ALL_PERMISSIONS,
  "mühasib": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.day.close", "daily.invoices.view", "daily.invoices.manage", "daily.invoices.approve", "daily.invoices.restart", "daily.directories.manage", "daily.reports.view", "daily.audit.view"],
  "kassir": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.invoices.view", "daily.invoices.manage"],
  "müşahidəçi": ["daily.view", "daily.invoices.view", "daily.reports.view"],
};
const DAILY_PERMISSION_SCHEMA_VERSION = 2;
const DAILY_LEGACY_ROLE_PERMISSIONS = {
  "sahib": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.entries.approve", "daily.entries.delete", "daily.day.close", "daily.invoices.view", "daily.invoices.manage", "daily.invoices.approve", "daily.directories.manage", "daily.reports.view", "daily.settings.manage", "daily.users.manage", "daily.notifications.manage"],
  "rəhbər": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.entries.approve", "daily.entries.delete", "daily.day.close", "daily.invoices.view", "daily.invoices.manage", "daily.invoices.approve", "daily.directories.manage", "daily.reports.view", "daily.settings.manage", "daily.users.manage", "daily.notifications.manage"],
  "mühasib": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.day.close", "daily.invoices.view", "daily.invoices.manage", "daily.invoices.approve", "daily.directories.manage", "daily.reports.view"],
  "kassir": ["daily.view", "daily.entries.create", "daily.entries.edit", "daily.invoices.view", "daily.invoices.manage"],
  "müşahidəçi": ["daily.view", "daily.invoices.view", "daily.reports.view"],
};

function dailyRoleKey(role) {
  return String(role || "Müşahidəçi").trim().toLocaleLowerCase("az");
}

function effectiveDailyPermissions(user) {
  const role = dailyRoleKey(user?.role);
  if (role === "sahib") return DAILY_ALL_PERMISSIONS;
  const source = Array.isArray(user?.permissions) ? user.permissions : (DAILY_ROLE_PERMISSIONS[role] || DAILY_ROLE_PERMISSIONS["müşahidəçi"]);
  if (source.includes("daily.manage")) return [...new Set([...source, ...DAILY_ALL_PERMISSIONS.filter((key) => !key.endsWith("users.manage"))])];
  return [...new Set(source.filter((key) => DAILY_ALL_PERMISSIONS.includes(key)))];
}

function hasDailyPermission(user, permission) {
  return effectiveDailyPermissions(user).includes(permission);
}

function dailyTodayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function samePermissionSet(left, right) {
  const a = [...new Set(Array.isArray(left) ? left : [])].sort();
  const b = [...new Set(Array.isArray(right) ? right : [])].sort();
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

function migrateDailyAuthUsers(value) {
  const users = Array.isArray(value?.authUsers) ? value.authUsers : [];
  const schemaVersion = Number(value?.permissionSchemaVersion) || 0;
  if (schemaVersion >= DAILY_PERMISSION_SCHEMA_VERSION) return users;
  return users.map((user) => {
    const role = dailyRoleKey(user?.role);
    const currentPermissions = Array.isArray(user?.permissions) ? user.permissions : null;
    const legacyDefaults = DAILY_LEGACY_ROLE_PERMISSIONS[role] || DAILY_LEGACY_ROLE_PERMISSIONS["müşahidəçi"];
    const shouldAdoptCurrentDefaults = !currentPermissions || samePermissionSet(currentPermissions, legacyDefaults);
    return {
      ...user,
      permissions: shouldAdoptCurrentDefaults
        ? [...(DAILY_ROLE_PERMISSIONS[role] || DAILY_ROLE_PERMISSIONS["müşahidəçi"])]
        : currentPermissions.filter((key) => DAILY_ALL_PERMISSIONS.includes(key)),
    };
  });
}

const normalizeDailyDb = (value) => ({
  ...(value?.__dailyPushJobs?.length ? { __dailyPushJobs: value.__dailyPushJobs } : {}),
  ...(Array.isArray(value?.supplierReportArchive) ? { supplierReportArchive: value.supplierReportArchive } : {}),
  ...(Array.isArray(value?.supplierReportPeriods) ? { supplierReportPeriods: value.supplierReportPeriods } : {}),
  ...(value?.supplierReportLastEnd ? { supplierReportLastEnd: value.supplierReportLastEnd } : {}),
  ...(value?.azartInvoiceDayCounters ? { azartInvoiceDayCounters: value.azartInvoiceDayCounters } : {}),
  ...(value?.dailyNoticePreferences ? { dailyNoticePreferences: value.dailyNoticePreferences } : {}),
  ...(value?.noteSummaryMerges ? { noteSummaryMerges: value.noteSummaryMerges } : {}),
  snapshot: value?.snapshot && typeof value.snapshot === "object" ? value.snapshot : null,
  snapshotRevision: Math.max(1, Number(value?.snapshotRevision) || 1),
  audit: Array.isArray(value?.audit) ? value.audit : [],
  updatedAt: value?.updatedAt || null,
  updatedBy: value?.updatedBy || null,
  authUsers: migrateDailyAuthUsers(value),
  authSessions: Array.isArray(value?.authSessions) ? value.authSessions : [],
  passwordResetTokens: Array.isArray(value?.passwordResetTokens) ? value.passwordResetTokens.slice(-200) : [],
  notifications: Array.isArray(value?.notifications) ? value.notifications.slice(-500) : [],
  pushSubscriptions: Array.isArray(value?.pushSubscriptions) ? value.pushSubscriptions : [],
  entryChangeRequests: Array.isArray(value?.entryChangeRequests) ? value.entryChangeRequests.slice(-1000) : [],
  companyJoinCode: String(value?.companyJoinCode || DAILY_COMPANY_JOIN_CODE || "").trim().toUpperCase(),
  permissionSchemaVersion: DAILY_PERMISSION_SCHEMA_VERSION,
});

const defaultAuthUsers = [
  { id: "arif", name: "Arif Mahmud", role: "Sahib", email: "arifmd@icloud.com", active: true, companyId: "ersa-folyo", googleSubject: null },
  { id: "ekrem", name: "Ekrem Tiryaki", role: "Rəhbər", email: "ekrem@arix.az", active: true, companyId: "ersa-folyo", googleSubject: null },
  { id: "serkan", name: "Serkan Şeremet", role: "Satış rəhbəri", email: "serkan@arix.az", active: true, companyId: "ersa-folyo", googleSubject: null },
  { id: "sami", name: "Sami", role: "Anbar əməliyyatları", email: "sami@arix.az", active: true, companyId: "ersa-folyo", googleSubject: null },
  { id: "mustafa", name: "Mustafa Yazman", role: "Maliyyə", email: "mustafa@arix.az", active: true, companyId: "ersa-folyo", googleSubject: null },
];

let credentialKeyPromise;

async function providerCredentialKey() {
  if (!credentialKeyPromise) {
    credentialKeyPromise = (async () => {
      const environmentSecret = String(process.env.ARIX_CREDENTIAL_SECRET ?? "").trim();
      if (environmentSecret) return createHash("sha256").update(environmentSecret).digest();
      try {
        const stored = await readFile(CREDENTIAL_KEY_PATH, "utf8");
        const key = Buffer.from(stored.trim(), "base64");
        if (key.length === 32) return key;
      } catch {
        // A local key is created on first credential save.
      }
      const key = randomBytes(32);
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(CREDENTIAL_KEY_PATH, key.toString("base64"), { encoding: "utf8", mode: 0o600 });
      return key;
    })();
  }
  return credentialKeyPromise;
}

async function encryptProviderCredentials(credentials) {
  const key = await providerCredentialKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(credentials), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(".");
}

const printForm = (title, subtitle) => ({
  title,
  subtitle,
  footerNote: "",
  footerInfo: "",
  showLogo: true,
  showMeta: true,
  showFooter: true,
  showCompanyDetails: true,
  showBankAccounts: true,
  showNotes: true,
  showStamp: true,
  xmlTemplate: "",
});

const invoiceXmlTemplate = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2 UBLTR-Invoice-2.1.xsd">
{{EXTENSIONS}}{{COMMON}}{{TYPE_CODE}}{{NOTE}}{{CURRENCY}}{{LINE_COUNT}}{{RELATED_DOCUMENTS}}{{XSLT}}{{SIGNATURE}}{{SUPPLIER}}{{CUSTOMER}}{{PAYMENT_MEANS}}{{EXCHANGE_RATE}}{{TAX_TOTAL}}{{WITHHOLDING_TOTAL}}{{MONETARY_TOTAL}}{{LINES}}
</Invoice>`;
const despatchXmlTemplate = `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2 UBLTR-DespatchAdvice-2.1.xsd">
{{EXTENSIONS}}{{COMMON}}{{TYPE_CODE}}{{NOTE}}{{LINE_COUNT}}{{RELATED_DOCUMENTS}}{{XSLT}}{{SIGNATURE}}{{SUPPLIER}}{{CUSTOMER}}{{SHIPMENT}}{{LINES}}
</DespatchAdvice>`;
const arixPrintXmlTemplate = (key, orientation, slots) => `<?xml version="1.0" encoding="UTF-8"?>
<ArixPrintForm key="${key}" paper="A4" orientation="${orientation}">
${slots.map((slot) => `{{${slot}}}`).join("\n")}
</ArixPrintForm>`;
const standardPrintXmlTemplates = {
  sale: arixPrintXmlTemplate("sale", "portrait", ["HEADER", "PARTIES", "SUMMARY", "PRODUCT_TABLE", "FOOTER"]),
  orderConfirmation: arixPrintXmlTemplate("orderConfirmation", "portrait", ["HEADER", "DOCUMENT_TITLE", "PARTIES", "PRODUCT_TABLE", "TERMS", "FOOTER"]),
  proforma: arixPrintXmlTemplate("proforma", "portrait", ["HEADER", "DOCUMENT_TITLE", "PARTIES", "PRODUCT_TABLE", "TERMS", "BANK", "FOOTER"]),
  commercial: arixPrintXmlTemplate("commercial", "portrait", ["HEADER", "DOCUMENT_TITLE", "PARTIES", "PRODUCT_TABLE", "TERMS", "BANK", "FOOTER"]),
  packingList: arixPrintXmlTemplate("packingList", "portrait", ["HEADER", "DOCUMENT_TITLE", "PARTIES", "PACKING_TABLE", "PACKING_SUMMARY", "FOOTER"]),
  purchase: arixPrintXmlTemplate("purchase", "portrait", ["HEADER", "PARTIES", "SUMMARY", "PRODUCT_TABLE", "PALLET_DETAILS", "FOOTER"]),
  movement: arixPrintXmlTemplate("movement", "portrait", ["HEADER", "PARTIES", "SUMMARY", "PRODUCT_TABLE", "PALLET_DETAILS", "FOOTER"]),
  customs: arixPrintXmlTemplate("customs", "landscape", ["HEADER", "DECLARATION", "CUSTOMS_TABLE", "FOOTER"]),
  inventory: arixPrintXmlTemplate("inventory", "portrait", ["HEADER", "PARTIES", "SUMMARY", "PRODUCT_TABLE", "FOOTER"]),
  writeOff: arixPrintXmlTemplate("writeOff", "portrait", ["HEADER", "PARTIES", "SUMMARY", "PRODUCT_TABLE", "FOOTER"]),
  receipt: arixPrintXmlTemplate("receipt", "portrait", ["HEADER", "RECEIPT_DETAILS", "SIGNATURES", "FOOTER"]),
  label: arixPrintXmlTemplate("label", "portrait", ["LABEL"]),
};
const validateStandardPrintTemplate = (template, key) => {
  const source = typeof template === "string" ? template.trim() : "";
  if (!source) return { ok: false, error: "Forma XML şablonu boş ola bilməz." };
  const validation = XMLValidator.validate(source);
  if (validation !== true) return { ok: false, error: `Forma XML şablonu düzgün deyil: ${validation.err.msg}.` };
  if (!/<ArixPrintForm(?:\s|>)/.test(source) || !source.includes("</ArixPrintForm>")) return { ok: false, error: "Forma XML kök elementi ArixPrintForm olmalıdır." };
  if (!new RegExp(`key=["']${key}["']`).test(source)) return { ok: false, error: `Forma XML key dəyəri ${key} olmalıdır.` };
  if (!/\{\{[A-Z_]+\}\}/.test(source)) return { ok: false, error: "Forma XML şablonunda ən azı bir çap bloku qalmalıdır." };
  return { ok: true, error: "" };
};

const defaultPrintSettings = {
  companyName: "ERSAFOLYO MİMARLIK DEKORASYON SAN. TİC. LTD. ŞTİ.",
  brandSubtitle: "MEHMET AKİF MH. BAHARİYE CD. NO:161",
  addressLine: "KÜÇÜKÇEKMECE - İSTANBUL - 340000",
  phone: "05332315488",
  email: "info@ersafolyo.com",
  website: "ersafolyo.com",
  taxOffice: "HALKALI",
  taxNumber: "3680541461",
  companyLogo: "",
  companyStamp: "",
  forms: {
    sale: { ...printForm("Satış sənədi", "Məhsul və ödəniş məlumatları"), xmlTemplate: standardPrintXmlTemplates.sale },
    orderConfirmation: { ...printForm("Sipariş onay formu", "Adi satışlar üçün müştəri təsdiq forması"), xmlTemplate: standardPrintXmlTemplates.orderConfirmation },
    proforma: { ...printForm("Proforma invoice", "İxracat satışları üçün ilkin invoice"), xmlTemplate: standardPrintXmlTemplates.proforma },
    commercial: { ...printForm("Commercial invoice", "Rəsmi ixrac invoice forması"), xmlTemplate: standardPrintXmlTemplates.commercial },
    packingList: { ...printForm("Packing list", "Palet, rulo və çəki siyahısı"), xmlTemplate: standardPrintXmlTemplates.packingList },
    purchase: { ...printForm("Alış sənədi", "Təchizatçıdan alınan məhsullar"), xmlTemplate: standardPrintXmlTemplates.purchase },
    movement: { ...printForm("Yerdəyişmə sənədi", "Mağazalar arasında stok hərəkəti"), xmlTemplate: standardPrintXmlTemplates.movement },
    customs: { ...printForm("Antrepo düşüm", "Bəyannamə üzrə kap, MT, çəki, palet və rulo forması"), xmlTemplate: standardPrintXmlTemplates.customs },
    inventory: { ...printForm("İnventar siyahısı", "Faktiki və sistem qalığının müqayisəsi"), xmlTemplate: standardPrintXmlTemplates.inventory },
    writeOff: { ...printForm("Silinmə aktı", "Stokdan silinən məhsullar"), xmlTemplate: standardPrintXmlTemplates.writeOff },
    receipt: { ...printForm("Ödəniş qəbzi", "Ödəniş və kontragent məlumatları"), xmlTemplate: standardPrintXmlTemplates.receipt },
    label: { ...printForm("Məhsul etiketi", "Məhsul və barkod məlumatları"), xmlTemplate: standardPrintXmlTemplates.label },
    eInvoice: { ...printForm("e-FATURA", "TEMELFATURA ssenarisi"), xmlTemplate: invoiceXmlTemplate },
    eArchive: { ...printForm("e-ARŞİV FATURA", "EARSIVFATURA ssenarisi"), xmlTemplate: invoiceXmlTemplate },
    eDespatch: { ...printForm("e-İRSALİYE", "TEMELIRSALIYE ssenarisi"), xmlTemplate: despatchXmlTemplate },
    exportInvoice: { ...printForm("e-FATURA", "IHRACAT ssenarisi"), xmlTemplate: invoiceXmlTemplate },
  },
};

const defaultCompanySettings = {
  stockMode: "simple",
  allowNegativeStock: false,
  negativeStockPolicyInitialized: true,
  reserveBeforeBondedExit: true,
  rollTracking: false,
  profile: {
    organizationName: defaultPrintSettings.companyName,
    countryCode: "TR",
    baseCurrency: "TRY",
    currencySymbol: "₺",
    weightBarcodePrefix: "21",
    phone: defaultPrintSettings.phone,
    email: defaultPrintSettings.email,
    website: defaultPrintSettings.website,
  },
  exchangeSettings: {
    source: "tcmb",
    documentRateDay: "previousDay",
    tcmbRateType: "banknote",
    baseCurrency: "TRY",
    symbols: ["USD", "EUR", "AZN"],
    manualRates: {
      USD: 0,
      EUR: 0,
      AZN: 0,
    },
  },
  eDocumentSettings: normalizeEDocumentSettings(),
  printSettings: defaultPrintSettings,
};

const defaultStores = [
  { id: 1, key: "depo", name: "ERSA DEPO", type: "Əsas mağaza", isBonded: false, status: "active", createdAt: "2024-09-22T00:00:00.000Z" },
  { id: 2, key: "antrepo", name: "ERSA ANTREPO", type: "Anbar", isBonded: true, status: "active", createdAt: "2024-11-05T00:00:00.000Z" },
];

const seedDb = {
  products: [
    { id: 1, name: "Soft Touch Premium Beyaz", code: "00233", sku: "ERSA 510", type: "product", unit: "mt", groupId: 1, categoryIds: [1], salePrice: 5.96, cost: 3.1, warehouses: { antrepo: 50, depo: 18 }, active: true },
    { id: 2, name: "Folyo Satin İnci", code: "11011", sku: "ERSA 011", type: "product", unit: "mt", groupId: 1, categoryIds: [1], salePrice: 4.26, cost: 2.65, warehouses: { antrepo: 30, depo: 0 }, active: true },
    { id: 3, name: "HG Antrasit", code: "11204", sku: "ERSA 204", type: "product", unit: "mt", groupId: 2, categoryIds: [2], salePrice: 2.8, cost: 1.7, warehouses: { antrepo: 104, depo: 1 }, active: true },
    { id: 4, name: "Satış danışmanlığı", code: "SRV-001", sku: "", type: "service", unit: "xidmət", groupId: null, categoryIds: [], salePrice: 120, cost: 0, warehouses: { antrepo: 0, depo: 0 }, active: true }
  ],
  productGroups: [
    { id: 1, name: "Parlaq rənglər", parentId: null },
    { id: 2, name: "Mat rənglər", parentId: null }
  ],
  categories: [
    { id: 1, name: "PVC folyo" },
    { id: 2, name: "HG panel" }
  ],
  stores: defaultStores,
  counterparties: [
    { id: 1, kind: "customer", name: "ABANOZ", phone: "", email: "", address: "İstanbul", balance: 0, createdAt: "2026-05-13", owner: "Arif Mahmud" },
    { id: 2, kind: "customer", name: "Global Design", phone: "", email: "", address: "Bursa", balance: 0, createdAt: "2026-05-17", owner: "Arif Mahmud" },
    { id: 3, kind: "supplier", name: "SHANGHAI XIAOU INDUSTRY CO., LTD", phone: "", email: "", address: "CHINA", balance: 0, createdAt: "2025-01-20", owner: "Arif Mahmud" },
    { id: 4, kind: "supplier", name: "ORCHARD DECORATIVE MATERIALS (CHINA) CO., LTD.", phone: "", email: "", address: "CHINA", balance: 0, createdAt: "2025-03-12", owner: "Arif Mahmud" }
  ],
  customerPrices: [],
  documents: [],
  trash: [],
  authUsers: structuredClone(defaultAuthUsers),
  authSessions: [],
  passwordResetTokens: [],
  companySettings: defaultCompanySettings,
  stockContainers: [],
  stockPallets: [],
  stockRolls: [],
  stockReservations: [],
  stockMovements: [],
  landedCostAdjustments: [],
  onlineCollections: {
    posProviders: ["PARAM POS", "Banka POSları", "Tami", "PayNKolay", "AkÖde", "Iyzico", "Moka", "Sipay", "QNBPay"],
    posTerminals: ["130403", "130404"],
    posCommissions: [
      { bank: "Axess", rates: [3.29, 6.69, 8.5, 10.29, 12.02, 13.74, 15.45, 17.14, 19.03, 20.97, 22.86, 24.75, 0, 0, 0, 0, 0, 0] },
      { bank: "bonus", rates: [3.29, 6.5, 8.35, 10.2, 12.05, 13.9, 15.8, 17.64, 19.49, 21.39, 23.23, 25.08, 0, 0, 0, 0, 0, 0] },
      { bank: "QNB", rates: [3.29, 5.77, 7.66, 9.54, 11.42, 13.31, 15.25, 17.14, 19.03, 20.97, 22.86, 24.75, 0, 0, 0, 0, 0, 0] },
      { bank: "bankKart", rates: [3.29, 5.71, 7.56, 9.44, 11.3, 13.22, 15.09, 17.01, 18.83, 20.39, 22.41, 24.43, 0, 0, 0, 0, 0, 0] },
      { bank: "maximum", rates: [3.29, 5.77, 7.66, 9.54, 11.42, 13.31, 15.25, 17.14, 19.03, 20.97, 22.86, 24.75, 0, 0, 0, 0, 0, 0] },
      { bank: "Paraf", rates: [3.29, 5.79, 7.6, 9.37, 11.12, 12.83, 14.54, 16.17, 17.78, 19.39, 20.92, 22.41, 0, 0, 0, 0, 0, 0] },
      { bank: "KuveytTürk", rates: [3.29, 6.99, 8.78, 10.53, 12.25, 13.94, 15.63, 17.25, 18.83, 20.42, 21.94, 23.41, 0, 0, 0, 0, 0, 0] },
      { bank: "WORLD", rates: [3.29, 5.77, 7.66, 9.54, 11.42, 13.31, 15.25, 17.14, 19.03, 20.97, 22.86, 24.75, 0, 0, 0, 0, 0, 0] },
      { bank: "Troy / AMEX", rates: [3.29, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }
    ],
    collections: [
      { id: "THS-1029", customer: "ABANOZ", document: "Satış #2332", amount: 6123.04, status: "Ödəndi", channel: "Link", pos: "PaynKolay Akbank POS", created: "2026-05-21T09:12:00+03:00", paidAt: "2026-05-21T09:18:00+03:00" },
      { id: "THS-1028", customer: "Global Design", document: "Satış #2348", amount: 2377.08, status: "Açıldı", channel: "SMS", pos: "Param Garanti POS", created: "2026-05-20T17:40:00+03:00" }
    ],
    binRules: [
      { prefix: "454360", bank: "Akbank", brand: "Visa", cardType: "Kredit", country: "TR", preferredPos: "paynkolay-akbank" },
      { prefix: "552879", bank: "Garanti BBVA", brand: "Mastercard", cardType: "Kredit", country: "TR", preferredPos: "param-garanti" },
      { prefix: "416973", bank: "Kapital Bank", brand: "Visa", cardType: "Kredit", country: "AZ", preferredPos: "paynkolay-akbank" }
    ]
  }
};

seedDb.products = [];
seedDb.productGroups = [];
seedDb.categories = [];
seedDb.counterparties = [];
seedDb.documents = [];
seedDb.onlineCollections.collections = [];

function normalizeSalesRepresentativeName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  const lookup = name.toLocaleLowerCase("tr");
  if (lookup.includes("serkan")) return "Serkan Şeremet";
  if (lookup.includes("mustafa")) return "Mustafa Yazman";
  return name;
}

function isUlkuAltunUser(user) {
  return String(user?.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim() === "ulku altun";
}

function salesRepresentativeArchiveFolder(value) {
  const normalized = normalizeSalesRepresentativeName(value).toLocaleLowerCase("tr");
  if (normalized.includes("serkan")) return "Serkan";
  if (normalized.includes("mustafa")) return "Mustafa";
  return safeWindowsPathSegment(value);
}

function normalizedCustomerKey(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLocaleUpperCase("tr")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]+/g, " ").trim();
}

function exportCustomerFolder(value) {
  const key = normalizedCustomerKey(value);
  if (key.includes("RADIL EMIN")) return "ENDECOR";
  if (key.includes("HERIVA KITCHEN")) return "HERIVA KITCHEN";
  if (key.includes("MDOOR KAPAK")) return "MADOR KAPAK";
  if (key.includes("DIKEY")) return "OSCAR COMPANY";
  if (key.includes("SALEH BELED HABANA")) return "HABAN";
  if (key.includes("OZKAN COMPANY")) return "OZKAN KAPAK COMPANY";
  return safeWindowsPathSegment(value);
}

function findOrderCustomerByName(customers, value) {
  const requested = String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
  if (!requested) return undefined;
  const exact = (customers ?? []).find(
    (customer) => String(customer?.name ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr") === requested,
  );
  if (exact) return exact;
  const prefixMatches = (customers ?? []).filter((customer) => {
    const candidate = String(customer?.name ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
    return candidate.startsWith(`${requested} `) || requested.startsWith(`${candidate} `);
  });
  return prefixMatches.length === 1 ? prefixMatches[0] : undefined;
}

function normalizeUsername(value) {
  return String(value ?? "")
    .trim()
    .replace(/^@+/, "")
    .replace(/ğ/gi, "g")
    .replace(/ü/gi, "u")
    .replace(/ş/gi, "s")
    .replace(/[ıİ]/g, "i")
    .replace(/ö/gi, "o")
    .replace(/ç/gi, "c")
    .replace(/ə/gi, "e")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/[._-]{2,}/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 32);
}

function allocateUniqueUsername(user, usedUsernames) {
  const existing = normalizeUsername(user?.username);
  if (existing && existing.length >= 2 && !usedUsernames.has(existing)) {
    usedUsernames.add(existing);
    return existing;
  }
  const nameParts = String(user?.name ?? "")
    .trim()
    .split(/\s+/)
    .map((part) => normalizeUsername(part))
    .filter(Boolean);
  const firstPart = nameParts[0] || "";
  const fullJoined = nameParts.join(".");
  const emailPart = normalizeUsername(String(user?.email ?? "").split("@")[0] || "");
  const idPart = normalizeUsername(user?.id);
  const candidates = [
    firstPart,
    fullJoined,
    nameParts.join(""),
    emailPart,
    idPart,
  ].filter((c) => c.length >= 2);
  for (const candidate of candidates) {
    if (!usedUsernames.has(candidate)) {
      usedUsernames.add(candidate);
      return candidate;
    }
  }
  const base = candidates[0] || "user";
  let suffix = 2;
  while (usedUsernames.has(`${base}${suffix}`)) {
    suffix += 1;
  }
  const allocated = `${base}${suffix}`;
  usedUsernames.add(allocated);
  return allocated;
}

function normalizeDb(db) {
  db.companySettings = {
    ...defaultCompanySettings,
    ...(db.companySettings ?? {}),
    printSettings: {
      ...defaultPrintSettings,
      ...(db.companySettings?.printSettings ?? {}),
      forms: Object.fromEntries(
        Object.entries(defaultPrintSettings.forms).map(([key, form]) => [
          key,
          {
            ...form,
            ...(db.companySettings?.printSettings?.forms?.[key] ?? {}),
            xmlTemplate: db.companySettings?.printSettings?.forms?.[key]?.xmlTemplate?.trim() || form.xmlTemplate,
          },
        ])
      ),
    },
    exchangeSettings: {
      ...defaultCompanySettings.exchangeSettings,
      ...(db.companySettings?.exchangeSettings ?? {}),
      manualRates: {
        ...defaultCompanySettings.exchangeSettings.manualRates,
        ...(db.companySettings?.exchangeSettings?.manualRates ?? {}),
      },
      symbols: Array.isArray(db.companySettings?.exchangeSettings?.symbols)
        ? db.companySettings.exchangeSettings.symbols
        : defaultCompanySettings.exchangeSettings.symbols,
    },
    profile: {
      ...defaultCompanySettings.profile,
      ...(db.companySettings?.profile ?? {}),
    },
  };
  // Existing installations were created before this policy was exposed in
  // settings.  Keep stock migration uninterrupted for that one-time upgrade;
  // from then on the user-controlled allowNegativeStock value is preserved.
  if (db.companySettings.negativeStockPolicyInitialized !== true) {
    db.companySettings.allowNegativeStock = true;
    db.companySettings.negativeStockPolicyInitialized = true;
  }
  if (db.companySettings.printSettings.companyName === "AriX") {
    db.companySettings.printSettings.companyName = defaultPrintSettings.companyName;
  }
  if (["", "Sənəd sistemi"].includes(db.companySettings.printSettings.brandSubtitle ?? "")) {
    db.companySettings.printSettings.brandSubtitle = defaultPrintSettings.brandSubtitle;
  }
  normalizeEDocumentStore(db);
  normalizeAccountingStore(db);
  db.stockContainers ??= [];
  db.stockPallets ??= [];
  db.stockRolls ??= [];
  db.stockReservations ??= [];
  db.stockMovements ??= [];
  db.landedCostAdjustments ??= [];
  db.orderBoard = Array.isArray(db.orderBoard) ? db.orderBoard : [];
  db.orderNumberCounters = db.orderNumberCounters && typeof db.orderNumberCounters === "object" && !Array.isArray(db.orderNumberCounters)
    ? db.orderNumberCounters
    : {};
  db.deliveryWaiting = Array.isArray(db.deliveryWaiting) ? db.deliveryWaiting : [];
  db.orderCatalog = Array.isArray(db.orderCatalog) && db.orderCatalog.length ? db.orderCatalog : structuredClone(defaultOrderCatalog);
  db.orderAliases = Array.isArray(db.orderAliases) && db.orderAliases.length ? db.orderAliases : structuredClone(defaultOrderAliases);
  db.orderCustomers = Array.isArray(db.orderCustomers) ? db.orderCustomers : [];
  db.orderDays = Array.isArray(db.orderDays) ? db.orderDays : [];
  db.orderTrash = Array.isArray(db.orderTrash) ? db.orderTrash : [];
  db.orderStockMovements = Array.isArray(db.orderStockMovements) ? db.orderStockMovements : [];
  db.orderApprovalPrints = Array.isArray(db.orderApprovalPrints) ? db.orderApprovalPrints : [];
  db.orderOffers = Array.isArray(db.orderOffers) ? db.orderOffers : [];
  db.pushSubscriptions = Array.isArray(db.pushSubscriptions) ? db.pushSubscriptions : [];
  for (const customer of db.orderCustomers) {
    customer.salesRepresentative = normalizeSalesRepresentativeName(customer.salesRepresentative);
    customer.salesRepresentativeUserId = String(customer.salesRepresentativeUserId ?? "").trim();
    if (customer.customerType === "foreign") {
      customer.salesRepresentative = "Ekrem Tiryaki";
      customer.salesRepresentativeUserId = "";
      customer.folderName = exportCustomerFolder(customer.name);
    }
    if (customer.customerType === "foreign" && customer.priceLists && typeof customer.priceLists === "object") {
      const depot = customer.priceLists.DEPO ?? customer.prices ?? {};
      const antrepo = customer.priceLists.ANTREPO ?? {};
      const transit = customer.priceLists.TRANSIT ?? {};
      const combined = customer.priceLists.ANTREPO_TRANSIT ?? { ...transit, ...antrepo };
      customer.priceLists = { DEPO: depot, ANTREPO_TRANSIT: combined };
      customer.prices = depot;
    }
  }
  for (const order of db.orderBoard) {
    compactUnchangedAutomaticRollovers(order);
    if (Array.isArray(order.items)) {
      order.items = order.items.map((item) => ({ ...item, ...normalizeOrderCutAllowance(item) }));
    }
    if (!order.businessDate) {
      const createdAt = new Date(order.createdAt || Date.now());
      order.businessDate = Number.isNaN(createdAt.getTime()) ? orderDayKey() : orderDayKey(createdAt);
    }
    if (order.approvalForm) {
      order.approvalForm.salesRepresentative = normalizeSalesRepresentativeName(order.approvalForm.salesRepresentative);
      order.approvalForm.salesRepresentativeUserId = String(order.approvalForm.salesRepresentativeUserId ?? "").trim();
      delete order.approvalForm.priceFactor;
    }
  }
  for (const parent of db.orderBoard) {
    const children = db.orderBoard.filter((item) => String(item.parentOrderId || "") === String(parent.id));
    if (children.length && (!parent.items || parent.items.length === 0)) {
      parent.status = "fulfilled";
      for (const child of children) {
        if (child.status === "preparing" && child.items?.every((item) => Number(item.preparedQuantity) > 0)) child.status = "ready";
      }
    }
  }
  db.customerPrices ??= [];
  db.trash = Array.isArray(db.trash) ? db.trash : [];
  db.authUsers = Array.isArray(db.authUsers) && db.authUsers.length
    ? db.authUsers.map((user) => ({ ...user, active: user.inviteCodeHash ? user.active === true : user.active !== false, companyId: user.companyId || "ersa-folyo", googleSubject: user.googleSubject || null }))
    : structuredClone(defaultAuthUsers);
  const usedUsernames = new Set();
  for (const user of db.authUsers) {
    user.username = allocateUniqueUsername(user, usedUsernames);
  }
  db.passwordResetTokens = Array.isArray(db.passwordResetTokens) ? db.passwordResetTokens.slice(-200) : [];
  for (const order of db.orderBoard) {
    const creatorName = normalizeSalesRepresentativeName(order.createdBy || "");
    const matchingUsers = db.authUsers.filter((user) => normalizeSalesRepresentativeName(user.name || "") === creatorName);
    if (creatorName && matchingUsers.length === 1 && !db.authUsers.some((user) => String(user.id) === String(order.createdByUserId || ""))) {
      order.createdByUserId = matchingUsers[0].id;
    }
  }
  db.permissionMigrations ??= {};
  if (!db.permissionMigrations.notificationPreferencesSeparated) {
    for (const user of db.authUsers) {
      const preferenceEvents = user.notificationPreferences?.events || {};
      const permissionEvents = user.notificationPermissions?.events;
      if (permissionEvents && JSON.stringify(permissionEvents) === JSON.stringify(preferenceEvents)) {
        user.notificationPermissions = { events: {} };
      }
    }
    db.permissionMigrations.notificationPreferencesSeparated = new Date().toISOString();
  }
  if (!db.permissionMigrations.salesApprovalSeparated) {
    const affectedUserIds = new Set();
    for (const user of db.authUsers) {
      if (!["satış", "satis", "sales"].includes(normalizedRole(user.role))) continue;
      if (!Array.isArray(user.permissions) || !user.permissions.includes("order_forms.approve")) continue;
      user.permissions = user.permissions.filter((permission) => permission !== "order_forms.approve");
      affectedUserIds.add(String(user.id));
    }
    if (affectedUserIds.size) {
      db.authSessions = (Array.isArray(db.authSessions) ? db.authSessions : [])
        .filter((session) => !affectedUserIds.has(String(session.userId)));
    }
    db.permissionMigrations.salesApprovalSeparated = new Date().toISOString();
  }
  if (!db.permissionMigrations.salesManagerApprovalRestored) {
    const affectedUserIds = new Set();
    for (const user of db.authUsers) {
      if (normalizedRole(user.role) !== "satış rəhbəri") continue;
      user.permissions = [...new Set([...(Array.isArray(user.permissions) ? user.permissions : ROLE_PERMISSIONS["satış rəhbəri"]), "order_forms.approve"])];
      affectedUserIds.add(String(user.id));
    }
    if (affectedUserIds.size) {
      db.authSessions = (Array.isArray(db.authSessions) ? db.authSessions : [])
        .filter((session) => !affectedUserIds.has(String(session.userId)));
    }
    db.permissionMigrations.salesManagerApprovalRestored = new Date().toISOString();
  }
  if (!db.permissionMigrations.salesOwnOrderApproval) {
    for (const user of db.authUsers) {
      if (!['satış', 'satis', 'sales'].includes(normalizedRole(user.role))) continue;
      user.permissions = [...new Set([...(Array.isArray(user.permissions) ? user.permissions : ROLE_PERMISSIONS['satış']), 'orders.approve'])];
    }
    db.permissionMigrations.salesOwnOrderApproval = new Date().toISOString();
  }
  if (!db.permissionMigrations.ekremExportFormManagement) {
    for (const user of db.authUsers) {
      if (normalizeSalesRepresentativeName(user.name || "") !== normalizeSalesRepresentativeName("Ekrem Tiryaki")) continue;
      user.permissions = [...new Set([...(Array.isArray(user.permissions) ? user.permissions : []), "order_forms.view", "order_forms.export_manage"])];
    }
    db.permissionMigrations.ekremExportFormManagement = new Date().toISOString();
  }
  if (!db.permissionMigrations.readyOrderMergeSeparated) {
    for (const user of db.authUsers) {
      if (!Array.isArray(user.permissions) || !user.permissions.includes("orders.edit")) continue;
      user.permissions = [...new Set([...user.permissions, "orders.merge_ready"])];
    }
    db.permissionMigrations.readyOrderMergeSeparated = new Date().toISOString();
  }
  db.authSessions = (Array.isArray(db.authSessions) ? db.authSessions : [])
    .filter((session) => new Date(session.expiresAt).getTime() > Date.now());
  db.companyJoinCode = String(db.companyJoinCode || COMPANY_JOIN_CODE || createInviteCode()).trim().toUpperCase();
  db.productPriceHistory ??= [];
  db.purchaseLots ??= [];
  db.depotLots ??= [];
  db.lotCostEvents ??= [];
  db.lotRecalculations ??= [];
  db.onlineCollections = {
    posProviders: [],
    posTerminals: [],
    posCommissions: [],
    collections: [],
    binRules: [],
    providerConnections: [],
    ...(db.onlineCollections ?? {}),
  };
  db.onlineCollections.providerConnections = normalizeProviderConnections(db.onlineCollections.providerConnections);
  db.externalPayments = Array.isArray(db.externalPayments) ? db.externalPayments : [];
  normalizeReconciliationStore(db);
  db.stores = Array.isArray(db.stores) && db.stores.length
    ? db.stores.map((store, index) => ({
        id: Number(store.id) || index + 1,
        key: String(store.key || `store-${Number(store.id) || index + 1}`),
        name: String(store.name || `Mağaza ${index + 1}`),
        type: String(store.type || "Mağaza"),
        isBonded: String(store.key ?? "").toLocaleLowerCase() === "antrepo"
          || (typeof store.isBonded === "boolean"
            ? store.isBonded
            : String(store.type ?? "").toLowerCase().includes("antrepo") || String(store.name ?? "").toLowerCase().includes("antrepo")),
        status: store.status === "inactive" ? "inactive" : "active",
        createdAt: store.createdAt || new Date().toISOString(),
      }))
    : structuredClone(defaultStores);
  db.products = (db.products ?? []).map((product) => ({
    ...product,
    storePrices: Object.fromEntries(
      db.stores.map((store) => [store.name, Number(product.storePrices?.[store.name] ?? product.salePrice ?? 0)])
    ),
  }));
  return db;
}

async function ensureDb() {
  return stateStore.initialize(seedDb, normalizeDb);
}

async function readDb() {
  return stateStore.read({ clone: databaseReadContext.getStore()?.clone !== false });
}

async function writeDb(db) {
  return stateStore.write(db);
}

async function sendDailyPushNotification(current, message) {
  if (VAPID_PUBLIC_KEY) stageDailyPush(current, message);
}

async function deliverDailyPushJob(job, latest) {
  if (!VAPID_PUBLIC_KEY || !latest) throw new Error("Daily push not ready");
  const user = latest.authUsers?.find((u) => String(u.id) === String(job.message.recipientUserId));
  if (!user || user.active === false || !allowsDailyNotice(latest, user.id, job.message)) return;
  const liveEndpoints = new Set((latest.pushSubscriptions || []).filter((s) => String(s.userId) === String(user.id)).map((s) => s.endpoint));
  const { title, body, type = "daily", url = "/", relatedId = "" } = job.message;
  const results = await Promise.allSettled(job.subscriptions.filter((s) => liveEndpoints.has(s.endpoint)).map(async (item) => {
    try {
      await webPush.sendNotification(item.subscription, JSON.stringify({ title, body, type, url, relatedId }), { TTL: 86_400, urgency: "high", timeout: 5000 });
    } catch (error) {
      if (![404, 410].includes(error?.statusCode)) throw error;
    }
  }));
  if (results.some((r) => r.status === "rejected")) throw new Error("Daily push temporarily unavailable");
}

function deferDailyInvoicePush(store, current, message) {
  const staged = { pushSubscriptions: current.pushSubscriptions };
  if (VAPID_PUBLIC_KEY) stageDailyPush(staged, message);
  if (staged.__dailyPushJobs?.length) store.enqueuePush(staged.__dailyPushJobs);
}

function renameAzartCustomer(snapshot, oldName, newName) {
  if (!snapshot || typeof oldName !== "string" || typeof newName !== "string") throw new Error("Müştəri adı düzgün deyil.");
  const key = (name) => String(name ?? "").trim().normalize("NFC").toLocaleLowerCase("az-AZ");
  const target = newName.trim().normalize("NFC");
  const from = key(oldName);
  const to = key(target);
  if (!from || !to || from === to || target.length > 200) throw new Error("Yeni müştəri adı düzgün deyil.");
  const list = snapshot.customerList || [];
  const invoices = snapshot.invoices || [];
  const entries = snapshot.state?.entries || [];
  const maps = [snapshot.customerDebts || {}, snapshot.pastMonthUninvoiced || {}];
  const known = [...list, ...maps.flatMap(Object.keys), ...invoices.map((i) => i.customer), ...entries.map((e) => e.counterparty)];
  if (!known.some((name) => key(name) === from)) throw new Error("Müştəri tapılmadı.");
  if (known.some((name) => key(name) === to)) throw new Error("Bu adda müştəri və ya əməliyyat artıq mövcuddur.");
  if (maps.some((map) => Object.keys(map).filter((name) => key(name) === from).length > 1)) throw new Error("Bu müştəri üçün birdən çox qalıq var.");
  const move = (map) => Object.fromEntries(Object.entries(map).map(([name, value]) => [key(name) === from ? target : name, value]));
  [snapshot.customerDebts, snapshot.pastMonthUninvoiced] = maps.map(move);
  snapshot.customerList = [...new Set([...list.filter((name) => key(name) !== from), target])];
  snapshot.invoices = invoices.map((invoice) => key(invoice.customer) !== from ? invoice : {
    ...invoice, customer: target,
    ...(invoice.status !== "draft" ? { documentCustomer: invoice.documentCustomer || invoice.customer } : {}),
  });
  if (snapshot.state) snapshot.state.entries = entries.map((entry) => key(entry.counterparty) === from ? { ...entry, counterparty: target } : entry);
}

// Serialize code allocation across the company stores in this API process.
let dailyJoinCodeQueue = Promise.resolve();

function withDailyJoinCodeLock(task) {
  const pending = dailyJoinCodeQueue.then(task);
  dailyJoinCodeQueue = pending.catch(() => {});
  return pending;
}

async function readDailyJoinCodeStores() {
  return Promise.all(DAILY_COMPANY_IDS.map(async (companyId) => {
    const store = getDailyStateStore(companyId);
    const db = await store.read();
    return { companyId, store, db, code: String(db.companyJoinCode || "").trim().toUpperCase() };
  }));
}

async function findDailyJoinCodeCompany(code) {
  if (!code) return null;
  const matches = (await readDailyJoinCodeStores()).filter((item) => item.code === code);
  return matches.length === 1 ? matches[0] : null;
}

async function saveDailyJoinCode(store, actor, requestedCode, onlyIfMissing = false) {
  return withDailyJoinCodeLock(async () => {
    const current = await store.read();
    if (onlyIfMissing && current.companyJoinCode) return current.companyJoinCode;
    const reserved = new Set((await readDailyJoinCodeStores())
      .filter((item) => item.store !== store).map((item) => item.code));
    let code = requestedCode;
    if (code && reserved.has(code)) return null;
    if (!code) {
      do { code = createInviteCode(); } while (reserved.has(code));
    }
    current.companyJoinCode = code;
    current.audit.push({ id: randomUUID(), action: onlyIfMissing ? "daily_join_code_created" : "daily_join_code_changed", at: new Date().toISOString(), by: actor.name, target: "AriX Daily" });
    await store.write(normalizeDailyDb(current));
    return code;
  });
}

async function handleDaily(req, res, parts = []) {
  const resource = parts[0] || "snapshot";
  const notificationStore = req.dailyStore || getDailyStateStore(req.authUser?.activeCompanyId || req.authUser?.companyId);
  const current = await notificationStore.read({ clone: !(["GET", "HEAD"].includes(req.method) && ["snapshot", "notifications", "entry-change-requests", "events", "push-config", "image"].includes(resource)) });
  const actor = req.authUser;
  const notificationCompanyId = req.dailyCompanyId || actor?.activeCompanyId || actor?.companyId || "azartmembran";
  const store = withAzartNotifications({ store: notificationStore, current, companyId: notificationCompanyId, enableSparexpert: true, actor,
    hasPermission: hasDailyPermission,
    sendPush: (next, message) => deferDailyInvoicePush(notificationStore, next, message),
    onPushError: (error) => console.error("[daily notification push]", error?.message),
  });

  if (resource === "categories" && req.method === "POST" && notificationCompanyId === "sparexpert") {
    if (!hasDailyPermission(actor, "daily.directories.manage")) return send(res, 403, { error: "Kateqoriya əlavə etmək icazəniz yoxdur." });
    const body = await parseBody(req);
    const action = body?.action ?? "add";
    const category = typeof body?.category === "string" ? body.category.trim().normalize("NFC") : "";
    const previous = typeof body?.previous === "string" ? body.previous.trim().normalize("NFC") : "";
    const key = (name) => name.normalize("NFC").toLocaleLowerCase("az-AZ");
    if (!["add", "rename", "delete"].includes(action) || (action !== "delete" && (!category || category.length > 120)) || (action !== "add" && !previous)) return send(res, 400, { error: "Kateqoriya məlumatı düzgün deyil." });
    const reserved = (name) => /^y\s*\.\s*ödəniş(?:\s*\([a-z]+\))?$/iu.test(name);
    if (reserved(previous) || reserved(category)) return send(res, 400, { error: "Yatırımçı ödənişi sistem kateqoriyasıdır." });
    if (!current.snapshot) return send(res, 409, { error: "Gündəlik məlumatı hazır deyil." });
    const categories = current.snapshot.categoryList || [];
    const index = categories.findIndex((item) => key(item) === key(previous));
    if (action !== "add" && index < 0) return send(res, 404, { error: "Kateqoriya tapılmadı." });
    if (action !== "delete" && categories.some((item, i) => i !== index && key(item) === key(category))) return send(res, 409, { error: "Bu kateqoriya artıq mövcuddur." });
    {
      current.snapshot.categoryList = action === "add" ? [...categories, category] : action === "delete" ? categories.filter((_, i) => i !== index) : categories.map((item, i) => i === index ? category : item);
      current.snapshotRevision += 1;
      current.updatedAt = new Date().toISOString();
      current.updatedBy = actor.name;
      await store.write(normalizeDailyDb(current));
      broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: actor.name });
    }
    return send(res, 200, { data: current.snapshot, revision: current.snapshotRevision });
  }

  if (resource === "customers" && req.method === "POST" && notificationCompanyId === "sparexpert") {
    if (!hasDailyPermission(actor, "daily.directories.manage") && !hasDailyPermission(actor, "daily.entries.edit") && !hasDailyPermission(actor, "daily.entries.create")) {
      return send(res, 403, { error: "M??t?ri bazas?n? d?yi?m?k icaz?niz yoxdur." });
    }
    const body = await parseBody(req);
    const action = body?.action ?? "add";
    const customer = typeof body?.customer === "string" ? body.category?.trim?.() || body.customer.trim().normalize("NFC") : "";
    const previous = typeof body?.previous === "string" ? body.previous.trim().normalize("NFC") : "";
    const hasInitialDebt = body?.initialDebt !== undefined && body?.initialDebt !== null && Number.isFinite(Number(body.initialDebt));
    const initialDebt = hasInitialDebt ? Number(body.initialDebt) : 0;
    const partyKey = (name) => String(name || "").trim().normalize("NFC").replace(/^([t?y])\s*\.\s*/iu, (_, p) => `${p.toLocaleUpperCase("az-AZ")}. `).toLocaleLowerCase("az-AZ").replace(/\s+/g, "");
    if (!["add", "rename", "delete"].includes(action) || (action !== "delete" && (!customer || customer.length > 160)) || (action !== "add" && !previous)) {
      return send(res, 400, { error: "?laq? m?lumat? d?zg?n deyil." });
    }
    if (!current.snapshot) return send(res, 409, { error: "G?nd?lik m?lumat? haz?r deyil." });
    const customers = Array.isArray(current.snapshot.customerList) ? current.snapshot.customerList : [];
    const debts = { ...(current.snapshot.customerDebts || {}) };
    const pastMonth = { ...(current.snapshot.pastMonthUninvoiced || {}) };

    if (action === "add") {
      const targetKey = partyKey(customer);
      const existingIdx = customers.findIndex((item) => partyKey(item) === targetKey);
      current.snapshot.customerList = existingIdx >= 0
        ? customers.map((item, i) => (i === existingIdx ? customer : item))
        : [customer, ...customers];
      if (hasInitialDebt) {
        for (const k of Object.keys(debts)) {
          if (partyKey(k) === targetKey && k !== customer) delete debts[k];
        }
        debts[customer] = initialDebt;
        current.snapshot.customerDebts = debts;
      }
    } else if (action === "rename") {
      const prevKey = partyKey(previous);
      const found = customers.some((item) => partyKey(item) === prevKey);
      current.snapshot.customerList = found
        ? customers.map((item) => (partyKey(item) === prevKey ? customer : item))
        : [customer, ...customers];
      for (const k of Object.keys(debts)) {
        if (partyKey(k) === prevKey) {
          const val = debts[k];
          delete debts[k];
          debts[customer] = val;
        }
      }
      if (hasInitialDebt) debts[customer] = initialDebt;
      current.snapshot.customerDebts = debts;
      for (const k of Object.keys(pastMonth)) {
        if (partyKey(k) === prevKey) {
          const val = pastMonth[k];
          delete pastMonth[k];
          pastMonth[customer] = val;
        }
      }
      current.snapshot.pastMonthUninvoiced = pastMonth;
      if (Array.isArray(current.snapshot.state?.entries)) {
        current.snapshot.state.entries = current.snapshot.state.entries.map((e) =>
          e?.counterparty && partyKey(e.counterparty) === prevKey ? { ...e, counterparty: customer } : e
        );
      }
      if (Array.isArray(current.snapshot.invoices)) {
        current.snapshot.invoices = current.snapshot.invoices.map((inv) =>
          inv?.customer && partyKey(inv.customer) === prevKey ? { ...inv, customer } : inv
        );
      }
    } else if (action === "delete") {
      const targetKey = partyKey(previous || customer);
      current.snapshot.customerList = customers.filter((item) => partyKey(item) !== targetKey);
      for (const k of Object.keys(debts)) {
        if (partyKey(k) === targetKey) delete debts[k];
      }
      current.snapshot.customerDebts = debts;
      for (const k of Object.keys(pastMonth)) {
        if (partyKey(k) === targetKey) delete pastMonth[k];
      }
      current.snapshot.pastMonthUninvoiced = pastMonth;
    }

    current.snapshotRevision += 1;
    current.updatedAt = new Date().toISOString();
    current.updatedBy = actor.name;
    await store.write(normalizeDailyDb(current));
    broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: actor.name });
    return send(res, 200, { data: current.snapshot, revision: current.snapshotRevision });
  }

  if (resource === "entry-approval-settings" && req.method === "PATCH" && notificationCompanyId === "sparexpert") {
    if (!hasDailyPermission(actor, "daily.settings.manage")) return send(res, 403, { error: "Tənzimləmələri dəyişmək icazəniz yoxdur." });
    const { key, enabled } = await parseBody(req) || {};
    if (!["requireBackdatedApproval", "requireEntryEditApproval", "requireEntryDeleteApproval"].includes(key) || typeof enabled !== "boolean") return send(res, 400, { error: "Təsdiq seçimi düzgün deyil." });
    if (!current.snapshot) return send(res, 409, { error: "Gündəlik məlumatı hazır deyil." });
    current.snapshot.rules = { ...current.snapshot.rules, [key]: enabled };
    current.snapshotRevision += 1;
    current.updatedAt = new Date().toISOString();
    current.updatedBy = actor.name;
    await store.write(normalizeDailyDb(current));
    broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: actor.name });
    return send(res, 200, { data: current.snapshot, revision: current.snapshotRevision });
  }

  if (resource === "push-config" && req.method === "GET") {
    return send(res, 200, { data: { publicKey: VAPID_PUBLIC_KEY } });
  }

  if (resource === "push-subscriptions" && req.method === "POST") {
    const body = await parseBody(req);
    const endpoint = String(body.subscription?.endpoint || "").trim();
    if (!endpoint || !body.subscription?.keys) return send(res, 400, { error: "Bildiriş abonəliyi keçərsizdir." });
    current.pushSubscriptions ??= [];
    const existing = current.pushSubscriptions.find((item) => item.endpoint === endpoint);
    if (existing) {
      existing.userId = actor.id;
      existing.subscription = body.subscription;
      existing.lastRegisteredAt = new Date().toISOString();
    } else {
      current.pushSubscriptions.push({
        id: randomUUID(),
        endpoint,
        userId: actor.id,
        subscription: body.subscription,
        createdAt: new Date().toISOString(),
      });
    }
    await store.write(normalizeDailyDb(current));
    return send(res, 201, { data: { enabled: true } });
  }

  if (resource === "push-test" && req.method === "POST") {
    const subscriptions = (current.pushSubscriptions || []).filter((item) => String(item.userId) === String(actor.id));
    let delivered = 0;
    for (const item of subscriptions) {
      try {
        await webPush.sendNotification(item.subscription, JSON.stringify({
          title: "AriX Daily bildiriş testi",
          body: "Bu cihaz bildiriş almağa hazırdır.",
          type: "test",
          url: "/",
        }), { TTL: 86_400, urgency: "high", timeout: 5000 });
        item.lastSuccessAt = new Date().toISOString();
        delete item.lastError;
        delete item.lastErrorAt;
        delivered += 1;
      } catch (error) {
        item.lastError = `${error?.statusCode || "push"}: ${error?.message || "Bildiriş göndərilə bilmədi"}`.slice(0, 300);
        item.lastErrorAt = new Date().toISOString();
        if ([404, 410].includes(error?.statusCode)) {
          current.pushSubscriptions = current.pushSubscriptions.filter((entry) => entry.endpoint !== item.endpoint);
        }
      }
    }
    await store.write(normalizeDailyDb(current));
    return send(res, 200, { data: { delivered } });
  }

  if (resource === "management") {
    const canManageUsers = hasDailyPermission(actor, "daily.users.manage");
    const canManageNotifications = hasDailyPermission(actor, "daily.notifications.manage");
    const canViewAudit = hasDailyPermission(actor, "daily.audit.view");
    if (!canManageUsers && !canManageNotifications && !canViewAudit) return send(res, 403, { error: "İdarəetmə panelini açmaq icazəniz yoxdur." });
    if (req.method !== "GET") return notFound(res);
    if (canManageUsers && !current.companyJoinCode) {
      current.companyJoinCode = await saveDailyJoinCode(store, actor, null, true);
    }
    return send(res, 200, { data: {
      users: canManageUsers
        ? current.authUsers.map((user) => ({ id: user.id, name: user.name, email: user.email || "", role: user.role, active: user.active !== false, joinPending: user.joinPending === true, permissions: effectiveDailyPermissions(user), lastLoginAt: user.lastLoginAt || null, createdAt: user.createdAt || null, passwordEnabled: Boolean(user.passwordHash) }))
        : current.authUsers.filter((user) => user.active !== false).map((user) => ({ id: user.id, name: user.name, email: user.email || "", role: user.role, active: true, joinPending: false, permissions: [], lastLoginAt: null, createdAt: null, passwordEnabled: false })),
      permissionCatalog: DAILY_PERMISSION_CATALOG,
      roleDefaults: DAILY_ROLE_PERMISSIONS,
      companyJoinCode: canManageUsers ? current.companyJoinCode : "",
      accessRequests: canManageUsers
        ? current.authUsers.filter((user) => user.joinPending === true).map((user) => ({ id: user.id, name: user.name, email: user.email || "", createdAt: user.createdAt || null }))
        : [],
      notifications: canManageNotifications ? current.notifications.slice().reverse().slice(0, 200) : [],
      audit: canViewAudit ? current.audit.slice().reverse() : [],
    } });
  }

  if (resource === "users") {
    if (!hasDailyPermission(actor, "daily.users.manage")) return send(res, 403, { error: "İstifadəçiləri idarə etmək icazəniz yoxdur." });
    const targetId = parts[1] || "";
    if (req.method === "POST" && !targetId) {
      const body = await parseBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLocaleLowerCase("en-US");
      const role = String(body.role || "Müşahidəçi").trim();
      if (!name || !email) return send(res, 400, { error: "Ad və e-poçt məcburidir." });
      if (!Object.hasOwn(DAILY_ROLE_PERMISSIONS, dailyRoleKey(role))) return send(res, 400, { error: "Daily rolu düzgün deyil." });
      if (current.authUsers.some((user) => String(user.email || "").toLocaleLowerCase("en-US") === email)) return send(res, 409, { error: "Bu e-poçt artıq istifadə olunur." });
      const suppliedPassword = String(body.password || "").trim();
      const suppliedPasswordError = suppliedPassword ? passwordPolicyError(suppliedPassword) : "";
      if (suppliedPasswordError) return send(res, 400, { error: suppliedPasswordError });
      if (!suppliedPassword && !mailTransport) return send(res, 503, { error: "Şifrə bağlantısı üçün e-poçt xidməti hazır deyil. Şifrəni əl ilə daxil edin." });
      const user = { id: `daily-${randomUUID()}`, name, email, role, companyId: req.dailyCompanyId || "azartmembran", active: body.active !== false, createdAt: new Date().toISOString(), permissions: Array.isArray(body.permissions) ? body.permissions.filter((key) => DAILY_ALL_PERMISSIONS.includes(key)) : (DAILY_ROLE_PERMISSIONS[dailyRoleKey(role)] || DAILY_ROLE_PERMISSIONS["müşahidəçi"]) };
      if (suppliedPassword) setPassword(user, suppliedPassword, false);
      current.authUsers.push(user);
      current.audit.push({ id: randomUUID(), action: "user_created", at: new Date().toISOString(), by: actor.name, target: user.name });
      await store.write(normalizeDailyDb(current));
      let setupEmailSent = false;
      if (!suppliedPassword && user.active !== false && !user.joinPending && mailTransport) {
        try { setupEmailSent = await sendDailyPasswordReset(user.email, actor.name, req.dailyCompanyId); }
        catch (error) { console.error("Daily setup mail failed", error); }
      }
      return send(res, 201, { data: dailyPublicUser(user), setupEmailSent });
    }
    const target = current.authUsers.find((user) => String(user.id) === String(targetId));
    if (!target) return notFound(res);
    if (req.method === "POST" && parts[2] === "password-reset") {
      if (target.active === false || target.joinPending === true) return send(res, 409, { error: "Bağlı və ya gözləyən hesaba şifrə bağlantısı göndərilə bilməz." });
      try {
        const sent = await sendDailyPasswordReset(target.email, actor.name, req.dailyCompanyId);
        if (!sent) return send(res, 404, { error: "Bu istifadəçi üçün aktiv hesab tapılmadı." });
      } catch (error) {
        console.error("Managed Daily password reset mail failed", error);
        return send(res, 502, { error: "Şifrə sıfırlama e-poçtu göndərilə bilmədi." });
      }
      return send(res, 200, { ok: true });
    }
    if (req.method === "PATCH") {
      const body = await parseBody(req);
      const previousTarget = {
        name: target.name,
        email: target.email,
        role: target.role,
        active: target.active !== false,
        permissions: effectiveDailyPermissions(target),
        passwordEnabled: Boolean(target.passwordHash),
      };
      const nextRole = body.role !== undefined ? String(body.role).trim() : target.role;
      const nextActive = body.active !== undefined ? body.active !== false : target.active !== false;
      if (!Object.hasOwn(DAILY_ROLE_PERMISSIONS, dailyRoleKey(nextRole))) return send(res, 400, { error: "Daily rolu düzgün deyil." });
      if (String(target.id) === String(actor.id) && !nextActive) return send(res, 400, { error: "Aktiv hesabınızı bağlaya bilməzsiniz." });
      const activeOwners = current.authUsers.filter((user) => user.active !== false && user.joinPending !== true && dailyRoleKey(user.role) === "sahib");
      if (dailyRoleKey(target.role) === "sahib" && activeOwners.length <= 1 && (!nextActive || dailyRoleKey(nextRole) !== "sahib")) {
        return send(res, 400, { error: "Son sahib hesabı bağlana və ya aşağı rola keçirilə bilməz." });
      }
      if (body.email !== undefined) {
        const nextEmail = String(body.email).trim().toLocaleLowerCase("en-US");
        if (current.authUsers.some((user) => String(user.id) !== String(target.id) && String(user.email || "").toLocaleLowerCase("en-US") === nextEmail)) {
          return send(res, 409, { error: "Bu e-poçt artıq istifadə olunur." });
        }
      }
      if (body.name !== undefined) target.name = String(body.name).trim() || target.name;
      if (body.email !== undefined) target.email = String(body.email).trim().toLocaleLowerCase("en-US") || target.email;
      if (body.role !== undefined) target.role = nextRole || target.role;
      if (body.active !== undefined) target.active = body.active !== false;
      if (body.active === true) target.joinPending = false;
      if (Array.isArray(body.permissions)) target.permissions = [...new Set(body.permissions.filter((key) => DAILY_ALL_PERMISSIONS.includes(key)))];
      if (String(body.password || "").trim()) {
        const nextPassword = String(body.password).trim();
        const nextPasswordError = passwordPolicyError(nextPassword);
        if (nextPasswordError) return send(res, 400, { error: nextPasswordError });
        setPassword(target, nextPassword, false);
      }
      const nextTarget = {
        name: target.name,
        email: target.email,
        role: target.role,
        active: target.active !== false,
        permissions: effectiveDailyPermissions(target),
        passwordEnabled: Boolean(target.passwordHash),
      };
      current.audit.push({
        id: randomUUID(),
        action: "user_updated",
        at: new Date().toISOString(),
        by: actor.name,
        target: target.name,
        entityType: "user",
        entityId: target.id,
        changes: buildAuditChanges(previousTarget, nextTarget, [
          { key: "name", label: "Ad" },
          { key: "email", label: "E-poçt" },
          { key: "role", label: "Rol" },
          { key: "active", label: "Aktiv" },
          { key: "permissions", label: "İcazələr", format: (permissions) => (permissions || []).join(", ") },
          { key: "passwordEnabled", label: "Şifrə" },
        ]),
      });
      await store.write(normalizeDailyDb(current));
      return send(res, 200, { data: dailyPublicUser(target) });
    }
    if (req.method === "DELETE") {
      if (String(target.id) === String(actor.id)) return send(res, 400, { error: "Aktiv hesabınızı silə bilməzsiniz." });
      if (dailyRoleKey(target.role) === "sahib" && current.authUsers.filter((user) => user.active !== false && dailyRoleKey(user.role) === "sahib").length <= 1) return send(res, 400, { error: "Son sahib hesabı silinə bilməz." });
      current.authUsers = current.authUsers.filter((user) => String(user.id) !== String(target.id));
      current.authSessions = current.authSessions.filter((session) => String(session.userId) !== String(target.id));
      current.audit.push({ id: randomUUID(), action: "user_deleted", at: new Date().toISOString(), by: actor.name, target: target.name });
      await store.write(normalizeDailyDb(current));
      return send(res, 200, { ok: true });
    }
    return notFound(res);
  }

  if (resource === "join-code") {
    if (!hasDailyPermission(actor, "daily.users.manage")) return send(res, 403, { error: "Dəvət kodunu yalnız istifadəçi rəhbəri idarə edə bilər." });
    if (req.method === "GET") return send(res, 200, { data: { code: current.companyJoinCode } });
    if (req.method === "PUT") {
      const body = await parseBody(req);
      const requestedCode = body.generate === true
        ? null
        : String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (requestedCode !== null) return send(res, 400, { error: "Təhlükəsizlik üçün dəvət kodunu sistem yaradır. Yeni kod düyməsini seçin." });
      const code = await saveDailyJoinCode(store, actor, requestedCode);
      if (!code) return send(res, 409, { error: "Bu dəvət kodu artıq istifadə olunur. Başqa kod seçin." });
      return send(res, 200, { data: { code } });
    }
    return notFound(res);
  }

  if (resource === "access-requests") {
    if (!hasDailyPermission(actor, "daily.users.manage")) return send(res, 403, { error: "Giriş müraciətlərini idarə etmək icazəniz yoxdur." });
    if (req.method === "GET") {
      return send(res, 200, { data: current.authUsers.filter((user) => user.joinPending === true).map((user) => ({ id: user.id, name: user.name, email: user.email, createdAt: user.createdAt || null })) });
    }
    if (req.method === "PATCH" && parts[1]) {
      const body = await parseBody(req);
      const target = current.authUsers.find((user) => String(user.id) === String(parts[1]) && user.joinPending === true);
      if (!target) return send(res, 404, { error: "Gözləyən giriş müraciəti tapılmadı." });
      if (body.approve !== true && body.approve !== false) return send(res, 400, { error: "Təsdiq və ya rədd qərarı seçilməlidir." });
      const at = new Date().toISOString();
      if (body.approve === true) {
        const role = String(body.role || "Müşahidəçi").trim();
        if (!["rəhbər", "mühasib", "kassir", "müşahidəçi"].includes(dailyRoleKey(role))) return send(res, 400, { error: "Giriş müraciəti üçün rol düzgün deyil." });
        target.role = role;
        target.permissions = DAILY_ROLE_PERMISSIONS[dailyRoleKey(role)] || DAILY_ROLE_PERMISSIONS["müşahidəçi"];
        target.active = true;
        target.joinPending = false;
        current.notifications.push({ id: randomUUID(), recipientUserId: target.id, title: "Giriş təsdiqləndi", message: "AriX Daily hesabınız aktivləşdirildi.", type: "daily_access_approved", createdAt: at, createdBy: actor.name, readAt: null });
        await sendDailyPushNotification(current, { recipientUserId: target.id, title: "Giriş təsdiqləndi", body: "AriX Daily hesabınız aktivləşdirildi.", type: "daily_access_approved" });
      } else {
        current.authSessions = current.authSessions.filter((session) => String(session.userId) !== String(target.id));
        current.authUsers = current.authUsers.filter((user) => String(user.id) !== String(target.id));
      }
      current.audit.push({ id: randomUUID(), action: body.approve ? "daily_access_approved" : "daily_access_rejected", at, by: actor.name, target: target.email || target.name });
      await store.write(normalizeDailyDb(current));
      return send(res, 200, { ok: true });
    }
    return notFound(res);
  }

  if (resource === "supplier-report-impact") {
    if (notificationCompanyId !== "azartmembran" || !hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "İcazəniz yoxdur." });
    if (req.method !== "GET") return notFound(res);
    const dates = new URL(req.url, "http://localhost").searchParams.getAll("date").slice(0, 2);
    const periods = current.supplierReportPeriods || [];
    for (const date of dates) {
      const period = [...periods].reverse().find(({ from, end }) => from <= date && date <= end);
      if (period) return send(res, 200, { impact: { date, from: period.from, end: period.end } });
    }
    return send(res, 200, { impact: null });
  }

  if (resource === "supplier-report-period") {
    if (notificationCompanyId !== "azartmembran" || actor.id !== "daily-google-100270287371249407395" || !hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "Bu hesabat üçün icazəniz yoxdur." });
    const lastEnd = current.supplierReportLastEnd || "2026-10-08";
    const archive = current.supplierReportArchive || [];
    const archiveDir = join(DAILY_DATA_DIR, "azart-supplier-reports");
    if (parts[1]) {
      if (req.method !== "GET" || parts.length !== 2) return notFound(res);
      const record = archive.find((item) => item.id === parts[1]);
      if (!record || !/^[a-f0-9-]{36}$/.test(record.id)) return notFound(res);
      const file = await readFile(join(archiveDir, record.id + ".pdf"));
      res.writeHead(200, { "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": `inline; filename="AriX-${record.from}-${record.end}-v${record.version}.pdf"` });
      return res.end(file);
    }
    if (req.method === "GET") {
      const applied = /^(daily_entry_(created|updated|deleted|(update|delete|create_backdated)_approved))$/;
      const periods = current.supplierReportPeriods || [];
      const changes = current.audit.flatMap((item) => {
        if (!applied.test(item.action)) return [];
        const date = String(item.target || "").match(/^\d{4}-\d{2}-\d{2}(?=\s|$)/)?.[0];
        if (!date) return [];
        const period = [...periods].reverse().find((p) => p.savedAt && item.at > p.savedAt && p.from <= date && date <= p.end);
        return period ? [{ id: item.id, at: item.at, by: item.by, target: item.target, action: item.action, from: period.from, end: period.end, fields: item.changes || [] }] : [];
      }).reverse();
      return send(res, 200, { lastEnd, today: dailyTodayKey(), changes, archive: [...archive].reverse() });
    }
    if (req.method !== "PUT") return notFound(res);
    const body = await parseBody(req, 8_000_000);
    const end = body?.end;
    const date = typeof end === "string" && /^\d{4}-\d{2}-\d{2}$/.test(end) ? new Date(end + "T12:00:00Z") : null;
    if (!date || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== end || end > dailyTodayKey()) return send(res, 400, { error: "Tarix düzgün deyil." });
    if (body.expected !== lastEnd) return send(res, 409, { error: "Tarix başqa cihazda dəyişib. Pəncərəni yenidən açın." });
    const reportNotices = [];
    if (body.from !== undefined) {
      const from = body.from;
      const start = typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from) ? new Date(from + "T12:00:00Z") : null;
      if (!start || !Number.isFinite(+start) || start.toISOString().slice(0, 10) !== from || from > end) return send(res, 400, { error: "Hesabat dövrü düzgün deyil." });
      const corrected = body.corrects ? archive.find((item) => item.id === body.corrects) : null;
      if (body.corrects && (!corrected || corrected.from !== from || corrected.end !== end)) return send(res, 409, { error: "Düzəliş üçün arxiv sənədi və onun tarix aralığı dəyişməməlidir." });
      const pdf = typeof body.pdf === "string" && body.pdf.length <= 7_500_000 ? Buffer.from(body.pdf, "base64") : null;
      if (!pdf || pdf.subarray(0, 5).toString() !== "%PDF-" || !pdf.subarray(-1024).includes("%%EOF")) return send(res, 400, { error: "PDF-i hazırlayıb yenidən cəhd edin." });
      if (typeof body.debt !== "number" || !Number.isFinite(body.debt)) return send(res, 400, { error: "EN DECOR borcu düzgün deyil." });
      const id = randomUUID();
      const version = Math.max(0, ...archive.filter((item) => item.from === from && item.end === end).map((item) => item.version)) + 1;
      await mkdir(archiveDir, { recursive: true, mode: 0o700 });
      await writeFile(join(archiveDir, id + ".pdf"), pdf, { flag: "wx", mode: 0o600 });
      current.supplierReportArchive = [...archive, { id, from, end, debt: body.debt, version, savedAt: new Date().toISOString(), corrects: corrected?.id || null }];
      const firstReport = !corrected && !archive.some((item) => item.from === from && item.end === end);
      if (firstReport) {
        const label = (date) => date.split("-").reverse().join(".");
        const title = "Təchizatçı hesabatı verildi";
        const message = `${label(from)} – ${label(end)} dövründə əməliyyatları dəyişməyin. Düzəliş vacibdirsə, dəyişiklik etməzdən əvvəl ${actor.name} ilə əlaqə saxlayın.`;
        const type = "daily_supplier_report_given";
        const preferenceCategory = "supplier";
        for (const user of current.authUsers) {
          if (user.active === false || String(user.id) === String(actor.id) || !hasDailyPermission(user, "daily.view")) continue;
          if (!["create", "edit", "delete", "approve"].some((permission) => hasDailyPermission(user, `daily.entries.${permission}`))) continue;
          if (!allowsDailyNotice(current, user.id, { type, preferenceCategory })) continue;
          current.notifications.push({ id: randomUUID(), recipientUserId: user.id, title, message, type, preferenceCategory, relatedId: id, createdAt: new Date().toISOString(), createdBy: actor.name, readAt: null });
          reportNotices.push({ recipientUserId: user.id, title, body: message, type, relatedId: id });
        }
      }
      if (!(current.supplierReportPeriods || []).some((p) => p.from === from && p.end === end && p.savedAt)) current.supplierReportPeriods = [...(current.supplierReportPeriods || []).filter((p) => p.from !== from || p.end !== end), { from, end, savedAt: new Date().toISOString() }];
    }
    if (!body.corrects) current.supplierReportLastEnd = end;
    await notificationStore.write(normalizeDailyDb(current));
    for (const notice of reportNotices) deferDailyInvoicePush(notificationStore, current, notice);
    return send(res, 200, { lastEnd: current.supplierReportLastEnd || lastEnd, today: dailyTodayKey() });
  }

  if (resource === "customer-rename") {
    if (notificationCompanyId !== "azartmembran" || !hasDailyPermission(actor, "daily.directories.manage")) return send(res, 403, { error: "Müştəri adını dəyişmək icazəniz yoxdur." });
    if (req.method !== "POST") return notFound(res);
    const body = await parseBody(req);
    try {
      renameAzartCustomer(current.snapshot, body?.oldName, body?.newName);
    } catch (error) {
      return send(res, 409, { error: error.message });
    }
    current.snapshotRevision += 1;
    current.updatedAt = new Date().toISOString();
    current.updatedBy = actor.name;
    current.audit.push({ id: randomUUID(), action: "daily_customer_renamed", at: current.updatedAt, by: actor.name, target: body.newName.trim(), changes: [{ field: "Müştəri adı", before: body.oldName.trim(), after: body.newName.trim() }] });
    await store.write(normalizeDailyDb(current));
    broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: current.updatedBy });
    return send(res, 200, { data: current.snapshot, revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: current.updatedBy });
  }

  if (resource === "customer-debt") {
    if (notificationCompanyId !== "azartmembran" || !hasDailyPermission(actor, "daily.entries.edit")) return send(res, 403, { error: "Borc düzəlişi üçün icazəniz yoxdur." });
    if (req.method !== "PUT") return notFound(res);
    const body = await parseBody(req);
    const customer = String(body.customer || "").trim();
    if (!customer || customer.length > 200 || !Number.isFinite(body.amount) || !Number.isFinite(body.expected)) return send(res, 400, { error: "Borc məlumatı düzgün deyil." });
    const debts = current.snapshot?.customerDebts || {};
    const key = Object.keys(debts).find((name) => name.toLocaleLowerCase("az-AZ") === customer.toLocaleLowerCase("az-AZ")) || customer;
    const before = Object.hasOwn(debts, key) ? Number(debts[key]) : 0;
    if (Math.round(before * 100) !== Math.round(body.expected * 100)) return send(res, 409, { error: "Borc başqa cihazda dəyişib. Yenilənmiş məbləği yoxlayıb yenidən cəhd edin." });
    const after = Math.round(body.amount * 100) / 100;
    if (!current.snapshot) return send(res, 409, { error: "Daily məlumatı hazır deyil." });
    current.snapshot.customerDebts = { ...debts, [key]: after };
    current.snapshotRevision += 1;
    current.updatedAt = new Date().toISOString();
    current.updatedBy = actor.name;
    current.audit.push({ id: randomUUID(), action: "daily_customer_debt_changed", at: current.updatedAt, by: actor.name, target: key, entityId: key, changes: [{ field: "Müştəri borcu", before, after }] });
    await store.write(normalizeDailyDb(current));
    broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: current.updatedBy });
    return send(res, 200, { customer: key, amount: after, revision: current.snapshotRevision });
  }

  if (resource === "notification-preferences") {
    if (!["azartmembran", "sparexpert"].includes(notificationCompanyId) || !hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "İcazəniz yoxdur." });
    const id = String(actor.id);
    if (req.method === "GET") return send(res, 200, { data: current.dailyNoticePreferences?.[id] || [] });
    if (req.method !== "PUT") return notFound(res);
    const body = await parseBody(req);
    if (!Array.isArray(body.disabled) || !body.disabled.every((category) => DAILY_NOTICE_CATEGORIES.includes(category))) {
      return send(res, 400, { error: "Bildiriş seçimi düzgün deyil." });
    }
    const disabled = [...new Set(body.disabled)];
    current.dailyNoticePreferences = { ...current.dailyNoticePreferences, [id]: disabled };
    await store.write(normalizeDailyDb(current));
    return send(res, 200, { data: disabled });
  }

  if (resource === "note-summary-merges") {
    if (notificationCompanyId !== "azartmembran" || !hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "İcazəniz yoxdur." });
    const date = parts[1] || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { error: "Tarix düzgün deyil." });
    const existing = current.noteSummaryMerges?.[date] || { revision: 0, groups: [] };
    if (req.method === "GET") return send(res, 200, { data: existing });
    if (req.method !== "PUT") return notFound(res);
    const body = await parseBody(req);
    if (body.revision !== existing.revision) return send(res, 409, { error: "Yekun yenilənib. Seçimi yenidən edin." });
    const ids = new Set((current.snapshot?.state?.entries || [])
      .filter((entry) => entry.date === date && entry.note?.trim() && entry.note.trim() !== ".")
      .map((entry) => String(entry.id)));
    const used = new Set();
    if (!Array.isArray(body.groups) || !body.groups.every((group) => Array.isArray(group) && group.length >= 2
      && group.every((id) => {
        if (typeof id !== "string" || !ids.has(id) || used.has(id)) return false;
        used.add(id);
        return true;
      }))) return send(res, 400, { error: "Seçilən əməliyyatlar dəyişib. Yekunu yeniləyin." });
    const next = { revision: existing.revision + 1, groups: body.groups };
    current.noteSummaryMerges = { ...current.noteSummaryMerges, [date]: next };
    await store.write(normalizeDailyDb(current));
    return send(res, 200, { data: next });
  }

  const isAzartClosedDay = (date) => notificationCompanyId === "azartmembran" && Boolean(date)
    && (current.snapshot?.state?.closes || []).some((record) => record.date === date);
  const closedDayError = "Bu gün bağlıdır. Əməliyyatı dəyişmək üçün əvvəlcə günü yenidən açın.";

  if (resource === "entry-change-requests") {
    const canRequestUpdate = hasDailyPermission(actor, "daily.entries.edit");
    const canRequestDelete = hasDailyPermission(actor, "daily.entries.delete");
    const canRequestCreate = hasDailyPermission(actor, "daily.entries.create");
    const canApprove = hasDailyPermission(actor, "daily.entries.approve");
    if (!canRequestUpdate && !canRequestDelete && !canRequestCreate && !canApprove) {
      return send(res, 403, { error: "Əməliyyat sorğularını görmək icazəniz yoxdur." });
    }

    const requestFields = [
      { key: "date", label: "Tarix" }, { key: "time", label: "Saat" }, { key: "kind", label: "Növ" },
      { key: "counterparty", label: "Qarşı tərəf" }, { key: "category", label: "Kateqoriya" },
      { key: "amount", label: "Məbləğ" }, { key: "responsible", label: "Şəxs" },
      { key: "bank", label: "Hesab" }, { key: "targetResponsible", label: "Qəbul edən şəxs" },
      { key: "targetBank", label: "Qəbul edən hesab" }, { key: "note", label: "Qeyd" },
    ];
    const requestAction = (request) => ["update", "delete", "create_backdated"].includes(request?.action) ? request.action : "update";
    const requestEntry = (request) => request?.originalEntry || request?.proposedEntry || {};
    const requestTarget = (request) => {
      const entry = requestEntry(request);
      return `${entry.date || ""} · ${entry.counterparty || entry.title || request?.entryId || "Əməliyyat"}`;
    };
    const requestLabel = (action) => action === "delete" ? "Silinmə" : action === "create_backdated" ? "Keçmiş tarix əlavəsi" : "Düzəliş";

    if (req.method === "GET") {
      const requests = current.entryChangeRequests
        .filter((request) => canApprove || String(request.requestedById) === String(actor.id))
        .slice().reverse().slice(0, 200);
      return send(res, 200, { data: requests, revision: current.snapshotRevision });
    }

    if (req.method === "POST" && !parts[1]) {
      const body = await parseBody(req);
      const action = ["update", "delete", "create_backdated"].includes(String(body.action || "update"))
        ? String(body.action || "update")
        : "update";
      const requiredPermission = action === "delete"
        ? "daily.entries.delete"
        : action === "create_backdated" ? "daily.entries.create" : "daily.entries.edit";
      if (!hasDailyPermission(actor, requiredPermission)) {
        return send(res, 403, { error: `${requestLabel(action)} sorğusu yaratmaq icazəniz yoxdur.` });
      }
      const entryId = String(body.entryId || body.proposedEntry?.id || "");
      const currentEntry = action === "create_backdated"
        ? null
        : current.snapshot?.state?.entries?.find((entry) => String(entry.id) === entryId);
      if (action !== "create_backdated" && !currentEntry) {
        return send(res, 404, { error: action === "delete" ? "Silinəcək əməliyyat tapılmadı." : "Düzəldiləcək əməliyyat tapılmadı." });
      }
      if (action === "create_backdated") {
        const proposedDate = String(body.proposedEntry?.date || "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(proposedDate) || proposedDate >= dailyTodayKey()) {
          return send(res, 400, { error: "Bu sorğu yalnız keçmiş tarixə əməliyyat əlavə etmək üçündür." });
        }
      }
      if (isAzartClosedDay(currentEntry?.date) || isAzartClosedDay(body.proposedEntry?.date)) {
        return send(res, 409, { error: closedDayError });
      }
      const duplicate = current.entryChangeRequests.find((request) => request.status === "pending" && String(request.entryId) === entryId);
      if (duplicate) return send(res, 409, { error: "Bu əməliyyat üçün artıq gözləyən sorğu var.", data: duplicate });
      let changeRequest;
      try {
        changeRequest = createDailyEntryChangeRequest({
          id: randomUUID(),
          action,
          currentEntry,
          proposedEntry: body.proposedEntry,
          actor,
          reason: body.reason,
        });
      } catch (error) {
        return send(res, 400, { error: error instanceof Error ? error.message : "Sorğu məlumatı düzgün deyil." });
      }
      const ruleKey = { update: "requireEntryEditApproval", delete: "requireEntryDeleteApproval", create_backdated: "requireBackdatedApproval" }[action];
      if (notificationCompanyId === "sparexpert" && current.snapshot?.rules?.[ruleKey] === false) {
        const at = new Date().toISOString();
        try {
          current.snapshot = applyDailyEntryChange(current.snapshot, changeRequest, actor, at).snapshot;
        } catch (error) {
          return send(res, 409, { error: error.message });
        }
        current.snapshotRevision += 1;
        current.updatedAt = at;
        current.updatedBy = actor.name;
        current.audit.push({
          id: randomUUID(), action: `daily_entry_${action}_direct`, at, by: actor.name,
          target: requestTarget(changeRequest), entityType: "entry", entityId: entryId,
          details: changeRequest.reason || "Şirkətin təsdiq qaydasına əsasən birbaşa tətbiq edildi.",
          changes: buildAuditChanges(changeRequest.originalEntry, changeRequest.proposedEntry, requestFields),
        });
        await store.write(normalizeDailyDb(current));
        broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: at, updatedBy: actor.name });
        return send(res, 201, { applied: true, revision: current.snapshotRevision });
      }
      current.entryChangeRequests.push(changeRequest);
      const recipients = current.authUsers.filter((user) => user.active !== false && hasDailyPermission(user, "daily.entries.approve") && (!["azartmembran", "sparexpert"].includes(notificationCompanyId) || allowsDailyNotice(current, user.id, { type: "daily_entry_request_pending" })));
      const target = requestTarget(changeRequest);
      for (const recipient of recipients) {
        current.notifications.push({
          id: randomUUID(),
          recipientUserId: recipient.id,
          title: `${requestLabel(action)} təsdiq gözləyir`,
          message: `${actor.name}: ${target}`,
          type: "daily_entry_request_pending",
          relatedId: changeRequest.id,
          createdAt: changeRequest.requestedAt,
          createdBy: actor.name,
          readAt: null,
        });
        await sendDailyPushNotification(current, {
          recipientUserId: recipient.id,
          title: `${requestLabel(action)} təsdiq gözləyir`,
          body: `${actor.name}: ${target}`,
          type: "daily_entry_request_pending",
          relatedId: changeRequest.id,
        });
      }
      current.audit.push({
        id: randomUUID(),
        action: `daily_entry_${action}_requested`,
        at: changeRequest.requestedAt,
        by: actor.name,
        target,
        entityType: "entry",
        entityId: entryId,
        details: changeRequest.reason || `${requestLabel(action)} təsdiqə göndərildi.`,
        changes: buildAuditChanges(changeRequest.originalEntry, changeRequest.proposedEntry, requestFields),
      });
      await store.write(normalizeDailyDb(current));
      return send(res, 201, { data: changeRequest, revision: current.snapshotRevision });
    }

    if (req.method === "PATCH" && parts[1]) {
      if (!canApprove) return send(res, 403, { error: "Əməliyyat sorğusunu təsdiqləmək icazəniz yoxdur." });
      const request = current.entryChangeRequests.find((item) => String(item.id) === String(parts[1]));
      if (!request) return send(res, 404, { error: "Əməliyyat sorğusu tapılmadı." });
      if (request.status !== "pending") return send(res, 409, { error: "Bu əməliyyat sorğusu artıq bağlanıb." });
      const body = await parseBody(req);
      const action = String(body.action || "").trim().toLocaleLowerCase("az");
      if (!["approve", "reject"].includes(action)) return send(res, 400, { error: "Təsdiq və ya rədd qərarı seçilməlidir." });
      const at = new Date().toISOString();
      const changeAction = requestAction(request);
      if (action === "approve") {
        const liveEntry = current.snapshot?.state?.entries?.find((entry) => String(entry.id) === String(request.entryId));
        if (isAzartClosedDay(liveEntry?.date) || isAzartClosedDay(requestEntry(request).date) || isAzartClosedDay(request.proposedEntry?.date)) {
          return send(res, 409, { error: closedDayError });
        }
        try {
          const applied = applyDailyEntryChange(current.snapshot, request, actor, at);
          current.snapshot = applied.snapshot;
          current.snapshotRevision += 1;
          current.updatedAt = at;
          current.updatedBy = actor.name;
        } catch (error) {
          return send(res, 409, { error: error instanceof Error ? error.message : "Əməliyyat sorğusu tətbiq edilmədi." });
        }
      }
      request.status = action === "approve" ? "approved" : "rejected";
      request.resolvedAt = at;
      request.resolvedById = actor.id;
      request.resolvedBy = actor.name;
      request.resolutionNote = String(body.note || "").trim().slice(0, 500);
      let deferredResolutionPush;
      const requester = current.authUsers.find((user) => String(user.id) === String(request.requestedById));
      if (requester?.active !== false && (!["azartmembran", "sparexpert"].includes(notificationCompanyId) || (requester && allowsDailyNotice(current, requester.id, { type: "daily_entry_request_approved" })))) {
        const showApproverInTitle = notificationCompanyId === "azartmembran" && changeAction === "update" && action === "approve" && Boolean(actor.name?.trim());
        const notifTitle = `${requestLabel(changeAction)} ${action === "approve" ? "təsdiqləndi" : "rədd edildi"}${showApproverInTitle ? ` (${actor.name.trim()})` : ""}`;
        const notifBody = showApproverInTitle ? requestTarget(request) : `${requestTarget(request)} · ${actor.name}`;
        current.notifications.push({
          id: randomUUID(),
          recipientUserId: requester.id,
          title: notifTitle,
          message: notifBody,
          type: action === "approve" ? "daily_entry_request_approved" : "daily_entry_request_rejected",
          relatedId: request.id,
          createdAt: at,
          createdBy: actor.name,
          readAt: null,
        });
        const resolutionPush = {
          recipientUserId: requester.id,
          title: notifTitle,
          body: notifBody,
          type: action === "approve" ? "daily_entry_request_approved" : "daily_entry_request_rejected",
          relatedId: request.id,
        };
        if (notificationCompanyId === "azartmembran") deferredResolutionPush = resolutionPush;
        else await sendDailyPushNotification(current, resolutionPush);
      }
      current.audit.push({
        id: randomUUID(),
        action: `daily_entry_${changeAction}_${action === "approve" ? "approved" : "rejected"}`,
        at,
        by: actor.name,
        target: requestTarget(request),
        entityType: "entry",
        entityId: request.entryId,
        details: request.resolutionNote || (action === "approve" ? `${requestLabel(changeAction)} təsdiqləndi və tətbiq edildi.` : `${requestLabel(changeAction)} rədd edildi.`),
        changes: buildAuditChanges(request.originalEntry, request.proposedEntry, requestFields),
      });
      await store.write(normalizeDailyDb(current));
      if (notificationCompanyId === "azartmembran" && action === "approve") {
        broadcastDailySse(notificationCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: current.updatedBy });
      }
      if (deferredResolutionPush) deferDailyInvoicePush(notificationStore, current, deferredResolutionPush);
      return send(res, 200, { data: request, revision: current.snapshotRevision });
    }
    return notFound(res);
  }

  if (resource === "notifications") {
    const allowedNotice = (item) => allowsDailyNotice(current, actor.id, item);
    if (req.method === "GET") return send(res, 200, { data: personalNotices(current, actor.id, allowedNotice).slice().reverse().slice(0, 50) });
    if (req.method === "PATCH" && parts[1] === "read-all") {
      if (req.headers["x-daily-company"] && req.headers["x-daily-company"] !== req.dailyCompanyId) return send(res, 409, { error: "Şirkət dəyişib. Səhifəni yeniləyin." });
      const count = readAllNotices(current, actor.id, allowedNotice);
      if (count) await store.write(normalizeDailyDb(current));
      return send(res, 200, { data: personalNotices(current, actor.id, allowedNotice).slice().reverse().slice(0, 50), count });
    }
    if (req.method === "POST") {
      if (!hasDailyPermission(actor, "daily.notifications.manage")) return send(res, 403, { error: "Bildiriş göndərmək icazəniz yoxdur." });
      const body = await parseBody(req);
      const title = String(body.title || "").trim().slice(0, 100);
      const message = String(body.message || "").trim().slice(0, 500);
      if (!title || !message) return send(res, 400, { error: "Başlıq və mətn məcburidir." });
      const recipients = current.authUsers.filter((user) => user.active !== false && (!Array.isArray(body.recipientIds) || body.recipientIds.length === 0 || body.recipientIds.includes(user.id)));
      const at = new Date().toISOString();
      for (const recipient of recipients) {
        current.notifications.push({ id: randomUUID(), recipientUserId: recipient.id, title, message, type: String(body.type || "management"), createdAt: at, createdBy: actor.name, readAt: null });
        await sendDailyPushNotification(current, { recipientUserId: recipient.id, title, body: message, type: String(body.type || "management") });
      }
      current.audit.push({ id: randomUUID(), action: "notification_sent", at, by: actor.name, target: `${recipients.length} istifadəçi` });
      await store.write(normalizeDailyDb(current));
      return send(res, 201, { data: { recipients: recipients.length } });
    }
    if (req.method === "PATCH" && parts[1]) {
      const notification = current.notifications.find((item) => String(item.id) === String(parts[1]) && String(item.recipientUserId) === String(actor.id));
      if (!notification) return notFound(res);
      notification.readAt = new Date().toISOString();
      await store.write(normalizeDailyDb(current));
      return send(res, 200, { data: notification });
    }
    return notFound(res);
  }

  if (resource === "image") {
    if (req.method !== "GET" || !hasDailyPermission(actor, "daily.view") || parts[1] !== notificationCompanyId) return send(res, 404, { error: "Şəkil tapılmadı." });
    const image = dailyImages.get(notificationCompanyId, parts[2]);
    if (!image) return send(res, 404, { error: "Şəkil tapılmadı." });
    res.writeHead(200, { "Content-Type": image.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    res.end(Buffer.from(image.data)); return;
  }

  if (resource === "events") {
    if (!hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "İcazəniz yoxdur." });
    if (req.method !== "GET") return notFound(res);
    const companyId = req.dailyCompanyId || req.authUser?.activeCompanyId || req.authUser?.companyId || "azartmembran";
    const normId = String(companyId || "").trim().toLocaleLowerCase("en-US") === "sparexpert" ? "sparexpert" : "azartmembran";

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Credentials": "true",
    });
    res.write(`: connected\n\n`);

    if (!dailySseClients.has(normId)) {
      dailySseClients.set(normId, new Set());
    }
    const clientSet = dailySseClients.get(normId);
    clientSet.add(res);

    req.on("close", () => {
      clientSet.delete(res);
    });
    return;
  }

  if (resource === "entries" && req.method === "POST" && !parts[1]) {
    if (!hasDailyPermission(actor, "daily.entries.create")) return send(res, 403, { error: "Əməliyyat yaratmaq icazəniz yoxdur." });
    if (req.headers["x-daily-company"] && normalizeDailyCompanyId(req.headers["x-daily-company"]) !== req.dailyCompanyId) return send(res, 409, { error: "Şirkət dəyişib. Əməliyyatı düzgün şirkətdə yenidən açın." });
    try {
      const body = await parseBody(req);
      if (isAzartClosedDay(body.entry?.date)) return send(res, 409, { error: closedDayError });
      const result = applyDailyEntryCreation({ current, entry: body.entry, actor, today: dailyTodayKey() });
      if (!result.unchanged) {
        current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
        current.updatedAt = new Date().toISOString();
        current.updatedBy = actor.name;
        await store.write(normalizeDailyDb(current), { deferPush: req.dailyCompanyId === "sparexpert" });
        broadcastDailySse(req.dailyCompanyId, "snapshot_saved", { revision: current.snapshotRevision, updatedAt: current.updatedAt, updatedBy: current.updatedBy });
      }
      return send(res, 200, { ok: true, data: result.entry, revision: current.snapshotRevision });
    } catch (error) { return send(res, error.statusCode || 400, { error: error.message || "Əməliyyat saxlanılmadı." }); }
  }

  if (resource === "invoices") {
    if (!hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "Daily qaimələrini görmək icazəniz yoxdur." });
    const companyId = req.dailyCompanyId || req.authUser?.activeCompanyId || req.authUser?.companyId || "azartmembran";
    const strictLifecycle = companyId === "azartmembran";
    if (req.headers["x-daily-company"] && req.headers["x-daily-company"] !== companyId) return send(res, 409, { error: "Şirkət dəyişib. Qaimə əməliyyatını düzgün şirkətdə yenidən açın." });
    const targetId = parts[1];

    if (req.method === "GET" && !targetId) {
      return send(res, 200, {
        ok: true,
        data: current.snapshot?.invoices || [],
        revision: current.snapshotRevision,
      });
    }

    const upsertWithDaySequence = (options) => {
      if (notificationCompanyId !== "azartmembran") return applyInvoiceUpsert(options);
      return upsertSequencedInvoice(options, applyInvoiceUpsert, dailyTodayKey);
    };

    if (req.method === "POST" && !targetId) {
      const body = await parseBody(req);
      const invoiceData = body.invoice || body;
      if (!invoiceData || typeof invoiceData !== "object") {
        return send(res, 400, { error: "Qaimə məlumatı düzgün deyil." });
      }

      try {
        const result = upsertWithDaySequence({
          current,
          invoice: invoiceData,
          approve: Boolean(body.approve),
          actor,
          hasPermission: hasDailyPermission,
          strictLifecycle,
        });

        if (result.unchanged) return send(res, 200, { ok: true, data: result.invoice, effects: invoiceResponseEffects(current, result.invoice), revision: current.snapshotRevision });

        current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
        current.updatedAt = new Date().toISOString();
        current.updatedBy = String(actor.name || "AriX Daily");

        const deferredPushes = [];
        if (notificationCompanyId !== "azartmembran" && result.invoice.status === "draft") {
          const approvers = (current.authUsers || []).filter(
            (user) => user.active !== false && hasDailyPermission(user, "daily.invoices.approve") && String(user.id) !== String(actor.id)
          );
          for (const recipient of approvers) {
            const notifTitle = "Yeni qaimə təsdiq gözləyir";
            const notifMsg = `${actor.name}: SPF-${result.invoice.invoiceNo} · ${result.invoice.customer}`;
            current.notifications.push({
              id: randomUUID(),
              recipientUserId: recipient.id,
              title: notifTitle,
              message: notifMsg,
              type: "daily_invoice_draft_pending",
              relatedId: result.invoice.id,
              createdAt: current.updatedAt,
              createdBy: actor.name,
              readAt: null,
            });
            const pushMessage = {
              recipientUserId: recipient.id,
              title: notifTitle,
              body: notifMsg,
              type: "daily_invoice_draft_pending",
              relatedId: result.invoice.id,
            };
            if (strictLifecycle) deferredPushes.push(pushMessage);
            else await sendDailyPushNotification(current, pushMessage);
          }
        }

        await store.write(normalizeDailyDb(current));
        for (const message of deferredPushes) deferDailyInvoicePush(store, current, message);

        broadcastDailySse(companyId, "invoice_upsert", {
          invoice: result.invoice,
          revision: current.snapshotRevision,
          customerDebts: current.snapshot.customerDebts,
          pastMonthUninvoiced: current.snapshot.pastMonthUninvoiced,
          entries: current.snapshot.state?.entries,
        });

        return send(res, 200, {
          ok: true,
          data: result.invoice,
          effects: invoiceResponseEffects(current, result.invoice),
          revision: current.snapshotRevision,
        });
      } catch (err) {
        return send(res, err.statusCode || 400, { error: err.message || "Qaimə saxlanıla bilmədi." });
      }
    }

    if (req.method === "PATCH" && targetId) {
      const body = await parseBody(req);
      const action = String(body.action || "update").trim();

      try {
        if (action === "update") {
          const invoiceData = body.invoice || body;
          const result = upsertWithDaySequence({
            current,
            invoice: { ...invoiceData, id: targetId },
            approve: false,
            actor,
            hasPermission: hasDailyPermission,
            strictLifecycle,
          });

          if (result.unchanged) return send(res, 200, { ok: true, data: result.invoice, effects: invoiceResponseEffects(current, result.invoice), revision: current.snapshotRevision });

          current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
          current.updatedAt = new Date().toISOString();
          current.updatedBy = String(actor.name || "AriX Daily");

          await store.write(normalizeDailyDb(current));

          broadcastDailySse(companyId, "invoice_upsert", {
            invoice: result.invoice,
            revision: current.snapshotRevision,
            customerDebts: current.snapshot.customerDebts,
            pastMonthUninvoiced: current.snapshot.pastMonthUninvoiced,
            entries: current.snapshot.state?.entries,
          });

          return send(res, 200, {
            ok: true,
            data: result.invoice,
            effects: invoiceResponseEffects(current, result.invoice),
            revision: current.snapshotRevision,
          });
        }

        const previousInvoice = current.snapshot?.invoices?.find((invoice) => String(invoice.id) === String(targetId));
        const result = applyInvoiceAction({
          current,
          invoiceId: targetId,
          action,
          reason: body.reason,
          payload: body.invoice,
          actor,
          hasPermission: hasDailyPermission,
          strictLifecycle,
          expectedRevision: body.expectedRevision,
        });

        if (result.unchanged) return send(res, 200, { ok: true, data: result.invoice, effects: invoiceResponseEffects(current, result.invoice), revision: current.snapshotRevision });

        current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
        current.updatedAt = new Date().toISOString();
        current.updatedBy = String(actor.name || "AriX Daily");

        await store.write(normalizeDailyDb(current));

        if (action === "delete") {
          broadcastDailySse(companyId, "invoice_delete", {
            invoiceId: targetId,
            revision: current.snapshotRevision,
            customerDebts: current.snapshot.customerDebts,
            pastMonthUninvoiced: current.snapshot.pastMonthUninvoiced,
            entries: current.snapshot.state?.entries,
          });
          return send(res, 200, {
            ok: true,
            deletedId: targetId,
            revision: current.snapshotRevision,
          });
        }

        broadcastDailySse(companyId, "invoice_upsert", {
          invoice: result.invoice,
          revision: current.snapshotRevision,
          customerDebts: current.snapshot.customerDebts,
          pastMonthUninvoiced: current.snapshot.pastMonthUninvoiced,
          entries: current.snapshot.state?.entries,
        });

        return send(res, 200, {
          ok: true,
          data: result.invoice,
          effects: invoiceResponseEffects(current, result.invoice, previousInvoice),
          revision: current.snapshotRevision,
        });
      } catch (err) {
        return send(res, err.statusCode || 400, { error: err.message || "Qaimə əməliyyatı yerinə yetirilə bilmədi." });
      }
    }

    if (req.method === "DELETE" && targetId) {
      try {
        const previousInvoice = current.snapshot?.invoices?.find((invoice) => String(invoice.id) === String(targetId));
        const result = applyInvoiceAction({
          current,
          invoiceId: targetId,
          action: "delete",
          actor,
          hasPermission: hasDailyPermission,
        });

        current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
        current.updatedAt = new Date().toISOString();
        current.updatedBy = String(actor.name || "AriX Daily");

        await store.write(normalizeDailyDb(current));

        broadcastDailySse(companyId, "invoice_delete", {
          invoiceId: targetId,
          revision: current.snapshotRevision,
          customerDebts: current.snapshot.customerDebts,
          pastMonthUninvoiced: current.snapshot.pastMonthUninvoiced,
          entries: current.snapshot.state?.entries,
        });

        return send(res, 200, {
          ok: true,
          deletedId: targetId,
          effects: previousInvoice ? invoiceResponseEffects(current, previousInvoice, previousInvoice) : undefined,
          revision: current.snapshotRevision,
        });
      } catch (err) {
        return send(res, 400, { error: err.message || "Qaimə silinə bilmədi." });
      }
    }

    return notFound(res);
  }

  if (!hasDailyPermission(actor, "daily.view")) return send(res, 403, { error: "Daily məlumatlarını görmək icazəniz yoxdur." });
  if (req.method === "GET") {
    return sendDailySnapshot(req, res, { ...current, snapshot: dailyImages.project(current.snapshot, notificationCompanyId) }, notificationCompanyId);
  }

  if (req.method === "PUT") {
    const body = await parseBody(req, 25_000_000);
    if (!body.snapshot || typeof body.snapshot !== "object" || Array.isArray(body.snapshot)) {
      return send(res, 400, { error: "Daily məlumat paketi düzgün deyil." });
    }

    const before = current.snapshot || {};
    const after = (req.dailyCompanyId || req.authUser?.activeCompanyId || req.authUser?.companyId || "azartmembran") === "azartmembran"
      ? protectAzartInvoiceSnapshot(before, body.snapshot)
      : body.snapshot;
    const same = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
    if (before.accounts && !after.accounts) after.accounts = before.accounts;

    if (notificationCompanyId === "azartmembran" && current.snapshot) {
      // A bulk snapshot must never overwrite a balance written by an invoice or a dedicated adjustment.
      const existing = before.customerDebts || {};
      const known = new Set([...Object.keys(existing), ...(before.customerList || [])].map((name) => name.toLocaleLowerCase("az-AZ")));
      const added = new Set((after.customerList || []).filter((name) => typeof name === "string" && !known.has(name.toLocaleLowerCase("az-AZ"))));
      const initial = hasDailyPermission(actor, "daily.directories.manage")
        ? Object.fromEntries(Object.entries(after.customerDebts || {}).filter(([name, amount]) => added.has(name) && Number.isFinite(amount)))
        : {};
      after.customerDebts = { ...initial, ...existing };
      after.pastMonthUninvoiced = before.pastMonthUninvoiced || {};
    }

    const expectedRevision = Number(body.baseRevision);
    if (!Number.isInteger(expectedRevision) || expectedRevision !== current.snapshotRevision) {
      if (notificationCompanyId !== "azartmembran") {
        // Preserve legacy draft merging for other companies.
        const beforeInvoices = Array.isArray(before.invoices) ? before.invoices : [];
        const afterInvoices = Array.isArray(after.invoices) ? after.invoices : [];
        const beforeInvoiceMap = new Map(beforeInvoices.map((inv) => [String(inv.id), inv]));
        const newDrafts = afterInvoices.filter((inv) => !beforeInvoiceMap.has(String(inv.id)));
        if (newDrafts.length > 0 && hasDailyPermission(actor, "daily.invoices.manage")) {
          current.snapshot.invoices = [...beforeInvoices, ...newDrafts];
          current.snapshotRevision = (Number(current.snapshotRevision) || 0) + 1;
          current.updatedAt = new Date().toISOString();
          current.updatedBy = String(actor.name || "AriX Daily");
          await store.write(normalizeDailyDb(current));
          return send(res, 200, {
            data: current.snapshot,
            revision: current.snapshotRevision,
            merged: newDrafts.length,
          });
        }
      }

      console.error(`[daily PUT 409] revision mismatch: expected ${expectedRevision}, server has ${current.snapshotRevision}`);
      return send(res, 409, {
        error: "Daily məlumatı başqa istifadəçi tərəfindən yenilənib.",
        revision: current.snapshotRevision,
      });
    }

    const beforeEntries = Array.isArray(before.state?.entries) ? before.state.entries : [];
    let afterEntries = Array.isArray(after.state?.entries) ? after.state.entries : [];
    const beforeEntryMap = new Map(beforeEntries.map((entry) => [String(entry.id), entry]));
    let afterEntryMap = new Map(afterEntries.map((entry) => [String(entry.id), entry]));
    if (afterEntries.some((entry) => !beforeEntryMap.has(String(entry.id)) && isAzartClosedDay(entry.date))) {
      return send(res, 409, { error: closedDayError });
    }


    // Snapshot PUT is NEVER allowed to delete entries (deletions must go through entry-change-requests).
    // Always preserve any server entries missing from the client snapshot.
    const missingFromServer = beforeEntries.filter((entry) => !afterEntryMap.has(String(entry.id)));
    if (missingFromServer.length > 0) {
      afterEntries = [...afterEntries, ...missingFromServer];
      after.state = { ...(after.state || {}), entries: afterEntries };
      for (const entry of missingFromServer) afterEntryMap.set(String(entry.id), entry);
    }

    // Direct entry edits cannot be performed via snapshot PUT; they must go through entry-change-requests.
    // Preserve authoritative server entry fields for any fingerprint changes while allowing invoiced status updates.
    afterEntries = afterEntries.map((entry) => {
      const prev = beforeEntryMap.get(String(entry.id));
      if (prev && dailyEntryEditFingerprint(entry) !== dailyEntryEditFingerprint(prev)) {
        return {
          ...prev,
          invoiced: entry.invoiced ?? prev.invoiced,
          invoiceNo: entry.invoiceNo ?? prev.invoiceNo,
        };
      }
      return entry;
    });
    after.state = { ...(after.state || {}), entries: afterEntries };
    afterEntryMap = new Map(afterEntries.map((entry) => [String(entry.id), entry]));

    const required = new Set();
    if (notificationCompanyId === "azartmembran") {
      const removedIds = new Set(current.audit.filter((item) => item.action === "daily_entry_delete_approved" && item.entityId).map((item) => String(item.entityId)));
      if (afterEntries.some((entry) => !beforeEntryMap.has(String(entry.id)) && removedIds.has(String(entry.id)))) {
        return send(res, 409, { error: "Təsdiqlənmiş silinmə geri qaytarıla bilməz. Gündəliyi yeniləyin.", code: "ENTRY_ALREADY_DELETED", revision: current.snapshotRevision });
      }
    }
    const createdEntries = afterEntries.filter((entry) => !beforeEntryMap.has(String(entry.id)));
    const removedEntries = beforeEntries.filter((entry) => !afterEntryMap.has(String(entry.id)));
    const backdatedEntries = createdEntries.filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(String(entry?.date || "")) && String(entry.date) < dailyTodayKey());
    if (backdatedEntries.length) {
      console.error("[daily PUT 409] backdatedEntries:", backdatedEntries.map((entry) => entry.id));
      return send(res, 409, {
        error: "Keçmiş tarixə əməliyyat əlavə edilməsi təsdiq sorğusu ilə göndərilməlidir.",
        code: "ENTRY_APPROVAL_REQUIRED",
        entryIds: backdatedEntries.map((entry) => entry.id),
      });
    }
    if (removedEntries.length) {
      console.error("[daily PUT 409] removedEntries:", removedEntries.map((entry) => entry.id));
      return send(res, 409, {
        error: "Əməliyyat silinməsi təsdiq sorğusu ilə göndərilməlidir.",
        code: "ENTRY_APPROVAL_REQUIRED",
        entryIds: removedEntries.map((entry) => entry.id),
      });
    }
    if (createdEntries.length) required.add("daily.entries.create");
    const directEntryEdits = afterEntries.filter((entry) => {
      const previous = beforeEntryMap.get(String(entry.id));
      return previous && dailyEntryEditFingerprint(entry) !== dailyEntryEditFingerprint(previous);
    });
    if (directEntryEdits.length) {
      console.error("[daily PUT 409] directEntryEdits:", directEntryEdits.map((entry) => entry.id));
      return send(res, 409, {
        error: "Mövcud əməliyyat dəyişiklikləri təsdiq sorğusu ilə göndərilməlidir.",
        code: "ENTRY_APPROVAL_REQUIRED",
        entryIds: directEntryEdits.map((entry) => entry.id),
      });
    }
    if (!same(before.state?.closes || [], after.state?.closes || [])) {
      if (!hasDailyPermission(actor, "daily.day.close")) {
        after.state = { ...(after.state || {}), closes: before.state?.closes || [] };
      } else {
        required.add("daily.day.close");
      }
    }
    const beforeInvoices = Array.isArray(before.invoices) ? before.invoices : [];
    let afterInvoices = Array.isArray(after.invoices) ? after.invoices : [];
    const beforeInvoiceMap = new Map(beforeInvoices.map((invoice) => [String(invoice.id), invoice]));
    const afterInvoiceMap = new Map(afterInvoices.map((invoice) => [String(invoice.id), invoice]));

    if (!hasDailyPermission(actor, "daily.invoices.delete_permanent")) {
      const missingFromServer = beforeInvoices.filter((inv) => !afterInvoiceMap.has(String(inv.id)));
      if (missingFromServer.length > 0) {
        afterInvoices = [...afterInvoices, ...missingFromServer];
        after.invoices = afterInvoices;
        for (const inv of missingFromServer) afterInvoiceMap.set(String(inv.id), inv);
      }
    }

    if (!hasDailyPermission(actor, "daily.invoices.approve")) {
      afterInvoices = afterInvoices.map((inv) => {
        const prev = beforeInvoiceMap.get(String(inv.id));
        if (prev && prev.status === "active") {
          return prev;
        }
        return inv;
      });
      after.invoices = afterInvoices;
    }

    const invoiceIdentityReplacements = findInvoiceIdentityReplacements(beforeInvoices, afterInvoices);
    if (invoiceIdentityReplacements.length) {
      const replacementIds = new Set(invoiceIdentityReplacements.map((i) => String(i.id)));
      afterInvoices = afterInvoices.map((inv) => {
        if (replacementIds.has(String(inv.id))) {
          return {
            ...inv,
            id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          };
        }
        return inv;
      });
      for (const oldInv of invoiceIdentityReplacements) {
        const prev = beforeInvoiceMap.get(String(oldInv.id));
        if (prev && !afterInvoices.some((i) => String(i.id) === String(prev.id))) {
          afterInvoices.push(prev);
        }
      }
      after.invoices = afterInvoices;
      for (const inv of afterInvoices) afterInvoiceMap.set(String(inv.id), inv);
    }

    if (!same(beforeInvoices, afterInvoices)) required.add("daily.invoices.manage");
    if (hasInvoiceApprovalChange(beforeInvoices, afterInvoices)) required.add("daily.invoices.approve");
    if (hasInvoiceRestartChange(beforeInvoices, afterInvoices)) required.add("daily.invoices.restart");
    if (beforeInvoices.some((invoice) => !afterInvoiceMap.has(String(invoice.id)))) required.add("daily.invoices.delete_permanent");

    if (!hasDailyPermission(actor, "daily.directories.manage")) {
      after.peopleList = before.peopleList;
      after.channelList = before.channelList;
      after.categoryList = before.categoryList;
      after.customerList = Array.from(new Set([...(before.customerList || []), ...(after.customerList || [])]));
    } else {
      if (!["peopleList", "channelList", "categoryList", "customerList"].every((key) => same(before[key] || [], after[key] || []))) required.add("daily.directories.manage");
    }

    if (!hasDailyPermission(actor, "daily.settings.manage")) {
      after.rules = before.rules;
      after.cardLimitSettings = before.cardLimitSettings;
    } else {
      if (!same(before.rules || {}, after.rules || {})) required.add("daily.settings.manage");
      if (!same(before.cardLimitSettings || null, after.cardLimitSettings || null)) required.add("daily.settings.manage");
    }

    if (!same(before.customerDebts || {}, after.customerDebts || {}) || !same(before.pastMonthUninvoiced || {}, after.pastMonthUninvoiced || {})) required.add("daily.entries.edit");
    const missing = [...required].filter((permission) => !hasDailyPermission(actor, permission));
    if (missing.length) return send(res, 403, { error: "Bu dəyişiklik üçün icazəniz yoxdur.", permissions: missing });

    const at = new Date().toISOString();
    const by = String(req.authUser?.name || "AriX Daily");
    const detailedAudit = buildDailySnapshotAudit({
      before,
      after,
      actorName: by,
      at,
      idFactory: randomUUID,
    });

    const beforeDraftIds = new Set(beforeInvoices.filter((inv) => inv?.status === "draft").map((inv) => String(inv.id)));
    const newDrafts = afterInvoices.filter((inv) => inv?.status === "draft" && !beforeDraftIds.has(String(inv.id)));
    if (notificationCompanyId !== "azartmembran" && newDrafts.length > 0) {
      const approvers = (current.authUsers || []).filter((user) => user.active !== false && hasDailyPermission(user, "daily.invoices.approve") && String(user.id) !== String(actor.id));
      for (const draft of newDrafts) {
        const notifTitle = "Yeni qaimə təsdiq gözləyir";
        const notifMsg = `${actor.name}: SPF-${draft.invoiceNo} · ${draft.customer}`;
        for (const recipient of approvers) {
          current.notifications.push({
            id: randomUUID(),
            recipientUserId: recipient.id,
            title: notifTitle,
            message: notifMsg,
            type: "daily_invoice_draft_pending",
            relatedId: draft.id,
            createdAt: at,
            createdBy: actor.name,
            readAt: null,
          });
          await sendDailyPushNotification(current, {
            recipientUserId: recipient.id,
            title: notifTitle,
            body: notifMsg,
            type: "daily_invoice_draft_pending",
            relatedId: draft.id,
          });
        }
      }
    }

    const next = normalizeDailyDb({
      supplierReportLastEnd: current.supplierReportLastEnd,
      supplierReportPeriods: current.supplierReportPeriods,
      supplierReportArchive: current.supplierReportArchive,
      snapshot: after,
      snapshotRevision: current.snapshotRevision + 1,
      updatedAt: at,
      updatedBy: by,
      authUsers: current.authUsers,
      authSessions: current.authSessions,
      notifications: current.notifications,
      pushSubscriptions: current.pushSubscriptions,
      entryChangeRequests: current.entryChangeRequests,
      companyJoinCode: current.companyJoinCode,
      permissionSchemaVersion: current.permissionSchemaVersion,
      audit: [
        ...current.audit,
        ...(detailedAudit.length ? detailedAudit : [{ id: randomUUID(), action: "snapshot_saved", at, by, fromRevision: current.snapshotRevision }]),
      ],
    });
    await store.write(next);
    const companyId = req.dailyCompanyId || req.authUser?.activeCompanyId || req.authUser?.companyId || "azartmembran";
    broadcastDailySse(companyId, "snapshot_saved", {
      revision: next.snapshotRevision,
      updatedAt: next.updatedAt,
      updatedBy: next.updatedBy,
    });
    return send(res, 200, {
      data: next.snapshot,
      revision: next.snapshotRevision,
      updatedAt: next.updatedAt,
      updatedBy: next.updatedBy,
    });
  }

  return notFound(res);
}

function applyCors(req, res) {
  const origin = String(req.headers.origin ?? "").trim();
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-credentials", "true");
    res.setHeader("vary", "Origin");
  }
  res.setHeader("access-control-allow-methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
}

function send(res, status, payload) {
  const body = JSON.stringify(res.dailyCompanyId ? dailyImages.project(payload, res.dailyCompanyId) : payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
  });
  res.end(body);
}

function secureTokenMatches(candidate, expected) {
  const left = Buffer.from(String(candidate ?? ""));
  const right = Buffer.from(String(expected ?? ""));
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

function archiveSyncAuthorized(req) {
  return Boolean(ARCHIVE_SYNC_TOKEN) && secureTokenMatches(req.headers["x-arix-sync-token"], ARCHIVE_SYNC_TOKEN);
}

function isExportApprovalDocument(form) {
  return ["proforma", "commercial_invoice", "packing_list"].includes(String(form?.documentType ?? ""));
}

function exportApprovalDocumentNumber(documentType, sourceNumber) {
  const prefix = documentType === "commercial_invoice" ? "CIN" : documentType === "packing_list" ? "PCK" : "PRF";
  return documentNumberFromSource(prefix, sourceNumber);
}

function documentNumberFromSource(prefix, sourceNumber) {
  const suffix = String(sourceNumber || "")
    .trim()
    .toUpperCase()
    .replace(/^(?:ORD|SOF|PRF|CIN|PCK)-?/, "")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${prefix}-${suffix}`;
}

function approvalFormRevisionSnapshot(form) {
  const snapshot = structuredClone(form || {});
  delete snapshot.revisions;
  delete snapshot.exportDocuments;
  delete snapshot.printedByCurrentUser;
  delete snapshot.printedAtForCurrentUser;
  return snapshot;
}

function approvalFormRevisionList(form) {
  return Array.isArray(form?.revisions) ? structuredClone(form.revisions).slice(-100) : [];
}

function appendApprovalFormRevision(revisions, form, { at, by, reason = "" }) {
  const snapshot = approvalFormRevisionSnapshot(form);
  const documentType = ["proforma", "commercial_invoice", "packing_list"].includes(String(snapshot.documentType))
    ? String(snapshot.documentType)
    : "domestic";
  const createdAt = String(at || snapshot.updatedAt || new Date().toISOString());
  const createdBy = String(by || snapshot.updatedBy || "AriX");
  const next = [...(Array.isArray(revisions) ? revisions : [])]
    .filter((revision) => !(revision.documentType === documentType && revision.status === "draft"));
  const signature = JSON.stringify({ documentType, status: snapshot.status, createdAt, snapshot });
  const alreadyStored = next.some((revision) => signature === JSON.stringify({
    documentType: revision.documentType,
    status: revision.status,
    createdAt: revision.createdAt,
    snapshot: revision.form,
  }));
  if (alreadyStored) return next.slice(-100);
  next.push({
    id: randomUUID(),
    documentType,
    status: ["approved", "rejected"].includes(String(snapshot.status)) ? snapshot.status : "draft",
    createdAt,
    createdBy,
    ...(reason ? { reason: String(reason).slice(0, 500) } : {}),
    form: snapshot,
  });
  return next.slice(-100);
}

function updateLatestApprovalRevisionArchive(form) {
  if (!Array.isArray(form?.revisions) || !form.archive) return;
  const documentType = String(form.documentType || "domestic");
  const revision = [...form.revisions].reverse().find((item) => String(item.documentType || "domestic") === documentType && item.status === form.status);
  if (revision?.form) revision.form.archive = structuredClone(form.archive);
}

function archiveRelativePath(order, form = order?.approvalForm) {
  const archive = form?.archive;
  if (!archive?.path) return "";
  const isExport = isExportApprovalDocument(form);
  const root = resolve(isExport ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT);
  const rawPath = String(archive.path);
  const file = resolve(rawPath);
  const child = relative(root, file);
  if (child && !child.startsWith("..") && resolve(root, child) === file) {
    return child.split(/[\\/]+/).filter(Boolean).join("/");
  }
  const normalized = rawPath.replaceAll("\\", "/");
  const section = isExport ? "IHRACAT" : "YURT İÇİ";
  const marker = `/${section}/`;
  const markerIndex = normalized.toLocaleUpperCase("tr").indexOf(marker.toLocaleUpperCase("tr"));
  if (markerIndex < 0) return "";
  const legacyChild = normalized.slice(markerIndex + marker.length).split("/").filter(Boolean).join("/");
  if (!legacyChild || legacyChild.split("/").some((part) => part === ".." || part === ".")) return "";
  return legacyChild;
}

function archiveStoredOnServer(order, form = order?.approvalForm) {
  const archive = form?.archive;
  if (!archive?.path) return false;
  const root = resolve(isExportApprovalDocument(form) ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT);
  const file = resolve(String(archive.path));
  const child = relative(root, file);
  return Boolean(child && !child.startsWith("..") && resolve(root, child) === file);
}

function pathIsWithin(rootPath, filePath) {
  const root = resolve(rootPath);
  const file = resolve(filePath);
  const child = relative(root, file);
  return child === "" || (!child.startsWith("..") && resolve(root, child) === file);
}

function archiveWindowsPath(order, relativePath, form = order?.approvalForm) {
  const root = isExportApprovalDocument(form)
    ? "\\\\ERSARIF\\SharedFolder\\ErsaShare\\IHRACAT"
    : "\\\\ERSARIF\\SharedFolder\\ErsaShare\\YURT İÇİ";
  return `${root}\\${relativePath.replaceAll("/", "\\")}`;
}

function approvalArchiveSyncTargets(order) {
  const root = order?.approvalForm;
  if (!root) return [];
  const candidates = [{ key: "root", form: root }];
  for (const [documentType, form] of Object.entries(root.exportDocuments || {})) {
    if (form?.archive) candidates.push({ key: `document-${documentType}`, form });
  }
  for (const revision of root.revisions || []) {
    if (revision?.form?.archive) candidates.push({ key: `revision-${revision.id}`, form: revision.form });
  }
  const seen = new Set();
  return candidates.filter(({ form }) => {
    const archive = form?.archive;
    if (!archive?.path) return false;
    const signature = `${archive.path}|${archive.archivedAt}`;
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
}

function approvalArchiveSyncTarget(order, key = "root") {
  if (key === "root") return order?.approvalForm || null;
  if (key.startsWith("document-")) return order?.approvalForm?.exportDocuments?.[key.slice("document-".length)] || null;
  if (key.startsWith("revision-")) {
    const revisionId = key.slice("revision-".length);
    return (order?.approvalForm?.revisions || []).find((revision) => String(revision.id) === revisionId)?.form || null;
  }
  return null;
}

async function handleArchiveSync(req, res, parts) {
  if (!archiveSyncAuthorized(req)) return send(res, 401, { error: "Senkronizasyon anahtarı geçersiz." });
  const db = await readDb();
  const syncId = String(parts[1] ?? "");
  const separatorIndex = syncId.indexOf("~");
  const orderId = separatorIndex >= 0 ? syncId.slice(0, separatorIndex) : syncId;
  const targetKey = separatorIndex >= 0 ? syncId.slice(separatorIndex + 1) : "root";

  if (req.method === "GET" && parts[0] === "pending") {
    const data = (db.orderBoard ?? []).flatMap((order) => approvalArchiveSyncTargets(order).flatMap(({ key, form }) => {
      const archive = form.archive;
      const relativePath = archiveRelativePath(order, form);
      if (!relativePath) return [];
      const needsUpload = !archiveStoredOnServer(order, form);
      if (!needsUpload && archive.localSync?.archivedAt === archive.archivedAt) return [];
      return [{
        orderId: `${order.id}~${key}`,
        orderNumber: order.number,
        formNumber: form.number,
        archivedAt: archive.archivedAt,
        filename: archive.filename,
        archiveKind: isExportApprovalDocument(form) ? "export" : "domestic",
        relativePath,
        windowsPath: archive.windowsPath || archiveWindowsPath(order, relativePath, form),
        needsUpload,
      }];
    }));
    return send(res, 200, { data });
  }

  const order = (db.orderBoard ?? []).find((item) => String(item.id) === orderId);
  if (!order) return notFound(res);
  const syncForm = approvalArchiveSyncTarget(order, targetKey);
  const archive = syncForm?.archive;
  const relativePath = archiveRelativePath(order, syncForm);
  if (!archive || !relativePath) return send(res, 404, { error: "Senkronize edilecek PDF bulunamadı." });

  if (req.method === "POST" && parts[0] === "upload") {
    const body = await parseBody(req, 16_000_000);
    if (String(body.archivedAt ?? "") !== String(archive.archivedAt)) {
      return send(res, 409, { error: "PDF bu sırada değişti; güncel sürüm yeniden aktarılmalı." });
    }
    let pdf;
    try {
      pdf = Buffer.from(String(body.pdfBase64 ?? ""), "base64");
    } catch {
      return send(res, 400, { error: "PDF verisi çözülemedi." });
    }
    if (pdf.length < 100 || pdf.length > 10_000_000 || pdf.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return send(res, 400, { error: "Yüklenen dosya geçerli bir PDF değil." });
    }
    const root = resolve(isExportApprovalDocument(syncForm) ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT);
    const destination = resolve(root, ...relativePath.split("/"));
    const destinationChild = relative(root, destination);
    if (!destinationChild || destinationChild.startsWith("..")) return send(res, 403, { error: "Arşiv hedefi geçersiz." });
    const temporary = `${destination}.${randomUUID()}.tmp`;
    try {
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(temporary, pdf, { flag: "wx" });
      await rename(temporary, destination);
    } catch (error) {
      await unlink(temporary).catch(() => {});
      return send(res, 503, { error: `Eski PDF sunucu arşivine alınamadı: ${error.message}` });
    }
    const windowsPath = archiveWindowsPath(order, relativePath, syncForm);
    archive.path = destination;
    archive.relativePath = relativePath;
    archive.windowsPath = windowsPath;
    archive.localSync = {
      archivedAt: archive.archivedAt,
      syncedAt: new Date().toISOString(),
      computer: String(body.computer ?? "").slice(0, 120),
      path: windowsPath,
    };
    await writeDb(db);
    return send(res, 200, { ok: true, data: archive.localSync });
  }

  if (req.method === "GET" && parts[0] === "file") {
    try {
      const pdf = await readFile(resolve(String(archive.path)));
      res.writeHead(200, {
        "content-type": "application/pdf",
        "content-length": pdf.length,
        "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(archive.filename)}`,
        "cache-control": "private, max-age=300",
      });
      return res.end(pdf);
    } catch (error) {
      return send(res, error?.code === "ENOENT" ? 404 : 503, { error: "Arşiv PDF dosyası okunamadı." });
    }
  }

  if (req.method === "POST" && parts[0] === "acknowledge") {
    const body = await parseBody(req);
    if (String(body.archivedAt ?? "") !== String(archive.archivedAt)) {
      return send(res, 409, { error: "PDF bu sırada değişti; güncel sürüm yeniden aktarılacak." });
    }
    archive.localSync = {
      archivedAt: archive.archivedAt,
      syncedAt: new Date().toISOString(),
      computer: String(body.computer ?? "").slice(0, 120),
      path: String(body.path ?? "").slice(0, 1000),
    };
    await writeDb(db);
    return send(res, 200, { ok: true, data: archive.localSync });
  }

  return notFound(res);
}

function notFound(res) {
  send(res, 404, { error: "Not found" });
}

async function parseBody(req, limit = 1_000_000) {
  const body = await parseJsonBody(req, limit);
  return req.dailyCompanyId ? dailyImages.hydrate(body, req.dailyCompanyId) : body;
}

const turkishMonthNames = [
  "", "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

function safeWindowsPathSegment(value) {
  const segment = String(value ?? "").trim();
  if (!segment || segment === "." || segment === ".." || /[<>:"/\\|?*\u0000-\u001f]/.test(segment)) return "";
  return segment.replace(/[. ]+$/g, "").slice(0, 120);
}

function orderArchiveDateParts(date = new Date()) {
  return {
    year: String(date.getFullYear()),
    month: turkishMonthNames[date.getMonth() + 1],
    display: `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`,
  };
}

let pdfRenderEngineInstance;
async function renderOrderApprovalPdf(html) {
  pdfRenderEngineInstance ??= createPdfRenderEngine({
    dataDir: DATA_DIR,
    findBrowserExecutable: findPdfBrowserExecutable,
    execFileAsync,
  });
  return pdfRenderEngineInstance(html);
}

function currentOrderPdfCachePath(order) {
  const form = order?.approvalForm;
  if (!order?.id || !form) return "";
  const versionStamp = `${form.number || ""}:${form.status || ""}:${form.updatedAt || order.updatedAt || ""}`;
  const versionHash = createHash("sha256").update(versionStamp).digest("hex").slice(0, 20);
  return join(DATA_DIR, "pdf-render-cache", `order-${safeWindowsPathSegment(String(order.id))}-${versionHash}.pdf`);
}

async function saveCurrentOrderPdfCache(order, pdf) {
  const cachePath = currentOrderPdfCachePath(order);
  if (!cachePath || !pdf?.length) return;
  await mkdir(join(DATA_DIR, "pdf-render-cache"), { recursive: true }).catch(() => {});
  const tempPath = `${cachePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, pdf).then(() => rename(tempPath, cachePath)).catch(() => unlink(tempPath).catch(() => {}));
}

async function renderOrderApprovalPdfLegacy(html) {
  const source = String(html ?? "");
  if (!source || source.length > 5_000_000) throw new Error("PDF HTML məlumatı etibarsızdır.");
  if (/<\s*(script|iframe|object|embed|link)\b/i.test(source) || /\son[a-z]+\s*=/i.test(source)) {
    throw new Error("PDF HTML məlumatında icazəsiz element var.");
  }
  const jobDirectory = await mkdtemp(join(DATA_DIR, "approval-render-"));
  const htmlPath = join(jobDirectory, "approval.html");
  const pdfPath = join(jobDirectory, "approval.pdf");
  try {
    await writeFile(htmlPath, source, "utf8");
    const browserExecutable = await findPdfBrowserExecutable();
    const browserArguments = [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--no-first-run",
      "--no-pdf-header-footer",
      `--user-data-dir=${join(jobDirectory, "profile")}`,
      `--print-to-pdf=${pdfPath}`,
      new URL(`file:///${htmlPath.replace(/\\/g, "/")}`).href,
    ];
    if (process.platform === "linux") browserArguments.unshift("--no-sandbox", "--disable-dev-shm-usage");
    await execFileAsync(browserExecutable, browserArguments, { windowsHide: true, timeout: 45_000, maxBuffer: 2_000_000 });
    const pdf = await readFile(pdfPath);
    if (!pdf.length || pdf.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("PDF tarayıcısı geçerli bir dosya oluşturamadı.");
    return pdf;
  } finally {
    await rm(jobDirectory, { recursive: true, force: true }).catch(() => {});
  }
}

let exportPdfService;
async function authoritativeExportPdf(order, form, db) {
  exportPdfService ??= createExportPdfAuthority({
    directory: join(DATA_DIR, "export-pdf-cache"),
    render: renderOrderApprovalPdf,
    printSettings: (state) => ({ ...defaultPrintSettings, ...state.companySettings?.printSettings }),
    products: (state) => state.products || [],
  });
  return exportPdfService(order, form, db);
}

async function findPdfBrowserExecutable() {
  if (resolvedPdfBrowserExecutable) return resolvedPdfBrowserExecutable;
  const platformCandidates = process.platform === "win32"
    ? [
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      ]
    : process.platform === "darwin"
      ? [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ]
      : [
          "/usr/bin/google-chrome-stable",
          "/usr/bin/google-chrome",
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
        ];
  const candidates = [...new Set([PDF_BROWSER_EXECUTABLE, ...platformCandidates].filter(Boolean))];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      resolvedPdfBrowserExecutable = candidate;
      return candidate;
    } catch {
      // Try the next supported browser location.
    }
  }
  throw new Error(`PDF tarayıcısı bulunamadı. ARIX_PDF_BROWSER_PATH ayarını yapın. Denenen yollar: ${candidates.join(", ")}`);
}

function escapeEmailHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch));
}

function priceQuoteVerificationCode(quoteNumber, customerId, pricedCount) {
  const seed = `${quoteNumber}:${customerId}:${pricedCount}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `ARX-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

function publicPriceQuotePdfPath(quote) {
  const quoteId = safeWindowsPathSegment(String(quote?.id || ""));
  return quoteId ? join(PRICE_QUOTE_PDF_DIR, `${quoteId}.pdf`) : "";
}

async function verifyPublicPriceQuote(req, res, url) {
  if (req.method !== "GET") return send(res, 405, { error: "Yalnız görüntüleme desteklenir." });
  const requestedCode = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const db = await readDb();
  let match = null;
  for (const customer of db.orderCustomers || []) {
    for (const quote of customer.priceQuotes || []) {
      const code = priceQuoteVerificationCode(quote.quoteNumber, customer.id, Number(quote.pricedCount) || Object.keys(quote.prices || {}).length);
      if (code === requestedCode) {
        match = { customer, quote, code };
        break;
      }
    }
    if (match) break;
  }
  const ok = Boolean(match);
  const quote = match?.quote;
  const customer = match?.customer;
  if (ok && String(url.searchParams.get("format") || "").toLowerCase() === "pdf") {
    const pdfPath = publicPriceQuotePdfPath(quote);
    const pdf = pdfPath ? await readFile(pdfPath).catch(() => null) : null;
    if (!pdf?.length) return send(res, 404, { error: "Bu fiyat teklifi için PDF kaydı henüz hazır değil." });
    const download = url.searchParams.get("download") === "1";
    const safeQuoteNumber = safeWindowsPathSegment(String(quote.quoteNumber || "fiyat-teklifi")) || "fiyat-teklifi";
    res.writeHead(200, {
      "content-type": "application/pdf",
      "content-length": pdf.length,
      "content-disposition": `${download ? "attachment" : "inline"}; filename="AriX-${safeQuoteNumber}.pdf"`,
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    });
    return res.end(pdf);
  }
  const title = ok ? "Belge doğrulandı" : "Belge doğrulanamadı";
  const pdfUrl = `/api/verify-price-quote?code=${encodeURIComponent(requestedCode)}&format=pdf`;
  const sourceKey = String(quote?.priceSource || "DEPO");
  const latestQuote = ok
    ? [...(customer.priceQuotes || [])]
      .filter((item) => String(item?.priceSource || "DEPO") === sourceKey)
      .sort((left, right) => {
        const revisionDiff = (Number(right?.revision) || 0) - (Number(left?.revision) || 0);
        return revisionDiff || String(right?.createdAt || "").localeCompare(String(left?.createdAt || ""));
      })[0]
    : null;
  const isOutdatedRevision = Boolean(ok && latestQuote && String(latestQuote.id) !== String(quote.id));
  const latestCode = isOutdatedRevision
    ? priceQuoteVerificationCode(latestQuote.quoteNumber, customer.id, Number(latestQuote.pricedCount) || Object.keys(latestQuote.prices || {}).length)
    : "";
  const latestVerificationUrl = latestCode
    ? `/api/verify-price-quote?code=${encodeURIComponent(latestCode)}`
    : "";
  const revisionWarningHtml = isOutdatedRevision
    ? `<section class="revision-warning"><div><b>Bu eski bir revizyondur</b><span>Görüntülediğiniz ${escapeEmailHtml(quote.quoteNumber)} yerine güncel sürüm ${escapeEmailHtml(latestQuote.quoteNumber)} kullanılmalıdır.</span></div><a href="${latestVerificationUrl}">Güncel sürüme geç</a></section>`
    : "";
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · AriX</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:20px;background:#f4f7fb;color:#172033;font-family:Inter,Segoe UI,Arial,sans-serif}.card{width:min(980px,100%);margin:auto;padding:28px;border:1px solid #dce3ee;border-radius:20px;background:#fff;box-shadow:0 24px 70px rgba(15,23,42,.12)}.brand{display:flex;align-items:center;gap:10px;color:#4f46e5;font-weight:900}.brand img{width:42px;height:42px;object-fit:contain}.state{margin:24px 0 18px;padding:16px;border-radius:14px;background:${ok ? "#ecfdf5" : "#fff1f2"};color:${ok ? "#047857" : "#be123c"}}h1{margin:0 0 5px;font-size:22px}.state p{margin:0;font-size:13px}.revision-warning{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:-8px 0 18px;padding:14px 16px;border:1px solid #f5c451;border-radius:14px;background:#fffbeb;color:#92400e}.revision-warning div{display:grid;gap:3px}.revision-warning b{font-size:14px}.revision-warning span{font-size:12px}.revision-warning a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 14px;border-radius:10px;background:#d97706;color:#fff;font-size:12px;font-weight:800;text-decoration:none;white-space:nowrap}.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.item{padding:11px;border:1px solid #e6eaf1;border-radius:11px}.item small{display:block;margin-bottom:4px;color:#64748b;font-size:10px;font-weight:800}.item b{font-size:13px;overflow-wrap:anywhere}.pdf-actions{display:flex;gap:10px;margin:18px 0 10px}.pdf-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 16px;border-radius:10px;background:#5145e5;color:#fff;font-size:13px;font-weight:800;text-decoration:none}.pdf-actions a.secondary{border:1px solid #c7d2fe;background:#eef2ff;color:#4338ca}.pdf-frame{width:100%;height:min(72vh,900px);border:1px solid #dce3ee;border-radius:12px;background:#eef2f7}.foot{margin-top:18px;color:#64748b;font-size:11px;text-align:center}@media(max-width:520px){body{padding:10px}.card{padding:18px}.grid{grid-template-columns:1fr}.revision-warning{display:grid}.revision-warning a{width:100%}.pdf-actions{display:grid;grid-template-columns:1fr 1fr}.pdf-frame{height:65vh}}</style></head><body><main class="card"><div class="brand"><img src="https://order.arix.az/arix-icon-192.png" alt="AriX"><span>AriX Sipariş sistemi</span></div><section class="state"><h1>${title}</h1><p>${ok ? "Bu kayıt AriX sistemindeki özgün fiyat teklifi kaydıyla eşleşiyor." : "Bu doğrulama koduyla eşleşen kayıt bulunamadı. Belge değiştirilmiş veya kayıt dışı olabilir."}</p></section>${revisionWarningHtml}${ok ? `<div class="grid"><div class="item"><small>TEKLİF NO</small><b>${escapeEmailHtml(quote.quoteNumber)}</b></div><div class="item"><small>DOĞRULAMA KODU</small><b>${escapeEmailHtml(match.code)}</b></div><div class="item"><small>MÜŞTERİ</small><b>${escapeEmailHtml(quote.customerSnapshot?.name || customer.name)}</b></div><div class="item"><small>REVİZYON</small><b>Rev.${String(quote.revision || 0).padStart(2, "0")}</b></div><div class="item"><small>KAYIT TARİHİ</small><b>${escapeEmailHtml(new Date(quote.createdAt).toLocaleString("tr-TR"))}</b></div><div class="item"><small>ÜRÜN SAYISI</small><b>${escapeEmailHtml(quote.pricedCount)} fiyatlı ürün</b></div></div><div class="pdf-actions"><a href="${pdfUrl}" target="_blank" rel="noopener">PDF'yi aç</a><a class="secondary" href="${pdfUrl}&download=1">PDF'yi indir</a></div><iframe class="pdf-frame" src="${pdfUrl}" title="Fiyat teklifi PDF önizlemesi"></iframe>` : ""}<div class="foot">Salt okunur, herkese açık belge doğrulaması · QR bağlantısını bilen kişiler belgeyi görüntüleyebilir.</div></main></body></html>`;
  res.writeHead(ok ? 200 : 404, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  return res.end(html);
}

function formatFooterNoteHtml(note) {
  return escapeEmailHtml(note).replace(
    /info@arix\.az/g,
    `<a href="mailto:info@arix.az" style="color:#4f46e5 !important;background:none !important;text-decoration:none !important;font-weight:700;">info@arix.az</a>`,
  );
}

function renderAriXEmailHtml({
  badge = "ARIX SİPARİŞ SİSTEMİ",
  title = "",
  greeting = "",
  bodyHtml = "",
  codeBox = "",
  ctaLabel = "",
  ctaUrl = "",
  footerNote = "Bu e-posta otomatik olarak gönderilmiştir. Destek için info@arix.az ile iletişime geçebilirsiniz.",
}) {
  const year = new Date().getFullYear();
  const logoUrl = `${ORDER_PUBLIC_URL}/arix-icon-192.png`;
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeEmailHtml(title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#172033;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dce6ef;box-shadow:0 12px 30px rgba(24,32,51,0.08);">
    <tr>
      <td style="background-color:#fbfdff;padding:18px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="vertical-align:middle;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding-right:10px;vertical-align:middle;">
                    <img src="${logoUrl}" alt="AriX" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:8px;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:15px;font-weight:800;color:#172033;line-height:1.2;white-space:nowrap;">AriX Sipariş sistemi</div>
                    <div style="font-size:11.5px;font-weight:700;color:#3979d6;line-height:1.3;white-space:nowrap;">www.arix.az</div>
                  </td>
                </tr>
              </table>
            </td>
            <td align="right" style="vertical-align:middle;">
              <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#eef2ff;color:#4338ca;font-size:10.5px;font-weight:800;letter-spacing:0.3px;">${escapeEmailHtml(badge)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="height:3px;background:linear-gradient(90deg,#39d5a0 0%,#39d5a0 22%,#5145e5 22%,#5145e5 100%);font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="padding:24px 20px 20px;">
        ${title ? `<h1 style="margin:0 0 14px;font-size:20px;font-weight:800;color:#10213f;line-height:1.25;">${escapeEmailHtml(title)}</h1>` : ""}
        ${greeting ? `<p style="margin:0 0 12px;font-size:15px;font-weight:700;color:#172033;">${escapeEmailHtml(greeting)}</p>` : ""}
        <div style="font-size:14px;line-height:1.6;color:#334155;">
          ${bodyHtml}
        </div>
        ${codeBox ? `
        <div style="margin:20px 0;padding:16px;border-radius:12px;background-color:#eef2ff;border:1.5px dashed #6366f1;text-align:center;">
          <div style="font-size:11px;font-weight:800;color:#4f46e5;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:6px;">DOĞRULAMA KODUNUZ</div>
          <div style="font-size:30px;font-weight:900;color:#1e1b4b;letter-spacing:8px;font-family:'Courier New',Courier,monospace;">${escapeEmailHtml(codeBox)}</div>
        </div>` : ""}
        ${ctaLabel && ctaUrl ? `
        <div style="margin:22px 0 8px;text-align:center;">
          <a href="${escapeEmailHtml(ctaUrl)}" style="display:inline-block;padding:12px 26px;border-radius:10px;background-color:#4f46e5;color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;box-shadow:0 4px 12px rgba(79,70,229,0.25);">${escapeEmailHtml(ctaLabel)}</a>
        </div>` : ""}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 20px 16px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
        ${footerNote ? `<p style="margin:0 0 10px;padding-bottom:10px;border-bottom:1px solid #e2e8f0;font-size:11.5px;color:#64748b;line-height:1.45;text-align:center;">${formatFooterNoteHtml(footerNote)}</p>` : ""}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="font-size:11px;color:#475569;font-weight:700;white-space:nowrap;vertical-align:middle;">
              <img src="${logoUrl}" alt="" width="15" height="15" style="display:inline-block;vertical-align:middle;width:15px;height:15px;border-radius:3px;margin-right:4px;" />
              <span style="vertical-align:middle;">Powered by <b style="color:#172033;">AriX</b> Sipariş sistemi</span>
            </td>
            <td align="right" style="font-size:11px;color:#64748b;white-space:nowrap;vertical-align:middle;">
              Güvenli belge yönetimi &nbsp;|&nbsp; ${year}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendOrderUserCreatedEmail({ user, temporaryPassword, actorName = "Yönetici" }) {
  if (!mailTransport) return false;
  const email = String(user?.email || "").trim().toLocaleLowerCase("en-US");
  if (!email || !email.includes("@")) return false;
  const roleLabels = {
    "Əməkdaş": "Çalışan",
    "Rəhbər": "Yönetici",
    "Satış rəhbəri": "Satış Yöneticisi",
    "Satış": "Satış Temsilcisi",
    "Anbar əməliyyatları": "Depo Görevlisi",
    "Təhvilat": "Teslimat Görevlisi",
    "Maliyyə": "Finans",
    "Sahib": "Şirket Sahibi",
  };
  const roleLabel = roleLabels[user.role] || user.role || "Çalışan";
  const html = renderAriXEmailHtml({
    badge: "HESAP BİLGİLENDİRME",
    title: "AriX Sipariş Sistemi Hesabınız Oluşturuldu",
    greeting: `Merhaba ${user.name || user.username},`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Şirket yöneticiniz (<b>${escapeEmailHtml(actorName)}</b>) tarafından <b>AriX Sipariş Sistemi</b> üzerinde hesabınız tanımlandı. Aşağıdaki giriş bilgileriyle sisteme giriş yapabilirsiniz:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin:14px 0;">
        <tr><td style="padding:5px 0;color:#64748b;font-size:13px;width:140px;"><b>Giriş Adresi:</b></td><td style="padding:5px 0;color:#172033;font-size:13px;font-weight:700;"><a href="${ORDER_PUBLIC_URL}" style="color:#4f46e5;text-decoration:none;">${ORDER_PUBLIC_URL}</a></td></tr>
        <tr><td style="padding:5px 0;color:#64748b;font-size:13px;"><b>Kullanıcı Adı:</b></td><td style="padding:5px 0;color:#172033;font-size:13px;font-weight:800;">@${escapeEmailHtml(user.username || "")} <span style="color:#64748b;font-weight:500;">(veya e-posta adresiniz)</span></td></tr>
        <tr><td style="padding:5px 0;color:#64748b;font-size:13px;"><b>Geçici Şifreniz:</b></td><td style="padding:5px 0;color:#312e81;font-size:14px;font-weight:900;font-family:monospace;">${escapeEmailHtml(temporaryPassword)}</td></tr>
        <tr><td style="padding:5px 0;color:#64748b;font-size:13px;"><b>Rolünüz:</b></td><td style="padding:5px 0;color:#172033;font-size:13px;font-weight:700;">${escapeEmailHtml(roleLabel)}</td></tr>
      </table>
      <p style="margin:12px 0 0;font-size:13px;color:#475569;"><b>Önemli Not:</b> Güvenliğiniz için ilk girişinizde açılacak kayıt ekranından ad-soyadınızı kontrol edip kendinize özel yeni bir şifre belirlemeniz istenecektir.</p>
    `,
    ctaLabel: "AriX Sipariş Sistemine Giriş Yap",
    ctaUrl: ORDER_PUBLIC_URL,
  });
  await mailTransport.sendMail({
    from: SMTP_NOREPLY_FROM,
    replyTo: "info@arix.az",
    to: email,
    subject: "AriX Sipariş Sistemi - Hesabınız Oluşturuldu",
    text: `Merhaba ${user.name || user.username},\n\nŞirket yöneticiniz (${actorName}) tarafından AriX Sipariş Sistemi üzerinde hesabınız tanımlandı. Aşağıdaki giriş bilgileriyle sisteme giriş yapabilirsiniz:\n\nGiriş Adresi: ${ORDER_PUBLIC_URL}\nKullanıcı Adı: @${user.username}\nGeçici Şifreniz: ${temporaryPassword}\nRolünüz: ${roleLabel}\n\nÖnemli Not: Güvenliğiniz için ilk girişinizde açılacak kayıt ekranından ad-soyadınızı kontrol edip kendinize özel yeni bir şifre belirlemeniz istenecektir.\n\nDestek için info@arix.az ile iletişime geçebilirsiniz.\nPowered by AriX Sipariş sistemi - www.arix.az`,
    html,
    headers: { "X-Entity-Ref-ID": randomUUID() },
  });
  return true;
}

async function sendOrderEmailVerificationCodeEmail({ user, email, code }) {
  if (!mailTransport) return false;
  const html = renderAriXEmailHtml({
    badge: "E-POSTA DOĞRULAMA",
    title: "E-posta Doğrulama Kodunuz",
    greeting: `Merhaba ${user?.name || user?.username || ""},`,
    bodyHtml: `
      <p style="margin:0 0 10px;"><b>AriX Sipariş Sistemi</b> hesabınızdaki e-posta adresinizi (<b>${escapeEmailHtml(email)}</b>) doğrulamak için aşağıdaki <b>6 haneli doğrulama kodunu</b> ekrandaki ilgili alana girin:</p>
      <p style="margin:10px 0 0;font-size:12.5px;color:#64748b;">Bu kod <b>15 dakika</b> süreyle geçerlidir. Eğer bu işlemi siz başlatmadıysanız bu e-postayı dikkate almayınız.</p>
    `,
    codeBox: code,
  });
  await mailTransport.sendMail({
    from: SMTP_NOREPLY_FROM,
    replyTo: "info@arix.az",
    to: email,
    subject: `AriX E-posta Doğrulama Kodunuz: ${code}`,
    text: `Merhaba ${user?.name || user?.username || ""},\n\nAriX Sipariş Sistemi hesabınızdaki e-posta adresinizi (${email}) doğrulamak için 6 haneli doğrulama kodunuz:\n\n${code}\n\nBu kod 15 dakika süreyle geçerlidir. Eğer bu işlemi siz başlatmadıysanız bu e-postayı dikkate almayınız.\n\nPowered by AriX Sipariş sistemi - www.arix.az`,
    html,
    headers: { "X-Entity-Ref-ID": randomUUID() },
  });
  return true;
}

async function sendOrderOnboardingCompletedEmail({ user }) {
  if (!mailTransport) return false;
  const email = String(user?.email || "").trim().toLocaleLowerCase("en-US");
  if (!email || !email.includes("@")) return false;
  const html = renderAriXEmailHtml({
    badge: "MOBİL KURULUM REHBERİ",
    title: "Hesabınız Aktif — AriX'i Telefonunuza Kurun",
    greeting: `Tebrikler ${user.name || user.username}, hesabınız başarıyla tamamlandı!`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Artık <b>@${escapeEmailHtml(user.username || "")}</b> kullanıcı adınız (veya e-posta adresiniz) ve belirlediğiniz şifrenizle <b>AriX Sipariş Sistemi</b>'ne giriş yapabilirsiniz.</p>
      <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:16px 0;">
        <div style="font-size:15px;font-weight:800;color:#10213f;margin-bottom:10px;">AriX'i Telefonunuza Uygulama Olarak Nasıl İndirirsiniz?</div>
        <p style="margin:0 0 12px;font-size:13px;color:#475569;">Siparişleri anlık takip etmek ve bildirim almak için AriX'i uygulama mağazasına gerek kalmadan telefonunuzun ana ekranına kurabilirsiniz:</p>
        <div style="margin-bottom:12px;padding:11px 13px;background-color:#ffffff;border-radius:9px;border:1px solid #e2e8f0;">
          <div style="font-weight:800;color:#172033;font-size:13.5px;margin-bottom:4px;">iPhone (iOS — Safari ile):</div>
          <ol style="margin:0;padding-left:18px;font-size:12.8px;color:#334155;line-height:1.55;">
            <li>Telefonunuzdan <b>Safari</b> tarayıcısıyla <a href="${ORDER_PUBLIC_URL}" style="color:#4f46e5;font-weight:700;text-decoration:none;">${ORDER_PUBLIC_URL}</a> adresini açın.</li>
            <li>Ekranın altındaki <b>Paylaş</b> (yukarı ok içeren kare) simgesine dokunun.</li>
            <li>Listeyi aşağı kaydırıp <b>"Ana Ekrana Ekle"</b> seçeneğine dokunun ve sağ üstten <b>Ekle</b> deyin.</li>
          </ol>
        </div>
        <div style="margin-bottom:12px;padding:11px 13px;background-color:#ffffff;border-radius:9px;border:1px solid #e2e8f0;">
          <div style="font-weight:800;color:#172033;font-size:13.5px;margin-bottom:4px;">Android (Chrome ile):</div>
          <ol style="margin:0;padding-left:18px;font-size:12.8px;color:#334155;line-height:1.55;">
            <li>Telefonunuzdan <b>Chrome</b> tarayıcısıyla <a href="${ORDER_PUBLIC_URL}" style="color:#4f46e5;font-weight:700;text-decoration:none;">${ORDER_PUBLIC_URL}</a> adresini açın.</li>
            <li>Sağ üst köşedeki <b>üç nokta (⋮)</b> menüsüne dokunun.</li>
            <li><b>"Uygulamayı Yükle"</b> veya <b>"Ana Ekrana Ekle"</b> seçeneğine dokunup onaylayın.</li>
          </ol>
        </div>
        <div style="padding:10px 12px;background-color:#eef2ff;border-radius:8px;font-size:12.5px;color:#312e81;">
          <b>Bildirimleri Açmayı Unutmayın:</b> Uygulamayı ana ekranınızdan açıp giriş yaptıktan sonra sağ üstteki <b>Zil</b> simgesine dokunarak <b>"Bu cihazda bildirimleri aç"</b> butonuna basın.
        </div>
      </div>
    `,
    ctaLabel: "AriX Sipariş Sistemini Aç",
    ctaUrl: ORDER_PUBLIC_URL,
  });
  await mailTransport.sendMail({
    from: SMTP_NOREPLY_FROM,
    replyTo: "info@arix.az",
    to: email,
    subject: "AriX Hesabınız Aktif - Telefonunuza Uygulama Olarak Kurulum Rehberi",
    text: `Tebrikler ${user.name || user.username}, hesabınız başarıyla tamamlandı!\n\nArtık @${user.username} kullanıcı adınız ve şifrenizle ${ORDER_PUBLIC_URL} adresinden giriş yapabilirsiniz.\n\niPhone Kurulumu: Safari ile ${ORDER_PUBLIC_URL} adresini açın -> Paylaş -> Ana Ekrana Ekle.\nAndroid Kurulumu: Chrome ile ${ORDER_PUBLIC_URL} adresini açın -> Sağ üst üç nokta -> Uygulamayı Yükle / Ana Ekrana Ekle.\n\nKurulumdan sonra sağ üstteki Zil simgesinden bildirimleri açmayı unutmayın.\n\nPowered by AriX Sipariş sistemi - www.arix.az`,
    html,
    headers: { "X-Entity-Ref-ID": randomUUID() },
  });
  return true;
}

async function handleDocumentEmail(req, res) {
  if (req.method !== "POST") return notFound(res);
  if (!mailTransport) {
    return send(res, 503, { error: "E-poçt göndərişi konfiqurasiya edilməyib. ARIX_SMTP_HOST, ARIX_SMTP_USER, ARIX_SMTP_PASS və ARIX_SMTP_FROM ayarlarını əlavə edin." });
  }
  const rateKey = String(req.authUser?.id ?? req.socket.remoteAddress ?? "anonymous");
  const now = Date.now();
  const recent = (mailRateLimits.get(rateKey) ?? []).filter((sentAt) => now - sentAt < 60_000);
  if (recent.length >= 10) return send(res, 429, { error: "Bir dəqiqədə ən çox 10 sənəd göndərilə bilər." });
  const body = await parseBody(req, 16_000_000);
  const to = String(body.to ?? "").trim();
  const subject = String(body.subject ?? "AriX sənədi").replace(/[\r\n]+/g, " ").trim().slice(0, 180);
  const filename = String(body.filename ?? "arix-document.pdf").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 120);
  const pdfBase64 = String(body.pdfBase64 ?? "").replace(/^data:application\/pdf;base64,/, "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return send(res, 400, { error: "Düzgün alıcı e-poçtu daxil edin." });
  if (!pdfBase64 || !/^[A-Za-z0-9+/=\r\n]+$/.test(pdfBase64)) return send(res, 400, { error: "PDF əlavəsi etibarsızdır." });
  const attachment = Buffer.from(pdfBase64, "base64");
  if (attachment.length === 0 || attachment.length > 10_000_000) return send(res, 413, { error: "PDF əlavəsi 10 MB-dan kiçik olmalıdır." });
  if (attachment.subarray(0, 5).toString("ascii") !== "%PDF-") return send(res, 400, { error: "Əlavə PDF formatında deyil." });
  const html = renderAriXEmailHtml({
    badge: "RESMİ BELGE PAYLAŞIMI",
    title: subject,
    greeting: "Sayın İlgili,",
    bodyHtml: `
      <p style="margin:0 0 12px;">Tarafınıza iletilen resmi belge (<b>${escapeEmailHtml(filename)}</b>) bu e-postanın ekinde PDF formatında yer almaktadır.</p>
      <p style="margin:0;font-size:13px;color:#475569;">Sorularınız veya görüşleriniz için bu e-postayı doğrudan yanıtlayabilirsiniz.</p>
    `,
    footerNote: "Bu belge AriX Sipariş Sistemi üzerinden resmi olarak oluşturulmuş ve paylaşılmıştır. Yanıtlarınız info@arix.az adresine iletilir.",
  });
  try {
    await mailTransport.sendMail({
      from: SMTP_INFO_FROM,
      replyTo: "info@arix.az",
      to,
      subject,
      text: `Sayın İlgili,\n\nTarafınıza iletilen resmi belge (${filename}) bu e-postanın ekinde PDF formatında yer almaktadır.\n\nPowered by AriX Sipariş sistemi · www.arix.az`,
      html,
      attachments: [{ filename, content: attachment, contentType: "application/pdf" }],
    });
  } catch (error) {
    console.error("Document email delivery failed", error);
    return send(res, 502, { error: "E-poçt serveri sənədi göndərə bilmədi. SMTP ayarlarını yoxlayın." });
  }
  recent.push(now);
  mailRateLimits.set(rateKey, recent);
  return send(res, 200, { ok: true });
}

const PERMISSION_CATALOG = [
  { key: "dashboard.view", group: "dashboard", action: "view" },
  { key: "products.view", group: "products", action: "view" },
  { key: "products.manage", group: "products", action: "manage" },
  { key: "stock.adjust", group: "products", action: "stock_adjust" },
  { key: "stock.writeoff", group: "products", action: "stock_writeoff" },
  { key: "stock.transfer", group: "products", action: "stock_transfer" },
  { key: "stock.purchase", group: "products", action: "stock_purchase" },
  { key: "stock.loan_purchase", group: "products", action: "stock_loan_purchase" },
  { key: "orders.view", group: "orders", action: "view" },
  { key: "orders.view_all", group: "orders", action: "view_all" },
  { key: "orders.create", group: "orders", action: "create" },
  { key: "orders.approve", group: "orders", action: "approve" },
  { key: "orders.edit", group: "orders", action: "edit" },
  { key: "orders.lock", group: "orders", action: "lock" },
  { key: "orders.prepare", group: "orders", action: "prepare" },
  { key: "orders.merge_ready", group: "orders", action: "merge_ready" },
  { key: "orders.rollback", group: "orders", action: "rollback" },
  { key: "orders.despatch", group: "orders", action: "despatch" },
  { key: "orders.deliver", group: "orders", action: "deliver" },
  { key: "orders.deliver_without_proof", group: "orders", action: "deliver_without_proof" },
  { key: "orders.delete", group: "orders", action: "delete" },
  { key: "orders.days.view", group: "orders", action: "days_view" },
  { key: "orders.days.manage", group: "orders", action: "days_manage" },
  { key: "orders.audit.view", group: "orders", action: "audit_view" },
  { key: "documents.view", group: "documents", action: "view" },
  { key: "documents.create", group: "documents", action: "create" },
  { key: "documents.edit", group: "documents", action: "edit" },
  { key: "documents.delete", group: "documents", action: "delete" },
  { key: "order_forms.view", group: "order_forms", action: "view" },
  { key: "order_forms.view_all", group: "order_forms", action: "view_all" },
  { key: "order_forms.edit", group: "order_forms", action: "edit" },
  { key: "order_forms.approve", group: "order_forms", action: "approve" },
  { key: "order_forms.reject_approved", group: "order_forms", action: "reject_approved" },
  { key: "order_forms.delete_revision", group: "order_forms", action: "delete_revision" },
  { key: "order_forms.export_manage", group: "order_forms", action: "export_manage" },
  { key: "money.view", group: "money", action: "view" },
  { key: "money.manage", group: "money", action: "manage" },
  { key: "counterparties.view", group: "counterparties", action: "view" },
  { key: "counterparties.manage", group: "counterparties", action: "manage" },
  { key: "counterparties.delete_price_quote", group: "counterparties", action: "delete_price_quote" },
  { key: "company.view", group: "company", action: "view" },
  { key: "company.manage", group: "company", action: "manage" },
  { key: "employees.manage", group: "employees", action: "manage" },
  { key: "accounting.view", group: "accounting", action: "view" },
  { key: "accounting.manage", group: "accounting", action: "manage" },
  { key: "reports.view", group: "reports", action: "view" },
  { key: "chat.view", group: "chat", action: "view" },
  { key: "notifications.broadcast", group: "notifications", action: "broadcast" },
  { key: "trash.manage", group: "trash", action: "manage" },
];
const ALL_PERMISSIONS = PERMISSION_CATALOG.map((item) => item.key);
const ROLE_PERMISSIONS = {
  "sahib": ALL_PERMISSIONS,
  "admin": ALL_PERMISSIONS,
  "administrator": ALL_PERMISSIONS,
  "rəhbər": ALL_PERMISSIONS,
  "satış rəhbəri": ["chat.view", "dashboard.view", "products.view", "orders.view", "orders.view_all", "orders.create", "orders.edit", "orders.lock", "orders.merge_ready", "orders.despatch", "documents.view", "documents.create", "documents.edit", "order_forms.view", "order_forms.view_all", "order_forms.edit", "order_forms.approve", "money.view", "counterparties.view", "counterparties.manage", "reports.view"],
  "satış": ["chat.view", "dashboard.view", "products.view", "orders.view", "orders.create", "orders.approve", "orders.edit", "orders.merge_ready", "orders.despatch", "documents.view", "documents.create", "documents.edit", "order_forms.view", "order_forms.edit", "counterparties.view", "counterparties.manage", "reports.view"],
  "anbar əməliyyatları": ["chat.view", "dashboard.view", "products.view", "products.manage", "orders.view", "orders.view_all", "orders.edit", "orders.prepare", "orders.merge_ready", "documents.view", "documents.create", "documents.edit", "reports.view"],
  "təhvilat": ["chat.view", "dashboard.view", "products.view", "orders.view", "orders.view_all", "orders.deliver", "documents.view"],
  "maliyyə": ["chat.view", "dashboard.view", "products.view", "documents.view", "money.view", "money.manage", "counterparties.view", "company.view", "accounting.view", "accounting.manage", "reports.view"],
  "əməkdaş": ["chat.view", "dashboard.view", "products.view", "orders.view", "documents.view", "counterparties.view"],
};

function normalizedRole(role) {
  return String(role ?? "əməkdaş").trim().toLocaleLowerCase("az");
}

function orderWorkflowRole(user) {
  const role = normalizedRole(user?.role);
  if (role === "sahib") return "owner";
  if (["satış", "satış rəhbəri", "satis", "sales"].includes(role)) return "sales";
  if (["anbar əməliyyatları", "anbar", "anbardar", "depo", "depo görevlisi", "warehouse"].includes(role)) return "warehouse";
  if (["təhvilat", "çatdırılma", "teslimat", "delivery"].includes(role)) return "delivery";
  return "viewer";
}

function effectivePermissions(user) {
  if (!user) return AUTH_REQUIRED ? [] : ALL_PERMISSIONS;
  const role = normalizedRole(user.role);
  if (role === "sahib") return ALL_PERMISSIONS;
  const source = Array.isArray(user.permissions) ? user.permissions : (ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS["əməkdaş"]);
  return [...new Set(source.filter((permission) => ALL_PERMISSIONS.includes(permission)))];
}

function hasPermission(user, permission) {
  return effectivePermissions(user).includes(permission);
}

function canViewOrderForms(user) {
  return ["order_forms.view", "order_forms.edit", "order_forms.approve", "order_forms.reject_approved", "order_forms.delete_revision", "order_forms.export_manage"]
    .some((permission) => hasPermission(user, permission));
}

function canManageAssignedExportForm(user, order, form = order?.approvalForm) {
  if (!user || !form || !hasPermission(user, "order_forms.export_manage") || !isExportApprovalDocument(form)) return false;
  const actorId = String(user.id || "");
  const actorName = normalizeSalesRepresentativeName(user.name || "");
  const assignedId = String(form.salesRepresentativeUserId || "");
  const assignedName = normalizeSalesRepresentativeName(form.salesRepresentative || "");
  return assignedId ? assignedId === actorId : Boolean(assignedName && assignedName === actorName);
}

function publicAuthUser(user) {
  if (!user) return null;
  const hasEmail = Boolean(user.email && String(user.email).includes("@"));
  const hasPassword = Boolean(user.passwordHash);
  const isVerified = Boolean(user.emailVerified);
  return {
    id: user.id,
    name: user.name,
    username: user.username || "",
    role: user.role,
    email: user.email || "",
    phone: user.phone || "",
    picture: user.picture || "",
    companyId: user.companyId,
    permissions: effectivePermissions(user),
    passwordEnabled: hasPassword,
    passwordChangeRequired: Boolean(user.passwordChangeRequired),
    onboardingRequired: Boolean(user.passwordChangeRequired || !hasPassword || !hasEmail || !isVerified || user.onboardingRequired),
    emailVerified: isVerified,
    smtpConfigured: Boolean(mailTransport),
    notificationPreferences: user.notificationPreferences ?? { inApp: true, push: true, events: {} },
    notificationPermissions: user.notificationPermissions ?? { events: {} },
  };
}

function publicEmployee(user, pushSubscriptions = []) {
  const userSubscriptions = pushSubscriptions.filter((item) => String(item.userId) === String(user.id));
  const hasEmail = Boolean(user.email && String(user.email).includes("@"));
  const hasPassword = Boolean(user.passwordHash);
  const isVerified = Boolean(user.emailVerified);
  return {
    id: user.id,
    name: user.name,
    username: user.username || "",
    role: user.role,
    email: user.email || "",
    phone: user.phone || "",
    active: user.active !== false,
    invitePending: Boolean(user.inviteCodeHash) && !user.googleSubject,
    googleLinked: Boolean(user.googleSubject),
    lastLoginAt: user.lastLoginAt || null,
    passwordEnabled: hasPassword,
    passwordChangeRequired: Boolean(user.passwordChangeRequired),
    onboardingRequired: Boolean(user.passwordChangeRequired || !hasPassword || !hasEmail || !isVerified || user.onboardingRequired),
    emailVerified: isVerified,
    permissions: effectivePermissions(user),
    notificationPreferences: user.notificationPreferences ?? { inApp: true, push: true, events: {} },
    notificationPermissions: user.notificationPermissions ?? { events: {} },
    pushDeviceCount: userSubscriptions.length,
    pushLastRegisteredAt: userSubscriptions.map((item) => item.createdAt).filter(Boolean).sort().at(-1) || null,
    pushLastError: userSubscriptions.map((item) => item.lastError).filter(Boolean).at(-1) || "",
  };
}

function notificationAllowed(user, type, channel = "inApp") {
  const preferences = user?.notificationPreferences ?? {};
  const permissions = user?.notificationPermissions ?? {};
  return permissions.events?.[type] !== false && preferences[channel] !== false && preferences.events?.[type] !== false;
}

function notificationsPaused(db) {
  return db?.notificationControl?.paused === true;
}

async function addOrderNotification(db, { order, recipient, type, title, message, actor }) {
  if (notificationsPaused(db) || order?.isTest || !recipient || recipient.active === false || String(recipient.id) === String(actor?.id || "")) return;
  db.orderNotifications ??= [];
  if (notificationAllowed(recipient, type, "inApp")) {
    const existing = db.orderNotifications.find((item) => !item.readAt && item.orderId === order.id && item.type === type && item.recipientUserId === recipient.id);
    const value = { id: existing?.id || randomUUID(), orderId: order.id, formNumber: order.approvalForm?.number || "", recipientUserId: recipient.id, recipientName: recipient.name, type, title, message, createdAt: new Date().toISOString(), createdBy: actor?.name || "AriX" };
    if (existing) Object.assign(existing, value); else db.orderNotifications.push(value);
  }
  if (VAPID_PUBLIC_KEY && notificationAllowed(recipient, type, "push")) {
    const payload = JSON.stringify({ title, body: message, orderId: order.id, type, url: "/" });
    const invalidEndpoints = new Set();
    await Promise.all((db.pushSubscriptions || []).filter((entry) => entry.userId === recipient.id).map(async (item) => {
      try {
        await webPush.sendNotification(item.subscription, payload, { TTL: 86_400, urgency: "high", timeout: 5000 });
        item.lastSuccessAt = new Date().toISOString();
        delete item.lastError;
      } catch (error) {
        item.lastError = `${error?.statusCode || "push"}: ${error?.message || "Bildirim gönderilemedi"}`.slice(0, 300);
        item.lastErrorAt = new Date().toISOString();
        if ([404, 410].includes(error?.statusCode)) invalidEndpoints.add(item.endpoint);
      }
    }));
    if (invalidEndpoints.size) db.pushSubscriptions = db.pushSubscriptions.filter((entry) => !invalidEndpoints.has(entry.endpoint));
  }
}

async function notifyUsers(db, order, users, type, title, message, actor) {
  await Promise.all([...new Map(users.filter(Boolean).map((user) => [user.id, user])).values()].map((recipient) => addOrderNotification(db, { order, recipient, type, title, message, actor })));
}

function addDayCloseNotification(db, { recipient, date, title, message, actor }) {
  if (notificationsPaused(db) || !recipient || recipient.active === false) return;
  const type = "day_closed";
  const createdAt = new Date().toISOString();
  db.orderNotifications ??= [];
  if (notificationAllowed(recipient, type, "inApp")) {
    const existing = db.orderNotifications.find((item) =>
      !item.readAt && item.type === type && item.dayKey === date && item.recipientUserId === recipient.id,
    );
    const value = {
      id: existing?.id || randomUUID(), orderId: "", formNumber: "", dayKey: date,
      recipientUserId: recipient.id, recipientName: recipient.name, type, title, message,
      createdAt, createdBy: actor?.name || "AriX",
    };
    if (existing) Object.assign(existing, value); else db.orderNotifications.push(value);
  }
  if (VAPID_PUBLIC_KEY && notificationAllowed(recipient, type, "push")) {
    const payload = JSON.stringify({ title, body: message, type, dayKey: date, url: `/?day=${date}` });
    for (const item of (db.pushSubscriptions || []).filter((entry) => entry.userId === recipient.id)) {
      void webPush.sendNotification(item.subscription, payload, { TTL: 86_400, urgency: "high", timeout: 5000 }).catch(() => {});
    }
  }
}

function sendDayCloseNotifications(db, { date, nextDate, actor, automatic, orders }) {
  const delivered = orders.filter((order) => order.status === "delivered");
  const carried = orders.filter((order) => !["delivered", "fulfilled", "cancelled"].includes(order.status));
  const ready = carried.filter((order) => order.status === "ready");
  const waiting = carried.filter((order) => order.status !== "ready");
  const metrics = delivered.reduce((total, order) => {
    for (const item of order.items || []) {
      const quantity = Math.max(0, Number(item.preparedQuantity ?? item.quantity) || 0);
      const allowance = Math.max(0, Number(item.cutAllowanceMeters) || 0);
      const hasCutAllowance = item.cutAllowanceApplied === true || Number(item.cutPieceCount) > 0 || allowance > 0;
      if (hasCutAllowance) {
        total.pieces += Math.max(1, Number(item.cutPieceCount) || 0);
        total.pieceMeters += quantity;
      } else {
        total.rolls += Math.max(0, Number(item.preparedRollCount) || 0);
        total.fullMeters += quantity;
      }
      total.allowance += allowance;
      total.totalMeters += quantity + allowance;
    }
    return total;
  }, { rolls: 0, pieces: 0, fullMeters: 0, pieceMeters: 0, allowance: 0, totalMeters: 0 });
  const format = (value) => Number(value).toLocaleString("tr-TR", { maximumFractionDigits: 3 });
  const dateLabel = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "long" }).format(new Date(`${date}T12:00:00Z`));
  const nextLabel = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "long" }).format(new Date(`${nextDate}T12:00:00Z`));
  const title = automatic ? `${dateLabel} iş günü otomatik kapatıldı` : `${dateLabel} iş günü kapatıldı`;
  const actorLabel = automatic ? "Sistem tarafından otomatik kapatıldı" : `${actor.name} tarafından kapatıldı`;

  for (const recipient of db.authUsers.filter((user) => user.active !== false)) {
    const role = orderWorkflowRole(recipient);
    const recipientRole = normalizedRole(recipient.role);
    const receivesManagementSummary = role === "owner" || [
      "rəhbər",
      "rehber",
      "admin",
      "administrator",
      "yönetici",
      "yonetici",
      "manager",
    ].includes(recipientRole);
    let message = "";
    if (receivesManagementSummary) {
      message = `${actorLabel}. ${delivered.length} sipariş teslim edildi; ${ready.length} hazır, ${waiting.length} hazırlanmamış sipariş ${nextLabel} gününe devredildi. Teslim toplamı: ${format(metrics.rolls)} rulo, ${format(metrics.totalMeters)} mt.`;
    } else if (role === "warehouse" || hasPermission(recipient, "orders.prepare")) {
      message = `${actorLabel}. ${nextLabel} gününe ${ready.length} hazır ve ${waiting.length} hazırlanmayı bekleyen sipariş devredildi.`;
    } else if (role === "delivery" || hasPermission(recipient, "orders.deliver")) {
      message = `${actorLabel}. ${ready.length} hazır sipariş teslim edilmeden ${nextLabel} gününe devredildi.`;
    } else {
      const relevant = orders.filter((order) => orderActivityRecipients(db, order).some((user) => String(user.id) === String(recipient.id)));
      if (!relevant.length) continue;
      const ownDelivered = relevant.filter((order) => order.status === "delivered").length;
      const ownCarried = relevant.filter((order) => !["delivered", "fulfilled", "cancelled"].includes(order.status)).length;
      message = `${actorLabel}. Müşterilerinizden ${ownDelivered} sipariş teslim edildi, ${ownCarried} sipariş ${nextLabel} gününe devredildi.`;
    }
    addDayCloseNotification(db, { recipient, date, title, message, actor });
  }
}

function orderActivityRecipients(db, order) {
  const customer = (db.orderCustomers || []).find(
    (item) =>
      String(item.name || "").trim().toLocaleLowerCase("tr") ===
      String(order.customerName || "").trim().toLocaleLowerCase("tr"),
  );
  const ids = new Set(
    [
      order.createdByUserId,
      order.approvalForm?.salesRepresentativeUserId,
      customer?.salesRepresentativeUserId,
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  );
  const names = new Set(
    [
      order.createdBy,
      order.approvalForm?.salesRepresentative,
      customer?.salesRepresentative,
    ]
      .map((value) => normalizeSalesRepresentativeName(value || ""))
      .filter(Boolean),
  );
  return db.authUsers.filter(
    (user) =>
      orderWorkflowRole(user) === "owner" ||
      ids.has(String(user.id)) ||
      names.has(normalizeSalesRepresentativeName(user.name || "")),
  );
}

function backfillTodayDeliveredNotifications(db, date = orderDayKey()) {
  let created = 0;
  for (const order of db.orderBoard || []) {
    if (order.status !== "delivered" || !order.deliveredAt) continue;
    const deliveryDate = order.businessDate || orderDayKey(new Date(order.deliveredAt));
    if (deliveryDate !== date) continue;
    const deliveredBy = String(order.deliveredBy || "Teslimat ekibi").trim();
    const actor = (db.authUsers || []).find(
      (user) =>
        normalizeSalesRepresentativeName(user.name || "") ===
        normalizeSalesRepresentativeName(deliveredBy),
    );
    for (const recipient of orderActivityRecipients(db, order)) {
      if (actor && String(recipient.id) === String(actor.id)) continue;
      const exists = (db.orderNotifications || []).some(
        (item) =>
          item.orderId === order.id &&
          item.type === "order_delivered" &&
          String(item.recipientUserId || "") === String(recipient.id),
      );
      if (exists) continue;
      addOrderNotification(db, {
        order,
        recipient,
        type: "order_delivered",
        title: "Sipariş teslim edildi",
        message: `${deliveredBy} tarafından teslim edildi · ${order.number} · ${order.customerName}`,
        actor,
      });
      created += 1;
    }
  }
  return created;
}

async function broadcastNotification(db, { title, message, type, actor, recipientUserIds = [] }) {
  if (notificationsPaused(db)) return { recipients: 0, pushed: 0, paused: true };
  db.orderNotifications ??= [];
  db.pushSubscriptions ??= [];
  const targetIdSet = new Set((Array.isArray(recipientUserIds) ? recipientUserIds : []).map((value) => String(value || "").trim()).filter(Boolean));
  const recipients = db.authUsers.filter((user) => (
    user.active !== false
    && user.companyId === actor.companyId
    && (!targetIdSet.size || targetIdSet.has(String(user.id)))
  ));
  let pushed = 0;
  const invalidEndpoints = new Set();
  for (const recipient of recipients) {
    if (targetIdSet.size || notificationAllowed(recipient, type, "inApp")) {
      db.orderNotifications.push({ id: randomUUID(), orderId: "", formNumber: "", recipientUserId: recipient.id, recipientName: recipient.name, type, title, message, createdAt: new Date().toISOString(), createdBy: actor.name || "AriX" });
    }
    if (!VAPID_PUBLIC_KEY || (!targetIdSet.size && !notificationAllowed(recipient, type, "push"))) continue;
    const payload = JSON.stringify({ title, body: message, type, url: "/" });
    for (const item of db.pushSubscriptions.filter((entry) => entry.userId === recipient.id)) {
      try {
        await webPush.sendNotification(item.subscription, payload, { TTL: 86_400, urgency: "high", timeout: 5000 });
        pushed += 1;
      } catch (error) {
        if ([404, 410].includes(error?.statusCode)) invalidEndpoints.add(item.endpoint);
      }
    }
  }
  if (invalidEndpoints.size) db.pushSubscriptions = db.pushSubscriptions.filter((entry) => !invalidEndpoints.has(entry.endpoint));
  return { recipients: recipients.length, pushed };
}

function passwordDigest(password, salt = randomBytes(16).toString("hex")) {
  const digest = scryptSync(String(password), salt, 64).toString("hex");
  return { salt, digest };
}

function setPassword(user, password, requireChange = false) {
  const { salt, digest } = passwordDigest(password);
  user.passwordSalt = salt;
  user.passwordHash = digest;
  user.passwordChangeRequired = requireChange;
}

function validPassword(user, password) {
  if (!user?.passwordSalt || !user?.passwordHash || !password) return false;
  const actual = Buffer.from(passwordDigest(password, user.passwordSalt).digest, "hex");
  const expected = Buffer.from(user.passwordHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function passwordPolicyError(password) {
  const value = String(password || "");
  if (value.length < 8) return "Şifrə ən az 8 simvol olmalıdır.";
  if (!/\p{Lu}/u.test(value) || !/\p{Ll}/u.test(value) || !/\d/u.test(value)) {
    return "Şifrədə ən az bir böyük hərf, bir kiçik hərf və bir rəqəm olmalıdır.";
  }
  return "";
}

function createTemporaryPassword() {
  return `Ax1!${randomBytes(6).toString("base64url")}`;
}

function dailyPasswordResetTokenHash(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

function pruneDailyPasswordResetTokens(db, now = Date.now()) {
  db.passwordResetTokens = (Array.isArray(db.passwordResetTokens) ? db.passwordResetTokens : [])
    .filter((item) => item?.tokenHash && Number.isFinite(new Date(item.expiresAt).getTime()) && new Date(item.expiresAt).getTime() > now)
    .slice(-200);
}

async function sendDailyPasswordReset(email, requestedBy = "", requestedCompanyId = "") {
  if (!mailTransport) throw new Error("Şifrə sıfırlama e-poçtu hələ hazır deyil.");
  const normalizedEmail = String(email || "").trim().toLocaleLowerCase("en-US");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const matches = [];
  const companyIds = requestedCompanyId && DAILY_COMPANIES[requestedCompanyId]
    ? [requestedCompanyId]
    : Object.keys(DAILY_COMPANIES);

  for (const companyId of companyIds) {
    const store = getDailyStateStore(companyId);
    const db = await store.read();
    const user = db.authUsers.find((item) => item.active !== false && item.joinPending !== true && String(item.email || "").trim().toLocaleLowerCase("en-US") === normalizedEmail);
    if (!user) continue;
    const token = randomBytes(32).toString("base64url");
    const tokenHash = dailyPasswordResetTokenHash(token);
    pruneDailyPasswordResetTokens(db, now.getTime());
    db.passwordResetTokens = db.passwordResetTokens.filter((item) => String(item.userId) !== String(user.id));
    db.passwordResetTokens.push({ id: randomUUID(), userId: user.id, tokenHash, createdAt: now.toISOString(), expiresAt });
    db.audit.push({ id: randomUUID(), action: "daily_password_reset_requested", at: now.toISOString(), by: requestedBy || user.name || "Sistem", target: user.email || user.name });
    matches.push({ store, db, companyId, token });
  }

  if (!matches.length) return false;
  await Promise.all(matches.map(({ store, db }) => store.write(normalizeDailyDb(db))));
  await Promise.all(matches.map(({ companyId, token }) => {
    const link = `${DAILY_PUBLIC_URL}/?reset=${encodeURIComponent(token)}&company=${encodeURIComponent(companyId)}`;
    return mailTransport.sendMail({
      from: SMTP_FROM,
      to: normalizedEmail,
      subject: "AriX Daily şifrə sıfırlama",
      text: `AriX Daily şifrənizi yeniləmək üçün bu bağlantını açın:\n${link}\n\nBağlantı 30 dəqiqə qüvvədədir. Bu istəyi siz etməmisinizsə, e-poçtu nəzərə almayın.`,
    });
  }));
  return true;
}

async function confirmDailyPasswordReset(token, password, companyId = "") {
  if (!DAILY_COMPANIES[companyId]) return false;
  const tokenHash = dailyPasswordResetTokenHash(token);
  const now = Date.now();
  const store = getDailyStateStore(companyId);
  const db = await store.read();
  pruneDailyPasswordResetTokens(db, now);
  const reset = db.passwordResetTokens.find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt).getTime() > now);
  if (!reset) return false;
  const user = db.authUsers.find((item) => String(item.id) === String(reset.userId) && item.active !== false && item.joinPending !== true);
  if (!user) return false;
  setPassword(user, password, false);
  user.passwordResetAt = new Date(now).toISOString();
  db.passwordResetTokens = db.passwordResetTokens.filter((item) => item.tokenHash !== tokenHash && String(item.userId) !== String(user.id));
  db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(user.id));
  db.audit.push({ id: randomUUID(), action: "daily_password_reset_completed", at: new Date(now).toISOString(), by: user.name || "İstifadəçi", target: user.email || user.name });
  await store.write(normalizeDailyDb(db));
  return true;
}

function createSixDigitCode() {
  return String(100000 + (randomBytes(4).readUInt32BE(0) % 900000));
}

function normalizeVerificationCode(value) {
  const digitMap = {
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  };
  return String(value ?? "")
    .replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit] || "")
    .replace(/\D/g, "")
    .slice(0, 6);
}

function pruneOrderPasswordResetTokens(db, now = Date.now()) {
  db.passwordResetTokens = (Array.isArray(db.passwordResetTokens) ? db.passwordResetTokens : [])
    .filter((item) => (item?.tokenHash || item?.codeHash) && Number.isFinite(new Date(item.expiresAt).getTime()) && new Date(item.expiresAt).getTime() > now)
    .slice(-200);
}

function pruneEmailVerificationCodes(db, now = Date.now()) {
  db.emailVerificationCodes = (Array.isArray(db.emailVerificationCodes) ? db.emailVerificationCodes : [])
    .filter((item) => item?.codeHash && Number.isFinite(new Date(item.expiresAt).getTime()) && new Date(item.expiresAt).getTime() > now)
    .slice(-200);
}

async function sendOrderPasswordReset(db, user, requestedBy = "") {
  if (!mailTransport) throw new Error("Şifre sıfırlama e-postası henüz hazır değil (SMTP yapılandırılmamış).");
  const email = String(user?.email || "").trim().toLocaleLowerCase("en-US");
  if (!email || user?.active === false || user?.joinPending === true) return false;
  const now = new Date();
  const token = randomBytes(32).toString("base64url");
  const code = createSixDigitCode();
  pruneOrderPasswordResetTokens(db, now.getTime());
  db.passwordResetTokens = db.passwordResetTokens.filter((item) => String(item.userId) !== String(user.id));
  db.passwordResetTokens.push({
    id: randomUUID(), userId: user.id, email, companyId: user.companyId || "ersa-folyo",
    tokenHash: dailyPasswordResetTokenHash(token),
    codeHash: dailyPasswordResetTokenHash(code),
    createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
  });
  await writeDb(db);
  const link = `${ORDER_PUBLIC_URL}/?reset=${encodeURIComponent(token)}`;
  const html = renderAriXEmailHtml({
    badge: "GÜVENLİK · ŞİFRE SIFIRLAMA",
    title: "Şifre Sıfırlama Kodunuz ve Bağlantınız",
    greeting: `Merhaba ${user.name || user.username || ""},`,
    bodyHtml: `
      <p style="margin:0 0 10px;"><b>AriX Sipariş Sistemi</b> hesabınız için şifre yenileme talebinde bulundunuz. Giriş ekranındaki kod alanına aşağıdaki <b>6 haneli doğrulama kodunu</b> girebilir veya doğrudan aşağıdaki butona tıklayarak yeni şifrenizi belirleyebilirsiniz:</p>
      <p style="margin:10px 0 0;font-size:12.5px;color:#64748b;">Bu kod ve bağlantı <b>30 dakika</b> süreyle geçerlidir. Eğer şifre sıfırlama talebini siz yapmadıysanız hesabınız güvendedir, bu e-postayı dikkate almayınız.</p>
    `,
    codeBox: code,
    ctaLabel: "Şifremi Yenile",
    ctaUrl: link,
  });
  await mailTransport.sendMail({
    from: SMTP_NOREPLY_FROM,
    replyTo: "info@arix.az",
    to: email,
    subject: `AriX Şifre Sıfırlama Kodunuz: ${code}`,
    text: `Merhaba ${user.name || ""},\n\nAriX Sipariş Sistemi şifrenizi yenilemek için 6 haneli doğrulama kodunuz:\n\n${code}\n\nGiriş ekranındaki kod alanına bu kodu girebilir veya doğrudan aşağıdaki bağlantıyı açabilirsiniz:\n${link}\n\nBu kod ve bağlantı 30 dakika geçerlidir. Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın.\n\nPowered by AriX Sipariş sistemi - www.arix.az`,
    html,
    headers: { "X-Entity-Ref-ID": randomUUID() },
  });
  return true;
}

async function confirmOrderPasswordReset(db, token, password, email = "", code = "") {
  const now = Date.now();
  pruneOrderPasswordResetTokens(db, now);
  let reset = null;
  if (token && token.length >= 20) {
    const tokenHash = dailyPasswordResetTokenHash(token);
    reset = db.passwordResetTokens.find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt).getTime() > now);
  } else if (code && email) {
    const normalizedEmail = String(email).trim().toLocaleLowerCase("en-US");
    const codeHash = dailyPasswordResetTokenHash(String(code).trim());
    reset = db.passwordResetTokens.find((item) =>
      item.codeHash === codeHash &&
      String(item.email || "").toLocaleLowerCase("en-US") === normalizedEmail &&
      new Date(item.expiresAt).getTime() > now
    );
  }
  if (!reset) return false;
  const user = db.authUsers.find((item) => String(item.id) === String(reset.userId) && String(item.companyId || "ersa-folyo") === String(reset.companyId || "ersa-folyo") && item.active !== false && item.joinPending !== true);
  if (!user) return false;
  setPassword(user, password, false);
  user.onboardingRequired = false;
  user.emailVerified = true;
  user.passwordResetAt = new Date(now).toISOString();
  db.passwordResetTokens = db.passwordResetTokens.filter((item) => String(item.userId) !== String(user.id));
  db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(user.id));
  await writeDb(db);
  return true;
}

function inviteCodeHash(code) {
  return createHash("sha256").update(String(code).trim().toUpperCase()).digest("hex");
}

function createInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(24);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
}

function canManageEmployees(user) {
  return hasPermission(user, "employees.manage");
}

function sessionHash(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

function cookieMap(req) {
  return Object.fromEntries(String(req.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const separator = part.indexOf("=");
      if (separator < 0) return [part, ""];
      return [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))];
    }));
}

function requestAuthUser(req, db) {
  const token = cookieMap(req)[SESSION_COOKIE];
  if (!token) return null;
  const hash = sessionHash(token);
  const session = db.authSessions.find((item) => item.tokenHash === hash && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return null;
  return db.authUsers.find((user) => String(user.id) === String(session.userId) && user.active !== false) ?? null;
}

function secureRequest(req) {
  return (
    req.headers["x-forwarded-proto"] === "https" ||
    String(req.headers["cf-visitor"] || "").includes('"https"') ||
    Boolean(req.socket?.encrypted) ||
    process.env.NODE_ENV === "production"
  );
}

function setSessionCookie(req, res, token, maxAgeSeconds) {
  const secure = secureRequest(req) ? "; Secure" : "";
  const maxAge = Number.isFinite(maxAgeSeconds) ? `; Max-Age=${maxAgeSeconds}` : "";
  res.setHeader("set-cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${maxAge}${secure}`);
}

function createSession(req, db, user, remember = false) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const ttl = remember ? SESSION_TTL_MS : SESSION_SHORT_TTL_MS;
  const expiresAt = new Date(now.getTime() + ttl);
  db.authSessions = db.authSessions.filter((session) => new Date(session.expiresAt).getTime() > Date.now());
  db.authSessions.push({
    id: randomUUID(),
    userId: user.id,
    tokenHash: sessionHash(token),
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ip: String(req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "").split(",")[0].trim(),
    userAgent: String(req.headers["user-agent"] ?? "").slice(0, 300),
  });
  const userSessions = db.authSessions.filter((session) => String(session.userId) === String(user.id));
  if (userSessions.length > 30) {
    const keep = new Set(userSessions.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt))).slice(0, 30).map((session) => session.id));
    db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(user.id) || keep.has(session.id));
  }
  return { token, expiresAt, ttl, remember };
}

function dailyPublicUser(user, availableCompanies = [], activeCompany = null) {
  if (!user) return null;
  const companyKey = user.activeCompanyId === "sparexpert" || user.companyId === "sparexpert" ? "sparexpert" : "azartmembran";
  const comp = activeCompany || DAILY_COMPANIES[companyKey] || DAILY_COMPANIES.azartmembran;
  const companies = Array.isArray(availableCompanies) && availableCompanies.length > 0
    ? availableCompanies
    : [{ id: comp.id, name: comp.name, features: comp.features }];
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    email: user.email,
    picture: user.picture || "",
    permissions: effectiveDailyPermissions(user),
    companyId: comp.id,
    company: {
      id: comp.id,
      name: comp.name,
      features: comp.features,
    },
    availableCompanies: companies,
  };
}

async function getAvailableCompaniesForUser(email) {
  if (!email) return [];
  const cleanEmail = String(email).trim().toLocaleLowerCase("en-US");
  const list = [];
  for (const [id, comp] of Object.entries(DAILY_COMPANIES)) {
    const db = await getDailyStateStore(id).read({ clone: false });
    // A person can work for more than one company, but each company must have
    // independently created and activated that person's user record.
    const found = db.authUsers?.some(
      (u) => String(u.email || "").trim().toLocaleLowerCase("en-US") === cleanEmail && u.active !== false && u.joinPending !== true
    );
    if (found) list.push({ id: comp.id, name: comp.name, features: comp.features });
  }
  return list;
}

async function findDailySessionAndUser(req) {
  const token = cookieMap(req)[DAILY_SESSION_COOKIE];
  if (!token) return null;
  const hash = sessionHash(token);
  const now = Date.now();

  for (const companyId of ["sparexpert", "azartmembran"]) {
    const store = getDailyStateStore(companyId);
    const db = await store.read({ clone: String(req.url || "").startsWith("/api/daily-auth/") && databaseReadContext.getStore()?.clone !== false });
    const session = db.authSessions?.find(
      (item) => item.tokenHash === hash && new Date(item.expiresAt).getTime() > now
    );
    if (session) {
      const activeCompanyId = normalizeDailyCompanyId(session.activeCompanyId || session.companyId || companyId);
      const activeStore = getDailyStateStore(activeCompanyId);
      const activeDb = await activeStore.read({ clone: String(req.url || "").startsWith("/api/daily-auth/") && databaseReadContext.getStore()?.clone !== false });
      let user = activeDb.authUsers?.find(
        (u) => (String(u.id) === String(session.userId) || (u.email && session.userEmail && String(u.email).toLocaleLowerCase("en-US") === String(session.userEmail).toLocaleLowerCase("en-US"))) &&
               u.active !== false && u.joinPending !== true
      );
      if (!user && activeCompanyId === companyId) {
        user = db.authUsers?.find(
          (u) => String(u.id) === String(session.userId) && u.active !== false && u.joinPending !== true
        );
      }
      if (user) {
        const availableCompanies = await getAvailableCompaniesForUser(user.email);
        return {
          user: { ...user, activeCompanyId },
          session,
          companyId,
          activeCompanyId,
          store: activeStore,
          db: activeDb,
          sessionStore: store,
          sessionDb: db,
          availableCompanies,
        };
      }
    }
  }
  return null;
}

function requestDailyAuthUser(req, db) {
  const token = cookieMap(req)[DAILY_SESSION_COOKIE];
  if (!token) return null;
  const hash = sessionHash(token);
  const session = db.authSessions.find((item) => item.tokenHash === hash && new Date(item.expiresAt).getTime() > Date.now());
  if (!session) return null;
  return db.authUsers.find((user) => String(user.id) === String(session.userId) && user.active !== false && user.joinPending !== true) ?? null;
}

function setDailySessionCookie(req, res, token, maxAgeSeconds) {
  const secure = secureRequest(req) ? "; Secure" : "";
  const maxAge = Number.isFinite(maxAgeSeconds) ? `; Max-Age=${maxAgeSeconds}` : "";
  res.setHeader("set-cookie", `${DAILY_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${maxAge}${secure}`);
}

function createDailySession(req, db, user, remember = false, activeCompanyId = null) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const ttl = remember ? SESSION_TTL_MS : SESSION_SHORT_TTL_MS;
  const expiresAt = new Date(now.getTime() + ttl);
  db.authSessions = (db.authSessions || []).filter((session) => new Date(session.expiresAt).getTime() > Date.now());
  db.authSessions.push({
    id: randomUUID(),
    userId: user.id,
    userEmail: user.email || null,
    companyId: user.companyId || "azartmembran",
    activeCompanyId: activeCompanyId || user.activeCompanyId || user.companyId || "azartmembran",
    tokenHash: sessionHash(token),
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ip: String(req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "").split(",")[0].trim(),
    userAgent: String(req.headers["user-agent"] ?? "").slice(0, 300),
  });
  return { token, expiresAt, ttl, remember };
}

async function handleDailyAuth(req, res, parts) {
  const action = parts[0] ?? "config";

  if (req.method === "GET" && action === "config") {
    return send(res, 200, { data: { enabled: Boolean(GOOGLE_CLIENT_ID), required: true, googleClientId: GOOGLE_CLIENT_ID } });
  }

  if (req.method === "POST" && action === "password-reset-request") {
    const body = await parseBody(req);
    const email = String(body.email || "").trim().toLocaleLowerCase("en-US");
    // Return the same answer for every address, so this endpoint cannot be
    // used to discover who has a Daily account.
    const response = { ok: true, message: "Bu e-poçt qeydiyyatlıdırsa, şifrə yeniləmə bağlantısı göndərildi." };
    if (!email.includes("@")) return send(res, 200, response);
    if (!mailTransport) return send(res, 503, { error: "Şifrə sıfırlama e-poçtu hələ hazır deyil." });
    const rateKey = `${String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim()}:${email}`;
    const recent = (dailyPasswordResetRateLimits.get(rateKey) || []).filter((at) => Date.now() - at < 60 * 60 * 1000);
    if (recent.length >= 3) return send(res, 200, response);
    recent.push(Date.now());
    dailyPasswordResetRateLimits.set(rateKey, recent);
    try {
      await sendDailyPasswordReset(email, "Şifrə sıfırlama");
    } catch (error) {
      console.error("Daily password reset mail failed", error);
      return send(res, 502, { error: "Şifrə sıfırlama e-poçtu göndərilə bilmədi. Bir az sonra yenidən cəhd edin." });
    }
    return send(res, 200, response);
  }

  if (req.method === "POST" && action === "password-reset-confirm") {
    const body = await parseBody(req);
    const token = String(body.token || "").trim();
    const password = String(body.password || "");
    const companyId = String(body.companyId || "").trim();
    if (token.length < 20) return send(res, 400, { error: "Şifrə yeniləmə bağlantısı düzgün deyil." });
    const passwordError = passwordPolicyError(password);
    if (passwordError) return send(res, 400, { error: passwordError });
    const changed = await confirmDailyPasswordReset(token, password, companyId);
    if (!changed) return send(res, 400, { error: "Bu şifrə yeniləmə bağlantısının vaxtı bitib və ya artıq istifadə olunub." });
    return send(res, 200, { ok: true });
  }

  if (req.method === "GET" && action === "session") {
    const sessionInfo = await findDailySessionAndUser(req);
    if (!sessionInfo?.user) {
      return send(res, 200, { data: null, authenticationRequired: true });
    }
    const comp = DAILY_COMPANIES[sessionInfo.activeCompanyId] || DAILY_COMPANIES.azartmembran;
    return send(res, 200, {
      data: dailyPublicUser(sessionInfo.user, sessionInfo.availableCompanies, comp),
      authenticationRequired: true,
    });
  }

  if (req.method === "POST" && action === "switch-company") {
    const sessionInfo = await findDailySessionAndUser(req);
    if (!sessionInfo?.user) return send(res, 401, { error: "Sessiya tapılmadı." });
    const body = await parseBody(req);
    const targetCompanyId = String(body.companyId || "").trim().toLocaleLowerCase("en-US");
    if (!DAILY_COMPANIES[targetCompanyId]) return send(res, 400, { error: "Şirkət düzgün deyil." });
    const available = sessionInfo.availableCompanies || [];
    const allowed = available.some((company) => company.id === targetCompanyId);
    if (!allowed) return send(res, 403, { error: "Bu şirkətə keçid icazəniz yoxdur." });

    const targetStore = getDailyStateStore(targetCompanyId);
    const targetDb = await targetStore.read();
    const targetUser = targetDb.authUsers?.find(
      (u) => u.active !== false && u.joinPending !== true &&
        String(u.email || "").trim().toLocaleLowerCase("en-US") === String(sessionInfo.user.email || "").trim().toLocaleLowerCase("en-US")
    );
    if (!targetUser) return send(res, 403, { error: "Bu şirkətə keçid icazəniz yoxdur." });
    sessionInfo.session.activeCompanyId = targetCompanyId;
    await sessionInfo.sessionStore.write(normalizeDailyDb(sessionInfo.sessionDb));
    const comp = DAILY_COMPANIES[targetCompanyId];
    return send(res, 200, {
      data: dailyPublicUser(targetUser || sessionInfo.user, available, comp),
      activeCompanyId: targetCompanyId,
    });
  }

  if (req.method === "POST" && action === "password") {
    const body = await parseBody(req);
    const email = String(body.email ?? "").trim().toLocaleLowerCase("en-US");
    const password = String(body.password ?? "");

    let matchedUser = null;
    let matchedStore = null;
    let matchedDb = null;
    let matchedCompanyId = null;

    for (const companyId of ["sparexpert", "azartmembran"]) {
      const store = getDailyStateStore(companyId);
      const db = await store.read();
      const user = db.authUsers.find((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email);
      if (user && validPassword(user, password)) {
        matchedUser = user;
        matchedStore = store;
        matchedDb = db;
        matchedCompanyId = companyId;
        break;
      }
    }

    if (!matchedUser) {
      for (const companyId of ["sparexpert", "azartmembran"]) {
        const db = await getDailyStateStore(companyId).read();
        const user = db.authUsers.find((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email);
        if (user?.joinPending === true) return send(res, 202, { pending: true });
      }
      return send(res, 401, { error: "E-poçt və ya şifrə yanlışdır." });
    }

    if (matchedUser.joinPending === true) return send(res, 202, { pending: true });
    if (matchedUser.active === false) return send(res, 403, { error: "Hesab aktiv deyil." });

    matchedUser.lastLoginAt = new Date().toISOString();
    const session = createDailySession(req, matchedDb, matchedUser, body.remember === true, matchedCompanyId);
    await matchedStore.write(normalizeDailyDb(matchedDb));
    setDailySessionCookie(req, res, session.token, Math.floor(session.ttl / 1000));
    const availableCompanies = await getAvailableCompaniesForUser(matchedUser.email);
    const comp = DAILY_COMPANIES[matchedCompanyId];
    return send(res, 200, {
      data: dailyPublicUser(matchedUser, availableCompanies, comp),
      expiresAt: session.expiresAt.toISOString(),
    });
  }

  if (req.method === "POST" && action === "register") {
    const body = await parseBody(req);
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLocaleLowerCase("en-US");
    const password = String(body.password ?? "");
    const companyCode = String(body.companyCode ?? "").trim().toUpperCase();
    if (!name || !email.includes("@")) return send(res, 400, { error: "Ad soyad və düzgün e-poçt məcburidir." });
    const passwordError = passwordPolicyError(password);
    if (passwordError) return send(res, 400, { error: passwordError });

    const target = await findDailyJoinCodeCompany(companyCode);
    if (!target) return send(res, 403, { error: "Daily dəvət kodu yanlışdır." });
    const { companyId: targetCompanyId, store: targetStore, db: targetDb } = target;

    if (targetDb.authUsers.some((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-poçtla hesab və ya müraciət artıq mövcuddur." });
    }

    const at = new Date().toISOString();
    const user = {
      id: `daily-${randomUUID()}`,
      name,
      email,
      role: "Müşahidəçi",
      active: false,
      joinPending: true,
      companyId: targetCompanyId,
      googleSubject: null,
      permissions: DAILY_ROLE_PERMISSIONS["müşahidəçi"],
      createdAt: at,
    };
    setPassword(user, password, false);
    targetDb.authUsers.push(user);
    for (const manager of targetDb.authUsers.filter((item) => item.active !== false && hasDailyPermission(item, "daily.users.manage"))) {
      targetDb.notifications.push({ id: randomUUID(), recipientUserId: manager.id, title: "Yeni giriş müraciəti", message: `${name} · ${email}`, type: "daily_access_request", relatedId: user.id, createdAt: at, createdBy: name, readAt: null });
      await sendDailyPushNotification(targetDb, { recipientUserId: manager.id, title: "Yeni giriş müraciəti", body: `${name} · ${email}`, type: "daily_access_request", relatedId: user.id });
    }
    targetDb.audit.push({ id: randomUUID(), action: "daily_access_requested", at, by: name, target: email });
    await targetStore.write(normalizeDailyDb(targetDb));
    return send(res, 202, { pending: true });
  }

  if (req.method === "POST" && action === "google") {
    if (!googleAuthClient || !GOOGLE_CLIENT_ID) return send(res, 503, { error: "Google girişi konfiqurasiya edilməyib." });
    const body = await parseBody(req);
    const credential = String(body.credential ?? "").trim();
    if (!credential) return send(res, 400, { error: "Google giriş məlumatı yoxdur." });
    let payload;
    try {
      const ticket = await googleAuthClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
    } catch {
      return send(res, 401, { error: "Google giriş məlumatı etibarsızdır və ya müddəti bitib." });
    }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) return send(res, 401, { error: "Google hesabının e-poçtu təsdiqlənməyib." });
    const email = String(payload.email).trim().toLocaleLowerCase("en-US");

    let matchedUser = null;
    let matchedStore = null;
    let matchedDb = null;
    let matchedCompanyId = null;

    for (const companyId of ["azartmembran", "sparexpert"]) {
      const store = getDailyStateStore(companyId);
      const db = await store.read();
      let u = db.authUsers.find((item) => String(item.googleSubject ?? "") === String(payload.sub));
      if (!u) u = db.authUsers.find((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email);
      if (u) {
        matchedUser = u;
        matchedStore = store;
        matchedDb = db;
        matchedCompanyId = companyId;
        break;
      }
    }

    const bootstrapEmails = String(process.env.ARIX_DAILY_BOOTSTRAP_EMAILS ?? "")
      .split(",").map((item) => item.trim().toLocaleLowerCase("en-US")).filter(Boolean);

    if (!matchedUser && bootstrapEmails.includes(email)) {
      matchedCompanyId = "azartmembran";
      matchedStore = getDailyStateStore("azartmembran");
      matchedDb = await matchedStore.read();
      matchedUser = {
        id: `daily-google-${payload.sub}`,
        name: String(payload.name || email),
        role: "Sahib",
        email,
        active: true,
        joinPending: false,
        companyId: "azartmembran",
        googleSubject: String(payload.sub),
        permissions: DAILY_ALL_PERMISSIONS,
        createdAt: new Date().toISOString(),
      };
      matchedDb.authUsers.push(matchedUser);
      await matchedStore.write(normalizeDailyDb(matchedDb));
    }

    if (!matchedUser && body.companyCode) {
      const companyCode = String(body.companyCode).trim().toUpperCase();
      const target = await findDailyJoinCodeCompany(companyCode);
      if (!target) return send(res, 403, { error: "Daily dəvət kodu yanlışdır." });
      const { companyId: targetCompanyId, store: targetStore, db: targetDb } = target;

      const at = new Date().toISOString();
      const newUser = {
        id: `daily-${randomUUID()}`,
        name: String(payload.name || email),
        role: "Müşahidəçi",
        email,
        active: false,
        joinPending: true,
        companyId: targetCompanyId,
        googleSubject: String(payload.sub),
        permissions: DAILY_ROLE_PERMISSIONS["müşahidəçi"],
        createdAt: at,
      };
      targetDb.authUsers.push(newUser);
      for (const manager of targetDb.authUsers.filter((item) => item.active !== false && hasDailyPermission(item, "daily.users.manage"))) {
        targetDb.notifications.push({ id: randomUUID(), recipientUserId: manager.id, title: "Yeni giriş müraciəti", message: `${newUser.name} · ${email}`, type: "daily_access_request", relatedId: newUser.id, createdAt: at, createdBy: newUser.name, readAt: null });
        await sendDailyPushNotification(targetDb, { recipientUserId: manager.id, title: "Yeni giriş müraciəti", body: `${newUser.name} · ${email}`, type: "daily_access_request", relatedId: newUser.id });
      }
      targetDb.audit.push({ id: randomUUID(), action: "daily_access_requested", at, by: newUser.name, target: email });
      await targetStore.write(normalizeDailyDb(targetDb));
      return send(res, 202, { pending: true });
    }

    if (matchedUser?.joinPending === true) return send(res, 202, { pending: true });
    if (!matchedUser || matchedUser.active === false) return send(res, 403, { error: "Bu hesab AriX Daily şirkətinə əlavə edilməyib. Daily dəvət kodu ilə müraciət göndərin." });

    matchedUser.googleSubject = String(payload.sub);
    matchedUser.picture = String(payload.picture ?? matchedUser.picture ?? "");
    matchedUser.lastLoginAt = new Date().toISOString();
    const session = createDailySession(req, matchedDb, matchedUser, body.remember === true, matchedCompanyId);
    await matchedStore.write(normalizeDailyDb(matchedDb));
    setDailySessionCookie(req, res, session.token, Math.floor(session.ttl / 1000));
    const availableCompanies = await getAvailableCompaniesForUser(matchedUser.email);
    const comp = DAILY_COMPANIES[matchedCompanyId];
    return send(res, 200, {
      data: dailyPublicUser(matchedUser, availableCompanies, comp),
      expiresAt: session.expiresAt.toISOString(),
    });
  }

  if (req.method === "POST" && action === "logout") {
    const token = cookieMap(req)[DAILY_SESSION_COOKIE];
    if (token) {
      const hash = sessionHash(token);
      for (const cid of ["sparexpert", "azartmembran"]) {
        const store = getDailyStateStore(cid);
        const db = await store.read();
        const initialLen = db.authSessions?.length || 0;
        db.authSessions = (db.authSessions || []).filter((item) => item.tokenHash !== hash);
        if (db.authSessions.length !== initialLen) {
          await store.write(normalizeDailyDb(db));
        }
      }
    }
    setDailySessionCookie(req, res, "", 0);
    return send(res, 200, { ok: true });
  }

  return notFound(res);
}

async function handleAuth(req, res, parts) {
  const action = parts[1] ?? "config";
  const db = await readDb();

  if (req.method === "GET" && action === "config") {
    return send(res, 200, {
      data: {
        enabled: Boolean(GOOGLE_CLIENT_ID),
        required: AUTH_REQUIRED,
        googleClientId: GOOGLE_CLIENT_ID,
        demoAvailable: !AUTH_REQUIRED,
      },
    });
  }

  if (req.method === "POST" && action === "password-reset-request") {
    const body = await parseBody(req);
    const email = String(body.email || "").trim().toLocaleLowerCase("en-US");
    // Do not reveal whether a user exists; this avoids account discovery.
    const response = { ok: true, message: "Bu e-poçt qeydiyyatlıdırsa, şifrə yeniləmə bağlantısı göndərildi." };
    if (!email.includes("@")) return send(res, 200, response);
    if (!mailTransport) return send(res, 503, { error: "Şifrə sıfırlama e-poçtu hələ hazır deyil." });
    const rateKey = `${String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim()}:${email}`;
    const recent = (orderPasswordResetRateLimits.get(rateKey) || []).filter((at) => Date.now() - at < 60 * 60 * 1000);
    if (recent.length >= 3) return send(res, 200, response);
    recent.push(Date.now());
    orderPasswordResetRateLimits.set(rateKey, recent);
    const user = db.authUsers.find((item) => item.active !== false && item.joinPending !== true && String(item.email || "").trim().toLocaleLowerCase("en-US") === email);
    try {
      if (user) await sendOrderPasswordReset(db, user, "Şifrə sıfırlama");
    } catch (error) {
      console.error("Order password reset mail failed", error);
      return send(res, 502, { error: "Şifrə sıfırlama e-poçtu göndərilə bilmədi. Bir az sonra yenidən cəhd edin." });
    }
    return send(res, 200, response);
  }

  if (req.method === "POST" && action === "password-reset-confirm") {
    const body = await parseBody(req);
    const token = String(body.token || "").trim();
    const email = String(body.email || "").trim().toLocaleLowerCase("en-US");
    const code = String(body.code || "").trim();
    const password = String(body.password || "");
    if (token.length < 20 && (!code || !email)) {
      return send(res, 400, { error: "Şifre yenileme kodu veya bağlantısı geçersiz." });
    }
    const passwordError = passwordPolicyError(password);
    if (passwordError) return send(res, 400, { error: passwordError });
    const changed = await confirmOrderPasswordReset(db, token, password, email, code);
    if (!changed) return send(res, 400, { error: "Şifre yenileme kodunun veya bağlantısının süresi dolmuş ya da hatalı." });
    return send(res, 200, { ok: true });
  }

  if (req.method === "GET" && action === "session") {
    return send(res, 200, { data: publicAuthUser(requestAuthUser(req, db)), authenticationRequired: AUTH_REQUIRED });
  }

  if (req.method === "POST" && action === "password") {
    const body = await parseBody(req);
    const rawIdentifier = String(body.email ?? "").trim();
    const emailLookup = rawIdentifier.toLocaleLowerCase("en-US");
    const usernameLookup = normalizeUsername(rawIdentifier);
    const nameLookup = rawIdentifier.toLocaleLowerCase("tr").replace(/\s+/g, " ");
    const password = String(body.password ?? "");
    const user = db.authUsers.find((item) => {
      const itemUsername = normalizeUsername(item.username);
      if (usernameLookup && itemUsername && itemUsername === usernameLookup) return true;
      const itemEmail = String(item.email ?? "").trim().toLocaleLowerCase("en-US");
      if (itemEmail && itemEmail === emailLookup) return true;
      const itemName = String(item.name ?? "").trim().toLocaleLowerCase("tr").replace(/\s+/g, " ");
      return Boolean(nameLookup && itemName === nameLookup);
    });
    if (!user) return send(res, 404, { error: "Bu e-poçtla hesab tapılmadı. Qeydiyyata keçin.", registrationRequired: true });
    if (!validPassword(user, password)) return send(res, 401, { error: "E-poçt/istifadəçi adı və ya şifrə yanlışdır." });
    if (user.joinPending) return send(res, 202, { pending: true });
    if (user.active === false) return send(res, 403, { error: "Hesab aktiv deyil. Şirkət sahibinin təsdiqini gözləyin." });
    user.lastLoginAt = new Date().toISOString();
    const session = createSession(req, db, user, body.remember === true);
    await writeDb(db);
    setSessionCookie(req, res, session.token, Math.floor(session.ttl / 1000));
    return send(res, 200, { data: publicAuthUser(user), expiresAt: session.expiresAt.toISOString() });
  }

  if (req.method === "POST" && action === "email-verification-request") {
    const user = requestAuthUser(req, db);
    if (!user) return send(res, 401, { error: "Giriş oturumu gerekli." });
    const body = await parseBody(req);
    const email = String(body.email ?? user.email ?? "").trim().toLocaleLowerCase("en-US");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return send(res, 400, { error: "Geçerli bir e-posta adresi girin." });
    }
    if (db.authUsers.some((item) => String(item.id) !== String(user.id) && String(item.email || "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-posta adresi başka bir kullanıcı tarafından kullanılıyor." });
    }
    if (!mailTransport) {
      return send(res, 200, {
        ok: true,
        smtpConfigured: false,
        message: "Sunucuda SMTP e-posta gönderici henüz tanımlı olmadığı için doğrulama kodu gönderilemedi. Bilgilerinizi doğrudan kaydedebilirsiniz.",
      });
    }
    const now = Date.now();
    pruneEmailVerificationCodes(db, now);
    const code = createSixDigitCode();
    const priorUserCodes = (db.emailVerificationCodes || [])
      .filter((item) => String(item.userId) === String(user.id) && String(item.email || "").toLocaleLowerCase("en-US") === email)
      .slice(-2);
    db.emailVerificationCodes = (db.emailVerificationCodes || [])
      .filter((item) => String(item.userId) !== String(user.id));
    db.emailVerificationCodes.push(...priorUserCodes);
    db.emailVerificationCodes.push({
      id: randomUUID(),
      userId: user.id,
      email,
      codeHash: dailyPasswordResetTokenHash(code),
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
    });
    await writeDb(db);
    try {
      await sendOrderEmailVerificationCodeEmail({ user, email, code });
    } catch (error) {
      console.error("Email verification mail failed", error);
      return send(res, 502, { error: "Doğrulama e-postası gönderilemedi. SMTP ayarlarını kontrol edin veya şimdilik doğrulamadan kaydedin." });
    }
    return send(res, 200, {
      ok: true,
      smtpConfigured: true,
      message: `${email} adresine 6 haneli doğrulama kodu gönderildi.`,
    });
  }

  if (req.method === "POST" && action === "email-verification-confirm") {
    const user = requestAuthUser(req, db);
    if (!user) return send(res, 401, { error: "Giriş oturumu gerekli." });
    const wasIncomplete = Boolean(!user.emailVerified || user.onboardingRequired || user.passwordChangeRequired || !user.passwordHash);
    const body = await parseBody(req);
    const email = String(body.email ?? user.email ?? "").trim().toLocaleLowerCase("en-US");
    const code = normalizeVerificationCode(body.code);
    if (code.length !== 6) return send(res, 400, { error: "6 haneli doğrulama kodunu girin." });
    const now = Date.now();
    pruneEmailVerificationCodes(db, now);
    const codeHash = dailyPasswordResetTokenHash(code);
    const match = (db.emailVerificationCodes || []).find(
      (item) =>
        String(item.userId) === String(user.id) &&
        String(item.email || "").toLocaleLowerCase("en-US") === email &&
        item.codeHash === codeHash &&
        new Date(item.expiresAt).getTime() > now,
    );
    if (!match) {
      return send(res, 400, { error: "Doğrulama kodu hatalı veya süresi dolmuş." });
    }
    if (db.authUsers.some((item) => String(item.id) !== String(user.id) && String(item.email || "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-posta adresi başka bir kullanıcı tarafından kullanılıyor." });
    }
    user.email = email;
    user.emailVerified = true;
    db.emailVerificationCodes = (db.emailVerificationCodes || []).filter((item) => String(item.userId) !== String(user.id));
    const isNowComplete = Boolean(user.passwordHash && !user.passwordChangeRequired && user.emailVerified);
    if (isNowComplete) {
      user.onboardingRequired = false;
    }
    const shouldSendCompletionMail = Boolean(mailTransport && (wasIncomplete || !user.welcomeCompletionEmailSent) && isNowComplete);
    if (shouldSendCompletionMail) {
      user.welcomeCompletionEmailSent = true;
    }
    await writeDb(db);
    if (shouldSendCompletionMail) {
      void sendOrderOnboardingCompletedEmail({ user }).catch((err) => console.error("Onboarding welcome mail failed", err));
    }
    return send(res, 200, { data: publicAuthUser(user), message: "E-posta adresiniz başarıyla doğrulandı." });
  }

  if ((req.method === "POST" || req.method === "PATCH") && action === "profile") {
    const user = requestAuthUser(req, db);
    if (!user) return send(res, 401, { error: "Giriş oturumu gerekli." });
    const wasIncomplete = Boolean(!user.passwordHash || user.passwordChangeRequired || !user.emailVerified || user.onboardingRequired);
    const body = await parseBody(req);
    const name = String(body.name ?? user.name ?? "").trim().replace(/\s+/g, " ");
    const requestedUsername = body.username !== undefined ? normalizeUsername(body.username) : normalizeUsername(user.username || name);
    const email = String(body.email ?? user.email ?? "").trim().toLocaleLowerCase("en-US");
    const phone = String(body.phone ?? user.phone ?? "").trim();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const verificationCode = normalizeVerificationCode(body.verificationCode);

    if (name.length < 2) return send(res, 400, { error: "Ad ve soyad en az 2 karakter olmalıdır." });
    if (requestedUsername.length < 2) return send(res, 400, { error: "Kullanıcı adı en az 2 karakter olmalıdır (yalnızca harf, rakam, nokta veya alt çizgi)." });
    if (db.authUsers.some((item) => String(item.id) !== String(user.id) && normalizeUsername(item.username) === requestedUsername)) {
      return send(res, 409, { error: `@${requestedUsername} kullanıcı adı başka bir kullanıcı tarafından kullanılıyor.` });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return send(res, 400, { error: "Geçerli bir e-posta adresi girin." });
    }
    if (db.authUsers.some((item) => String(item.id) !== String(user.id) && String(item.email || "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-posta adresi başka bir kullanıcı tarafından kullanılıyor." });
    }

    const requiresPasswordSetup = Boolean(user.passwordChangeRequired || !user.passwordHash);
    const hasExistingPassword = Boolean(user.passwordHash);
    if (requiresPasswordSetup && !newPassword) {
      return send(res, 400, { error: "Lütfen hesabınız için yeni bir şifre belirleyin." });
    }
    if (newPassword) {
      if (hasExistingPassword && !requiresPasswordSetup && !validPassword(user, currentPassword)) {
        return send(res, 401, { error: "Mevcut şifreniz hatalı." });
      }
      const passwordError = passwordPolicyError(newPassword);
      if (passwordError) return send(res, 400, { error: passwordError });
      setPassword(user, newPassword, false);
    }

    const previousEmail = String(user.email || "").trim().toLocaleLowerCase("en-US");
    user.name = name;
    user.username = requestedUsername;
    user.email = email;
    user.phone = phone;
    user.onboardingRequired = false;

    if (verificationCode) {
      const now = Date.now();
      pruneEmailVerificationCodes(db, now);
      const codeHash = dailyPasswordResetTokenHash(verificationCode);
      const match = (db.emailVerificationCodes || []).find(
        (item) =>
          String(item.userId) === String(user.id) &&
          String(item.email || "").toLocaleLowerCase("en-US") === email &&
          item.codeHash === codeHash &&
          new Date(item.expiresAt).getTime() > now,
      );
      if (!match) {
        return send(res, 400, { error: "Girilen e-posta doğrulama kodu hatalı veya süresi dolmuş." });
      }
      user.emailVerified = true;
      db.emailVerificationCodes = (db.emailVerificationCodes || []).filter((item) => String(item.userId) !== String(user.id));
    } else if (email !== previousEmail) {
      user.emailVerified = false;
    }

    const shouldSendCompletionMail = Boolean(
      mailTransport &&
      user.email &&
      (wasIncomplete || Boolean(newPassword)) &&
      (!user.welcomeCompletionEmailSent || Boolean(newPassword) || Boolean(verificationCode)),
    );
    if (shouldSendCompletionMail) {
      user.welcomeCompletionEmailSent = true;
    }

    await writeDb(db);
    if (shouldSendCompletionMail) {
      void sendOrderOnboardingCompletedEmail({ user }).catch((err) => console.error("Onboarding welcome mail failed", err));
    }
    return send(res, 200, { data: publicAuthUser(user) });
  }

  if (req.method === "POST" && action === "register") {
    const body = await parseBody(req);
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLocaleLowerCase("en-US");
    const password = String(body.password ?? "");
    const companyCode = String(body.companyCode ?? "").trim().toUpperCase();
    if (!name || !email.includes("@")) return send(res, 400, { error: "Ad soyad və düzgün e-poçt məcburidir." });
    const passwordError = passwordPolicyError(password);
    if (passwordError) return send(res, 400, { error: passwordError });
    if (!db.companyJoinCode || companyCode !== db.companyJoinCode) return send(res, 403, { error: "Dəvət kodu yanlışdır." });
    if (db.authUsers.some((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-poçtla hesab və ya müraciət artıq mövcuddur." });
    }
    const user = { id: randomUUID(), name, role: "Əməkdaş", email, active: false, joinPending: true, companyId: "ersa-folyo", googleSubject: null, createdAt: new Date().toISOString() };
    setPassword(user, password, false);
    db.authUsers.push(user);
    await writeDb(db);
    return send(res, 202, { pending: true });
  }

  if (req.method === "POST" && action === "change-password") {
    const user = requestAuthUser(req, db);
    if (!user) return send(res, 401, { error: "Giriş sessiyası tələb olunur." });
    const body = await parseBody(req);
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    if (!validPassword(user, currentPassword)) return send(res, 401, { error: "Cari şifrə yanlışdır." });
    const newPasswordError = passwordPolicyError(newPassword);
    if (newPasswordError) return send(res, 400, { error: newPasswordError });
    setPassword(user, newPassword, false);
    await writeDb(db);
    return send(res, 200, { data: publicAuthUser(user) });
  }

  if (action === "requests") {
    const owner = requestAuthUser(req, db);
    if (!owner || String(owner.role).toLocaleLowerCase("az") !== "sahib") return send(res, 403, { error: "Yalnız şirkət sahibi təsdiq edə bilər." });
    if (req.method === "GET") return send(res, 200, { data: db.authUsers.filter((u) => u.companyId === owner.companyId && u.joinPending).map(publicEmployee) });
    if (req.method === "POST") {
      const body = await parseBody(req);
      const target = db.authUsers.find((u) => u.id === body.id && u.companyId === owner.companyId && u.joinPending);
      if (!target) return send(res, 404, { error: "Gözləyən müraciət tapılmadı." });
      if (body.approve !== true && body.approve !== false) return send(res, 400, { error: "Qərar göstərilməyib." });
      if (body.approve) { target.active = true; target.joinPending = false; }
      else db.authUsers = db.authUsers.filter((u) => u !== target);
      await writeDb(db);
      return send(res, 200, { ok: true });
    }
  }

  if (req.method === "POST" && action === "google") {
    if (!googleAuthClient || !GOOGLE_CLIENT_ID) return send(res, 503, { error: "Google girişi hələ konfiqurasiya edilməyib." });
    const body = await parseBody(req);
    const credential = String(body.credential ?? "").trim();
    if (!credential) return send(res, 400, { error: "Google giriş məlumatı yoxdur." });

    let payload;
    try {
      const ticket = await googleAuthClient.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
    } catch {
      return send(res, 401, { error: "Google giriş məlumatı etibarsızdır və ya müddəti bitib." });
    }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return send(res, 401, { error: "Google hesabının e-poçtu təsdiqlənməyib." });
    }

    const email = String(payload.email).trim().toLocaleLowerCase("en-US");
    let user = db.authUsers.find((item) => String(item.googleSubject ?? "") === String(payload.sub));
    if (!user) user = db.authUsers.find((item) => String(item.email ?? "").trim().toLocaleLowerCase("en-US") === email);

    const bootstrapEmails = String(process.env.ARIX_GOOGLE_BOOTSTRAP_EMAILS ?? "")
      .split(",")
      .map((item) => item.trim().toLocaleLowerCase("en-US"))
      .filter(Boolean);
    if (!user && bootstrapEmails.includes(email)) {
      user = {
        id: `google-${payload.sub}`,
        name: String(payload.name || email),
        role: "Sahib",
        email,
        active: true,
        companyId: "ersa-folyo",
        googleSubject: String(payload.sub),
      };
      db.authUsers.push(user);
    }
    if (!user && body.companyCode) {
      if (!db.companyJoinCode || String(body.companyCode).trim().toUpperCase() !== db.companyJoinCode) return send(res, 403, { error: "Dəvət kodu yanlışdır." });
      user = { id: randomUUID(), name: String(payload.name || email), role: "Əməkdaş", email, active: false, joinPending: true, companyId: "ersa-folyo", googleSubject: String(payload.sub), createdAt: new Date().toISOString() };
      db.authUsers.push(user);
      await writeDb(db);
      return send(res, 202, { pending: true });
    }
    if (user?.joinPending) return send(res, 202, { pending: true });
    const inviteCode = String(body.inviteCode ?? "").trim().toUpperCase();
    if (user && user.active === false && user.inviteCodeHash && inviteCode && inviteCodeHash(inviteCode) === user.inviteCodeHash) {
      user.active = true;
      user.inviteCodeHash = null;
      user.invitedAt = null;
    }
    if (user && user.active === false && user.inviteCodeHash) {
      await writeDb(db);
      return send(res, 403, { error: inviteCode ? "Dəvət kodu düzgün deyil." : "Bu hesab üçün əməkdaş dəvət kodunu daxil edin.", inviteRequired: true });
    }
    if (!user || user.active === false) {
      return send(res, 403, { error: "Hesabınız yoxdur. Dəvət kodunu daxil edərək qeydiyyat istəyin.", registrationRequired: true });
    }
    if (user.googleSubject && String(user.googleSubject) !== String(payload.sub)) {
      return send(res, 409, { error: "Bu əməkdaş kartı başqa Google hesabına bağlıdır." });
    }

    user.googleSubject = String(payload.sub);
    user.picture = String(payload.picture ?? user.picture ?? "");
    user.lastLoginAt = new Date().toISOString();
    const session = createSession(req, db, user, body.remember === true);
    await writeDb(db);
    setSessionCookie(req, res, session.token, Math.floor(session.ttl / 1000));
    return send(res, 200, { data: publicAuthUser(user), expiresAt: session.expiresAt.toISOString() });
  }

  if (req.method === "POST" && action === "demo") {
    if (AUTH_REQUIRED) return send(res, 403, { error: "Demo giriş bu mühitdə bağlıdır." });
    const body = await parseBody(req);
    const requestedEmail = String(body.email ?? "").trim().toLocaleLowerCase("en-US");
    const user = db.authUsers.find((item) => item.active !== false && String(item.email).toLocaleLowerCase("en-US") === requestedEmail)
      ?? db.authUsers.find((item) => item.active !== false);
    if (!user) return send(res, 403, { error: "Aktiv demo əməkdaş tapılmadı." });
    user.lastLoginAt = new Date().toISOString();
    const session = createSession(req, db, user, body.remember === true);
    await writeDb(db);
    setSessionCookie(req, res, session.token, Math.floor(session.ttl / 1000));
    return send(res, 200, { data: publicAuthUser(user), expiresAt: session.expiresAt.toISOString() });
  }

  if (req.method === "POST" && action === "logout") {
    const token = cookieMap(req)[SESSION_COOKIE];
    if (token) db.authSessions = db.authSessions.filter((session) => session.tokenHash !== sessionHash(token));
    await writeDb(db);
    setSessionCookie(req, res, "", 0);
    return send(res, 200, { ok: true });
  }

  return notFound(res);
}

async function handleEmployees(req, res, parts) {
  const db = await readDb();
  if (!canManageEmployees(req.authUser)) return send(res, 403, { error: "Əməkdaşları idarə etmək üçün rəhbər icazəsi lazımdır." });
  const id = decodeURIComponent(parts[1] ?? "");

  if (req.method === "GET" && id === "permission-catalog") {
    return send(res, 200, { data: PERMISSION_CATALOG, roleDefaults: ROLE_PERMISSIONS });
  }

  if (req.method === "GET" && id === "join-code") {
    if (String(req.authUser.role).toLocaleLowerCase("az") !== "sahib") return send(res, 403, { error: "Şirkət kodunu yalnız sahib görə bilər." });
    return send(res, 200, { data: { configured: Boolean(db.companyJoinCode), code: db.companyJoinCode } });
  }

  if (req.method === "PUT" && id === "join-code") {
    if (String(req.authUser.role).toLocaleLowerCase("az") !== "sahib") return send(res, 403, { error: "Dəvət kodunu yalnız sahib dəyişə bilər." });
    const body = await parseBody(req);
    const code = body.generate === true ? createInviteCode() : String(body.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{8,24}$/.test(code)) return send(res, 400, { error: "Dəvət kodu 8-24 hərf və rəqəmdən ibarət olmalıdır." });
    db.companyJoinCode = code;
    await writeDb(db);
    return send(res, 200, { data: { configured: true, code } });
  }

  if (req.method === "GET" && !id) {
    const employees = db.authUsers
      .filter((user) => user.companyId === req.authUser.companyId)
      .map((user) => publicEmployee(user, db.pushSubscriptions || []));
    return send(res, 200, { data: employees });
  }

  if (req.method === "POST" && !id) {
    const body = await parseBody(req);
    const rawName = String(body.name ?? "").trim().replace(/\s+/g, " ");
    const rawUsername = normalizeUsername(body.username);
    const name = rawName || rawUsername;
    const usedUsernames = new Set(db.authUsers.map((u) => normalizeUsername(u.username)).filter(Boolean));
    const username = rawUsername || allocateUniqueUsername({ name, email: body.email }, usedUsernames);
    const email = String(body.email ?? "").trim().toLocaleLowerCase("en-US");
    const role = String(body.role ?? "Əməkdaş").trim() || "Əməkdaş";
    const phone = String(body.phone ?? "").trim();
    if (!name || !username || username.length < 2) return send(res, 400, { error: "Kullanıcı adı veya Ad Soyad zorunludur (en az 2 karakter)." });
    if (db.authUsers.some((user) => normalizeUsername(user.username) === username)) {
      return send(res, 409, { error: `@${username} kullanıcı adı zaten kullanılıyor. Başka bir kullanıcı adı seçin.` });
    }
    if (email && !email.includes("@")) return send(res, 400, { error: "Geçerli bir e-posta adresi girin veya kullanıcının ilk girişte eklemesi için boş bırakın." });
    if (email && db.authUsers.some((user) => String(user.email || "").trim().toLocaleLowerCase("en-US") === email)) {
      return send(res, 409, { error: "Bu e-posta adresiyle kayıtlı kullanıcı zaten mevcut." });
    }
    const temporaryPassword = String(body.temporaryPassword ?? body.password ?? "").trim() || createTemporaryPassword();
    if (temporaryPassword.length < 6) return send(res, 400, { error: "İlk şifre en az 6 karakter olmalıdır." });
    const requireOnboarding = body.requireOnboarding !== false;
    const employee = {
      id: randomUUID(), name, username, role, email, phone, active: true,
      emailVerified: false,
      onboardingRequired: requireOnboarding || !email,
      permissions: ROLE_PERMISSIONS[normalizedRole(role)] ?? ROLE_PERMISSIONS["əməkdaş"],
      companyId: req.authUser.companyId, googleSubject: null,
      inviteCodeHash: null,
      invitedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    };
    setPassword(employee, temporaryPassword, requireOnboarding);
    db.authUsers.push(employee);
    await writeDb(db);
    let welcomeEmailSent = false;
    if (email && mailTransport) {
      try {
        welcomeEmailSent = await sendOrderUserCreatedEmail({
          user: employee,
          temporaryPassword,
          actorName: req.authUser?.name || "Yönetici",
        });
      } catch (err) {
        console.error("Order user created email failed", err);
      }
    }
    return send(res, 201, { data: publicEmployee(employee, db.pushSubscriptions || []), inviteCode: "", temporaryPassword, welcomeEmailSent });
  }

  if (req.method === "PATCH" && id) {
    const employee = db.authUsers.find((user) => String(user.id) === id && user.companyId === req.authUser.companyId);
    if (!employee) return send(res, 404, { error: "Əməkdaş tapılmadı." });
    const body = await parseBody(req);
    if (String(employee.role).toLocaleLowerCase("az") === "sahib" && String(req.authUser.role).toLocaleLowerCase("az") !== "sahib") return send(res, 403, { error: "Sahib hesabını yalnız sahib dəyişə bilər." });
    const name = String(body.name ?? employee.name ?? "").trim().replace(/\s+/g, " ");
    const username = body.username !== undefined ? normalizeUsername(body.username) : normalizeUsername(employee.username || name);
    const email = String(body.email ?? employee.email ?? "").trim().toLocaleLowerCase("en-US");
    if (!name) return send(res, 400, { error: "Ad soyad zorunludur." });
    if (!username || username.length < 2) return send(res, 400, { error: "Kullanıcı adı en az 2 karakter olmalıdır." });
    if (db.authUsers.some((user) => user !== employee && normalizeUsername(user.username) === username)) {
      return send(res, 409, { error: `@${username} kullanıcı adı başka bir kullanıcıda kullanılıyor.` });
    }
    if (email && !email.includes("@")) return send(res, 400, { error: "Geçerli bir e-posta adresi girin." });
    if (email && db.authUsers.some((user) => user !== employee && String(user.email || "").trim().toLocaleLowerCase("en-US") === email)) return send(res, 409, { error: "Bu e-poçt başqa əməkdaşda istifadə olunur." });
    const previousEmail = String(employee.email || "").trim().toLocaleLowerCase("en-US");
    employee.name = name;
    employee.username = username;
    employee.email = email;
    if (email !== previousEmail && body.emailVerified === undefined) {
      employee.emailVerified = false;
    } else if (typeof body.emailVerified === "boolean") {
      employee.emailVerified = body.emailVerified;
    }
    if (typeof body.onboardingRequired === "boolean") {
      employee.onboardingRequired = body.onboardingRequired;
    }
    employee.phone = String(body.phone ?? employee.phone ?? "").trim();
    employee.role = String(body.role ?? employee.role).trim() || "Əməkdaş";
    if (body.notificationPreferences && typeof body.notificationPreferences === "object") {
      employee.notificationPreferences = {
        inApp: body.notificationPreferences.inApp !== false,
        push: body.notificationPreferences.push !== false,
        events: Object.fromEntries(Object.entries(body.notificationPreferences.events || {}).map(([key, value]) => [String(key), value !== false])),
      };
    }
    if (body.notificationPermissions && typeof body.notificationPermissions === "object") {
      employee.notificationPermissions = {
        events: Object.fromEntries(Object.entries(body.notificationPermissions.events || {}).map(([key, value]) => [String(key), value !== false])),
      };
    }
    if (Array.isArray(body.permissions)) {
      employee.permissions = [...new Set(body.permissions.filter((permission) => ALL_PERMISSIONS.includes(permission)))];
    } else if (!Array.isArray(employee.permissions) && body.role !== undefined) {
      employee.permissions = ROLE_PERMISSIONS[normalizedRole(employee.role)] ?? ROLE_PERMISSIONS["əməkdaş"];
    }
    employee.active = body.active === undefined ? employee.active !== false : body.active === true;
    let temporaryPassword = "";
    const customPassword = String(body.temporaryPassword ?? body.password ?? "").trim();
    if (customPassword) {
      if (customPassword.length < 6) return send(res, 400, { error: "Şifre en az 6 karakter olmalıdır." });
      temporaryPassword = customPassword;
      const requireChange = body.requirePasswordChange !== false;
      setPassword(employee, temporaryPassword, requireChange);
      if (requireChange) employee.onboardingRequired = true;
      db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(employee.id));
    } else if (body.resetPassword === true) {
      temporaryPassword = createTemporaryPassword();
      setPassword(employee, temporaryPassword, true);
      employee.onboardingRequired = true;
      db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(employee.id));
    }
    if (employee.active === false) db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(employee.id));
    await writeDb(db);
    let welcomeEmailSent = false;
    if (temporaryPassword && employee.email && mailTransport) {
      try {
        welcomeEmailSent = await sendOrderUserCreatedEmail({
          user: employee,
          temporaryPassword,
          actorName: req.authUser?.name || "Yönetici",
        });
      } catch (err) {
        console.error("Order user password assigned email failed", err);
      }
    }
    return send(res, 200, { data: publicEmployee(employee, db.pushSubscriptions || []), temporaryPassword, welcomeEmailSent });
  }

  if (req.method === "DELETE" && id) {
    const employee = db.authUsers.find((user) => String(user.id) === id && user.companyId === req.authUser.companyId);
    if (!employee) return send(res, 404, { error: "Əməkdaş tapılmadı." });
    if (String(employee.id) === String(req.authUser.id)) return send(res, 400, { error: "Hazırda daxil olduğunuz hesabı silə bilməzsiniz." });
    if (String(employee.role).toLocaleLowerCase("az") === "sahib") {
      const owners = db.authUsers.filter((user) => user.companyId === employee.companyId && String(user.role).toLocaleLowerCase("az") === "sahib");
      if (owners.length <= 1) return send(res, 400, { error: "Şirkətin son sahib hesabı silinə bilməz." });
      if (String(req.authUser.role).toLocaleLowerCase("az") !== "sahib") return send(res, 403, { error: "Sahib hesabını yalnız sahib silə bilər." });
    }
    db.authUsers = db.authUsers.filter((user) => user !== employee);
    db.authSessions = db.authSessions.filter((session) => String(session.userId) !== String(employee.id));
    await writeDb(db);
    return send(res, 200, { ok: true });
  }

  return notFound(res);
}

function nextNumericId(items) {
  return Math.max(0, ...items.map((item) => Number(item.id) || 0)) + 1;
}

function nextEntityNumericId(db, collectionKey, entityType) {
  const activeIds = (db[collectionKey] ?? []).map((item) => Number(item.id) || 0);
  const deletedIds = (db.trash ?? [])
    .filter((entry) => entry.entityType === entityType)
    .map((entry) => Number(entry.entityId) || 0);
  return Math.max(0, ...activeIds, ...deletedIds) + 1;
}

function trashLabel(entityType, item) {
  if (entityType === "product") return String(item.name || item.code || `Məhsul #${item.id}`);
  if (entityType === "counterparty") return String(item.name || `Kontragent #${item.id}`);
  if (entityType === "store") return String(item.name || `Mağaza #${item.id}`);
  if (entityType === "document") return `${sourceDocumentTitle(item)}${item.counterpartyName ? ` · ${item.counterpartyName}` : ""}`;
  return String(item.name || item.title || item.id || "Silinmiş qeyd");
}

function trashSubtype(entityType, item) {
  if (entityType === "counterparty") return item.kind === "supplier" ? "supplier" : "customer";
  if (entityType === "product") return String(item.type || "product");
  if (entityType === "document") return String(item.type || "document");
  if (entityType === "store") return item.isBonded ? "bonded" : "store";
  return "other";
}

function trashSummary(entityType, item) {
  if (entityType === "product") {
    const stock = Object.values(item.warehouses ?? {}).reduce((sum, value) => sum + numberValue(value), 0);
    return `${item.code || item.sku || "Kodsuz"} · ${stock.toFixed(2)} ${item.unit || "əd"}`;
  }
  if (entityType === "counterparty") return [item.code, item.phone, item.email].filter(Boolean).join(" · ") || item.kind || "Kontragent";
  if (entityType === "store") return `${item.type || "Mağaza"}${item.isBonded ? " · Antrepo" : ""}`;
  if (entityType === "document") {
    const amount = numberValue(item.total ?? item.amount);
    const date = item.documentDate ?? item.createdAt;
    return `${date ? String(date).slice(0, 10) : "Tarixsiz"} · ${amount.toFixed(2)}`;
  }
  return "";
}

function moveToTrash(db, entityType, item, related = {}, deletedBy = "Arif Mahmud") {
  const entry = {
    id: randomUUID(),
    entityType,
    entityId: String(item.id),
    subtype: trashSubtype(entityType, item),
    label: trashLabel(entityType, item),
    summary: trashSummary(entityType, item),
    deletedAt: new Date().toISOString(),
    deletedBy,
    original: structuredClone(item),
    related: structuredClone(related),
  };
  db.trash.unshift(entry);
  return entry;
}

function publicTrashEntry(entry) {
  return {
    id: entry.id,
    entityType: entry.entityType,
    entityId: entry.entityId,
    subtype: entry.subtype,
    label: entry.label,
    summary: entry.summary,
    deletedAt: entry.deletedAt,
    deletedBy: entry.deletedBy,
  };
}

function matchesSearch(item, query) {
  if (!query) return true;
  return JSON.stringify(item).toLowerCase().includes(query.toLowerCase());
}

function normalizePriceValue(value) {
  if (value == null || value === "") return null;
  return numberValue(value);
}

function appendProductPriceHistory(db, entry) {
  const changes = (entry.changes ?? [])
    .map((change) => ({
      ...change,
      oldValue: normalizePriceValue(change.oldValue),
      newValue: normalizePriceValue(change.newValue),
    }))
    .filter((change) => change.oldValue !== change.newValue);
  if (changes.length === 0) return;

  db.productPriceHistory.unshift({
    id: randomUUID(),
    productId: Number(entry.productId),
    action: entry.action ?? "Qiymət dəyişikliyi",
    detail: entry.detail ?? "Məhsul qiyməti yeniləndi",
    source: entry.source ?? "productCard",
    documentId: entry.documentId ?? null,
    at: entry.at ?? new Date().toISOString(),
    changes,
  });
  db.productPriceHistory = db.productPriceHistory.slice(0, 5000);
}

async function handleProductPriceHistory(req, res, url) {
  const db = await readDb();
  if (req.method !== "GET") return notFound(res);
  const productId = Number(url.searchParams.get("productId") ?? 0);
  const data = db.productPriceHistory
    .filter((entry) => !productId || Number(entry.productId) === productId)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return send(res, 200, { data });
}

async function handleProducts(req, res, url, parts) {
  const db = await readDb();
  const id = Number(parts[1]);

  if (req.method === "GET" && parts.length === 1) {
    const q = url.searchParams.get("q") ?? "";
    return send(res, 200, { data: db.products.filter((item) => matchesSearch(item, q)) });
  }

  if (req.method === "GET" && parts[1] === "catalog" && parts.length === 2) {
    return send(res, 200, { data: db.orderCatalog.filter((item) => item.active !== false) });
  }

  if (req.method === "GET" && id) {
    const product = db.products.find((item) => item.id === id);
    return product ? send(res, 200, { data: product }) : notFound(res);
  }

  if (req.method === "POST" && parts.length === 1) {
    const body = await parseBody(req);
    const product = { id: nextEntityNumericId(db, "products", "product"), active: true, createdAt: new Date().toISOString(), ...body };
    db.products.push(product);
    await writeDb(db);
    return send(res, 201, { data: product });
  }

  if (req.method === "PATCH" && id) {
    const index = db.products.findIndex((item) => item.id === id);
    if (index < 0) return notFound(res);
    const body = await parseBody(req);
    const previous = db.products[index];
    const next = { ...previous, ...body, updatedAt: new Date().toISOString() };
    const changes = [];

    if (Object.prototype.hasOwnProperty.call(body, "salePrice")) {
      changes.push({ field: "Standart satış qiyməti", oldValue: previous.salePrice, newValue: next.salePrice });
    }
    if (Object.prototype.hasOwnProperty.call(body, "purchasePrice")) {
      changes.push({ field: "Son təchizatçı alış qiyməti", oldValue: previous.purchasePrice, newValue: next.purchasePrice });
    }
    if (Object.prototype.hasOwnProperty.call(body, "cost")) {
      changes.push({ field: "Orta maya dəyəri", oldValue: previous.cost, newValue: next.cost });
    }
    if (Object.prototype.hasOwnProperty.call(body, "storePrices")) {
      const scopes = new Set([
        ...Object.keys(previous.storePrices ?? {}),
        ...Object.keys(next.storePrices ?? {}),
      ]);
      for (const scope of scopes) {
        changes.push({
          field: "Mağaza satış qiyməti",
          scope,
          oldValue: previous.storePrices?.[scope] ?? previous.salePrice,
          newValue: next.storePrices?.[scope] ?? next.salePrice,
        });
      }
    }
    if (body.cardProfile && Object.prototype.hasOwnProperty.call(body.cardProfile, "wholesalePrice")) {
      changes.push({
        field: "Topdan satış qiyməti",
        oldValue: previous.cardProfile?.wholesalePrice,
        newValue: next.cardProfile?.wholesalePrice,
      });
    }

    appendProductPriceHistory(db, {
      productId: id,
      action: "Qiymət dəyişikliyi",
      detail: "Məhsul kartından yeniləndi",
      source: "productCard",
      changes,
    });
    db.products[index] = next;
    await writeDb(db);
    return send(res, 200, { data: db.products[index] });
  }

  if (req.method === "DELETE" && id) {
    const product = db.products.find((item) => Number(item.id) === id);
    if (!product) return notFound(res);
    const totalStock = Object.values(product.warehouses ?? {}).reduce((sum, value) => sum + numberValue(value), 0);
    if (Math.abs(totalStock) > 0.0001) {
      return send(res, 409, { error: "Qalığı olan məhsul silinə bilməz. Əvvəl stoku köçürün və ya silinmə sənədi yaradın." });
    }
    const related = {
      customerPrices: db.customerPrices.filter((item) => Number(item.productId) === id),
      priceHistory: db.productPriceHistory.filter((item) => Number(item.productId) === id),
    };
    const entry = moveToTrash(db, "product", product, related, req.authUser?.name);
    db.products = db.products.filter((item) => Number(item.id) !== id);
    db.customerPrices = db.customerPrices.filter((item) => Number(item.productId) !== id);
    db.productPriceHistory = db.productPriceHistory.filter((item) => Number(item.productId) !== id);
    await writeDb(db);
    return send(res, 200, { ok: true, data: publicTrashEntry(entry) });
  }

  return notFound(res);
}

function orderDayKey(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(value);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

function nextOrderDayKey(date) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

function isEffectiveClosedOrderDay(record) {
  if (!record?.closed) return false;
  if (!record.closedAt) return true;
  return orderDayKey(new Date(record.closedAt)) >= String(record.date || "");
}

function activeOrderDayKey(db) {
  let date = orderDayKey();
  for (let index = 0; index < 370; index += 1) {
    const record = db.orderDays.find((item) => item.date === date);
    if (!isEffectiveClosedOrderDay(record)) return date;
    date = nextOrderDayKey(date);
  }
  return date;
}

function syncOrderApprovalFormOnItemsChange(db, order, { actor, userId, now, reason }) {
  if (!order?.approvalForm) return false;
  const exportDocuments = order.approvalForm.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
    ? structuredClone(order.approvalForm.exportDocuments)
    : {};
  const documentType = ["proforma", "commercial_invoice", "packing_list"].includes(String(order.approvalForm.documentType))
    ? String(order.approvalForm.documentType)
    : (order.isExport ? "proforma" : "domestic");
  const targetForm = exportDocuments[documentType] || order.approvalForm;
  if (!targetForm || !targetForm.number || targetForm.status === "rejected") return false;
  let approvalRevisions = approvalFormRevisionList(order.approvalForm);
  approvalRevisions = appendApprovalFormRevision(approvalRevisions, targetForm, {
    at: targetForm.updatedAt || targetForm.approvedAt || targetForm.preparedAt || now,
    by: targetForm.updatedBy || targetForm.approvedBy || targetForm.preparedBy || actor,
    reason: targetForm.approvalNote || "",
  });
  const nextRejected = {
    ...structuredClone(targetForm),
    status: "rejected",
    submittedForApproval: false,
    rejectedAt: now,
    rejectedBy: actor,
    rejectionReason: reason,
    updatedAt: now,
    updatedBy: actor,
  };
  delete nextRejected.approvedAt;
  delete nextRejected.approvedBy;
  delete nextRejected.archive;
  if (documentType !== "domestic") {
    const { exportDocuments: _ignored, revisions: _ignoredRev, ...snapshot } = nextRejected;
    exportDocuments[documentType] = snapshot;
    nextRejected.exportDocuments = exportDocuments;
  }
  nextRejected.revisions = appendApprovalFormRevision(approvalRevisions, nextRejected, { at: now, by: actor, reason });
  order.approvalForm = nextRejected;
  if (order.exportPackingRequired) {
    order.exportPackingRequired = false;
    delete order.exportPackingStatus;
    if (order.status === "preparing") {
      order.status = "ready";
      order.readyAt = order.readyAt || now;
      order.history ??= [];
      order.history.push({ status: "ready", at: now, by: actor });
    }
  }
  order.audit ??= [];
  order.audit.push({ id: randomUUID(), action: "approvalFormRejected", newValue: reason, by: actor, userId, at: now });
  return true;
}

function nextChangeCardNumber(db, parentNumber) {
  const existingNumbers = new Set((db.orderBoard || []).map((item) => String(item?.number || "")));
  let seq = 1;
  while (existingNumbers.has(`${parentNumber}-D${seq}`)) seq += 1;
  return `${parentNumber}-D${seq}`;
}

function createChangeCardInNew(db, parentOrder, { items, removedOrderItems = [], summary, removed = [], added = [], reason = "", actor, userId, now, isExtra = false, isRemovalOnly = false }) {
  const childNumber = nextChangeCardNumber(db, parentOrder.number);
  const cardItems = isRemovalOnly ? structuredClone(removedOrderItems) : structuredClone(items).map((item) => ({
    ...item,
    preparedQuantity: null,
    preparedRollCount: undefined,
    preparedBy: undefined,
    preparedAt: undefined,
    ...(isExtra ? { isExtraAddition: true, addedAt: now, addedBy: actor } : {}),
  }));
  const child = {
    id: randomUUID(),
    number: childNumber,
    customerName: parentOrder.customerName,
    note: parentOrder.note || "",
    businessDate: activeOrderDayKey(db),
    status: "new",
    isTest: Boolean(parentOrder.isTest),
    isLoanReturn: Boolean(parentOrder.isLoanReturn),
    isExport: Boolean(parentOrder.isExport),
    ...(parentOrder.deliveryMethod ? { deliveryMethod: structuredClone(parentOrder.deliveryMethod) } : {}),
    parentOrderId: parentOrder.id,
    parentOrderNumber: parentOrder.number,
    isChangeCard: true,
    ...(isRemovalOnly ? { isRemovalOnlyChangeCard: true } : {}),
    ...(isExtra ? { hasExtraAdditions: true } : {}),
    ...(removedOrderItems.length ? { removedItemsSnapshot: structuredClone(removedOrderItems) } : {}),
    warehouseChangeNotice: { summary, removed, added, changed: [], reason, at: now, by: actor },
    items: cardItems,
    originalItems: structuredClone(cardItems),
    createdBy: actor,
    createdByUserId: userId ?? null,
    createdAt: now,
    updatedAt: now,
    history: [{ status: "new", at: now, by: actor }],
    audit: [{ id: randomUUID(), action: "changeCardCreated", oldValue: parentOrder.number, newValue: summary, reason, by: actor, userId, at: now }],
  };
  db.orderBoard.push(child);
  parentOrder.pendingWarehouseChange = {
    changeOrderId: child.id,
    changeOrderNumber: child.number,
    summary,
    at: now,
    by: actor,
  };
  parentOrder.updatedAt = now;
  return child;
}

function cancelChangeCardAndRestoreParent(db, changeCard, { actor, userId, now, reason = "Değişiklik kartı iptal edildi" }) {
  if (!changeCard?.isChangeCard || !changeCard.parentOrderId) return null;
  const parent = db.orderBoard.find((candidate) => String(candidate.id) === String(changeCard.parentOrderId));
  if (parent) {
    if (Array.isArray(changeCard.removedItemsSnapshot) && changeCard.removedItemsSnapshot.length) {
      parent.items ??= [];
      for (const restored of changeCard.removedItemsSnapshot) {
        parent.items.push(structuredClone(restored));
      }
    }
    if (parent.pendingWarehouseChange?.changeOrderId === changeCard.id || parent.pendingWarehouseChange?.changeOrderNumber === changeCard.number) {
      delete parent.pendingWarehouseChange;
    }
    delete parent.warehouseChangeNotice;
    parent.updatedAt = now;
    parent.audit ??= [];
    parent.audit.push({ id: randomUUID(), action: "changeCardCancelled", oldValue: changeCard.number, newValue: reason, by: actor, userId, at: now });
    if (parent.approvalForm) {
      const revisions = Array.isArray(parent.approvalForm.revisions) ? [...parent.approvalForm.revisions] : [];
      const approvedRev = [...revisions].reverse().find((r) => (r.status === "approved" || r.form?.status === "approved") && r.form?.number);
      if (approvedRev?.form) {
        const restoredForm = structuredClone(approvedRev.form);
        restoredForm.status = "approved";
        if (restoredForm.exportDocuments?.proforma) {
          restoredForm.exportDocuments.proforma.status = "approved";
        }
        restoredForm.revisions = revisions.filter((r) => r.status !== "rejected");
        parent.approvalForm = restoredForm;
      }
    }
  }
  const idx = (db.orderBoard || []).findIndex((item) => String(item.id) === String(changeCard.id));
  if (idx >= 0) {
    db.orderBoard.splice(idx, 1);
  }
  changeCard.status = "cancelled";
  changeCard.cancelledAt = now;
  changeCard.cancelledBy = actor;
  changeCard.cancellationReason = reason;
  changeCard.updatedAt = now;
  return parent;
}

function normalizeOrderDeliveryMethod(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const carrier = ["own_vehicle", "pickup", "cargo_pickup", "freight"].includes(String(raw.carrier))
    ? String(raw.carrier)
    : "own_vehicle";
  const target = carrier === "own_vehicle"
    ? (["customer", "cargo", "depot", "freight"].includes(String(raw.target)) ? String(raw.target) : "customer")
    : carrier === "pickup"
      ? (["customer", "cargo", "depot", "freight"].includes(String(raw.target)) ? String(raw.target) : "customer")
      : undefined;
  const detail = String(raw.detail || "").trim().slice(0, 200);
  return {
    carrier,
    ...(target ? { target } : {}),
    ...(detail ? { detail } : {}),
  };
}

function nextOrderNumber(db, businessDate = activeOrderDayKey(db)) {
  db.orderNumberCounters ??= {};
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(businessDate)) ? String(businessDate) : orderDayKey();
  const compactDate = date.replaceAll("-", "").slice(2);
  const pattern = new RegExp(`^ORD-${compactDate}-(\\d+)(?:-|$)`);
  const recorded = Math.max(0, Math.trunc(Number(db.orderNumberCounters[date]) || 0));
  const existing = [...(db.orderBoard || []), ...(db.orderTrash || [])].reduce((highest, order) => {
    const match = String(order?.number || "").match(pattern);
    return match ? Math.max(highest, Number(match[1]) || 0) : highest;
  }, 0);
  const sequence = Math.max(recorded, existing) + 1;
  db.orderNumberCounters[date] = sequence;
  return `ORD-${compactDate}-${String(sequence).padStart(3, "0")}`;
}

function orderRolloverSnapshot(order) {
  return {
    customerName: order.customerName,
    note: order.note,
    status: order.status,
    items: structuredClone(Array.isArray(order.items) ? order.items : []),
    originalItems: structuredClone(Array.isArray(order.originalItems) ? order.originalItems : []),
    createdBy: order.createdBy,
    preparedBy: order.preparedBy,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    readyAt: order.readyAt,
    history: structuredClone(Array.isArray(order.history) ? order.history : []),
    audit: structuredClone(Array.isArray(order.audit) ? order.audit : []),
    despatchReady: order.despatchReady,
    despatchNumber: order.despatchNumber,
    withoutDespatch: order.withoutDespatch,
    despatchReadyAt: order.despatchReadyAt,
    despatchReadyBy: order.despatchReadyBy,
    despatchScope: order.despatchScope,
    despatchItems: structuredClone(Array.isArray(order.despatchItems) ? order.despatchItems : []),
    deliveryNote: order.deliveryNote,
    deliveredAt: order.deliveredAt,
    deliveredBy: order.deliveredBy,
    approvalForm: order.approvalForm ? structuredClone(order.approvalForm) : undefined,
  };
}

function rolloverContentFingerprint(value) {
  const snapshot = value?.snapshot ? structuredClone(value.snapshot) : orderRolloverSnapshot(value || {});
  delete snapshot.updatedAt;
  return JSON.stringify(snapshot);
}

function compactUnchangedAutomaticRollovers(order) {
  const history = Array.isArray(order.rolloverHistory) ? order.rolloverHistory : [];
  if (history.length < 2) return;
  const compacted = [];
  for (const entry of history) {
    const previous = compacted[compacted.length - 1];
    const isAutomaticContinuation = previous
      && previous.toDate === entry.fromDate
      && String(entry.by || "").toLocaleLowerCase("tr").includes("otomatik")
      && rolloverContentFingerprint(previous) === rolloverContentFingerprint(entry);
    if (isAutomaticContinuation) {
      previous.toDate = entry.toDate;
      previous.compactedAutomaticDates = [...(previous.compactedAutomaticDates || []), entry.fromDate];
      continue;
    }
    compacted.push(entry);
  }
  order.rolloverHistory = compacted;
}

function rolloverOpenOrders(db, date, nextDate, actor, { automatic = false, closedAt = new Date().toISOString() } = {}) {
  const dayOrders = db.orderBoard.filter((order) => order.businessDate === date);
  let carried = 0;
  for (const order of dayOrders) {
    if (["delivered", "fulfilled", "cancelled"].includes(order.status)) continue;
    order.rolloverHistory ??= [];
    const previousRollover = order.rolloverHistory[order.rolloverHistory.length - 1];
    const unchangedAutomaticContinuation = automatic
      && previousRollover?.toDate === date
      && rolloverContentFingerprint(previousRollover) === rolloverContentFingerprint(order);
    if (unchangedAutomaticContinuation) {
      previousRollover.toDate = nextDate;
      previousRollover.compactedAutomaticDates = [...(previousRollover.compactedAutomaticDates || []), date];
    } else if (!order.rolloverHistory.some((entry) => entry.fromDate === date)) {
      order.rolloverHistory.push({
        fromDate: date,
        toDate: nextDate,
        at: closedAt,
        by: actor,
        snapshot: orderRolloverSnapshot(order),
      });
    }
    order.businessDate = nextDate;
    order.updatedAt = closedAt;
    carried += 1;
  }
  return { carried, dayOrders };
}

function closeOrderDay(db, date, actor, { automatic = false, now = new Date(), actorUser = null } = {}) {
  const closedAt = now.toISOString();
  let record = db.orderDays.find((item) => item.date === date);
  if (!record) {
    record = { date };
    db.orderDays.push(record);
  }
  if (isEffectiveClosedOrderDay(record)) return { record, carried: 0 };

  let nextDate = nextOrderDayKey(date);
  while (db.orderDays.some((item) => item.date === nextDate && isEffectiveClosedOrderDay(item))) {
    nextDate = nextOrderDayKey(nextDate);
  }
  const { carried, dayOrders } = rolloverOpenOrders(db, date, nextDate, actor, { automatic, closedAt });

  record.closed = true;
  record.closedAt = closedAt;
  record.closedBy = actor;
  record.updatedAt = closedAt;
  record.updatedBy = actor;
  record.automatic = automatic;
  record.carriedCount = carried;
  record.carriedToDate = nextDate;
  sendDayCloseNotifications(db, {
    date,
    nextDate,
    actor: actorUser || { id: "system", name: actor },
    automatic,
    orders: dayOrders,
  });
  return { record, carried };
}

async function closeExpiredOrderDays() {
  return queueOrderMutation(async () => {
    const db = await readDb();
    const today = orderDayKey();
    let changed = false;
    for (let pass = 0; pass < 370; pass += 1) {
      const dates = new Set(
        db.orderBoard
          .map((order) => String(order.businessDate || ""))
          .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today),
      );
      for (const day of db.orderDays) {
        if (day.date < today && !isEffectiveClosedOrderDay(day)) dates.add(day.date);
      }
      const yesterday = new Date(`${today}T12:00:00Z`);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      dates.add(yesterday.toISOString().slice(0, 10));

      let passChanged = false;
      for (const date of [...dates].sort()) {
        const existing = db.orderDays.find((item) => item.date === date);
        if (isEffectiveClosedOrderDay(existing)) {
          const stranded = db.orderBoard.some((order) => order.businessDate === date && !["delivered", "fulfilled", "cancelled"].includes(order.status));
          if (!stranded) continue;
          const nextDate = existing.carriedToDate || nextOrderDayKey(date);
          const result = rolloverOpenOrders(db, date, nextDate, existing.closedBy || "Otomatik gün kapanışı", {
            automatic: existing.automatic === true,
            closedAt: existing.closedAt || new Date().toISOString(),
          });
          if (result.carried > 0) passChanged = true;
          continue;
        }
        if (date >= today) continue;
        closeOrderDay(db, date, "Otomatik gün kapanışı", { automatic: true });
        passChanged = true;
      }
      if (!passChanged) break;
      changed = true;
    }
    if (changed) await writeDb(db);
  });
}

// Pending approval forms get a nudge once per severity level, and the team channel
// shows the same reminder so it is visible without opening the form list.
async function notifyStaleApprovals() {
  return queueOrderMutation(async () => {
    const db = await readDb();
    if (notificationsPaused(db)) return 0;
    const items = pendingApprovalItems(db);
    if (!items.length) return 0;
    const limits = approvalSlaLimits();
    const now = Date.now();
    const approvers = (db.authUsers || []).filter((user) => user.active !== false && (orderWorkflowRole(user) === "owner" || hasPermission(user, "order_forms.approve")));
    let changed = 0;
    for (const item of items) {
      const hours = approvalWaitHours(item.submittedAt, now);
      const level = approvalSlaLevel(hours, limits);
      if (level === "ok" || item.form.slaNotifiedLevel === level) continue;
      const wait = describeApprovalWait(hours);
      const recipients = approvers.filter((user) => String(user.id) !== item.submittedByUserId && String(user.id) !== item.assigneeUserId);
      await notifyUsers(db, item.order, recipients, "approval_overdue", `${level === "critical" ? "Onay gecikti" : "Onay bekliyor"}: ${item.number}`, `${item.customerName} · ${wait} bekliyor · ${item.submittedBy || "Satış"}`, { name: "AriX" });
      postSystemMessage(db, "orders-export", {
        text: `⏰ ${item.documentLabel} ${item.number} · ${item.customerName} · ${wait} onay bekliyor.`,
        orderReference: { id: String(item.order.id), number: String(item.number || item.order.number || ""), customerName: item.customerName, status: "Onay bekliyor" },
      });
      item.form.slaNotifiedLevel = level;
      item.form.slaNotifiedAt = new Date().toISOString();
      changed += 1;
    }
    if (changed) {
      await writeDb(db);
      notifyChatStreams(db, "orders-export");
    }
    return changed;
  });
}

async function remindDueTasks() {
  return queueOrderMutation(async () => {
    const db = await readDb();
    const due = dueTaskReminders(db);
    if (!due.length) return 0;
    const now = new Date().toISOString();
    for (const task of due) {
      task.remindedAt = now;
      const assignee = (db.authUsers || []).find((user) => String(user.id) === task.assigneeId);
      if (assignee) {
        await notifyUsers(db, { id: `task:${task.id}`, approvalForm: null, isTest: false }, [assignee], "task_due", `Görev gecikti: ${task.title}`, `Son tarih geçti · ${task.assigneeName}`, { name: "AriX" });
      }
      postSystemMessage(db, task.channelId || "orders-export", {
        text: `⏰ Görev gecikti: ${task.title} · @${task.assigneeName}`,
        taskReference: { id: task.id, title: task.title, assigneeId: task.assigneeId, assigneeName: task.assigneeName, dueAt: task.dueAt, status: task.status },
      });
    }
    await writeDb(db);
    notifyChatStreams(db, "orders-export");
    return due.length;
  });
}

const orderEditorPresence = new Map();
let orderMutationQueue = Promise.resolve();

function queueOrderMutation(task) {
  const run = orderMutationQueue.then(task, task);
  orderMutationQueue = run.then(() => undefined, () => undefined);
  return run;
}

// Chat history that exceeds the configured caps leaves the live state and lands in
// data/chat-archive/<channel>.jsonl, so the state blob stays writable.
async function archiveChatHistory() {
  return queueOrderMutation(async () => {
    const db = await readDb();
    const { archive } = selectChatArchive(db.chatMessages, chatArchiveLimits());
    if (!archive.length) return 0;
    const written = await appendChatArchive(join(DATA_DIR, "chat-archive"), archive);
    if (!written) return 0;
    const archivedIds = new Set(archive.map((message) => String(message.id)));
    db.chatMessages = (db.chatMessages || []).filter((message) => !archivedIds.has(String(message.id)));
    for (const [channelId, messageId] of Object.entries(db.chatPins || {})) {
      if (archivedIds.has(String(messageId))) delete db.chatPins[channelId];
    }
    await writeDb(db);
    console.info(`[chat] ${written} mesaj chat-archive/ altına taşındı`);
    return written;
  });
}

function touchOrderEditor(orderId, user, active = true) {
  const key = String(orderId);
  const current = orderEditorPresence.get(key) || new Map();
  if (active) {
    current.set(String(user?.id || user?.name || "unknown"), { id: user?.id, name: user?.name || "Əməkdaş", at: Date.now() });
    orderEditorPresence.set(key, current);
  } else {
    current.delete(String(user?.id || user?.name || "unknown"));
    if (!current.size) orderEditorPresence.delete(key);
  }
}

function activeOrderEditors(orderId) {
  const current = orderEditorPresence.get(String(orderId));
  if (!current) return [];
  const cutoff = Date.now() - 45_000;
  for (const [key, editor] of current) {
    if (editor.at < cutoff) current.delete(key);
  }
  if (!current.size) orderEditorPresence.delete(String(orderId));
  return [...current.values()].map(({ id, name }) => ({ id, name }));
}

function orderWithPresence(order, user) {
  const result = { ...order, activeEditors: activeOrderEditors(order.id) };
  const isOwner = normalizedRole(user?.role) === "sahib";
  if (String(result.deliveryPhoto || "").startsWith("data:image/")) {
    result.deliveryPhoto = `/api/orders/delivery-photos/${order.id}`;
  }
  if (!isOwner && !hasPermission(user, "orders.audit.view")) delete result.audit;
  if (!isOwner && !hasPermission(user, "documents.view")) {
    if (hasPermission(user, "orders.deliver")) {
      result.attachments = (result.attachments || []).filter((attachment) => attachment.kind === "deliveryProof");
    } else delete result.attachments;
  }
  if (!isOwner && !canViewOrderForms(user)) {
    delete result.approvalForm;
  } else if (!isOwner && result.approvalForm && !hasPermission(user, "order_forms.view_all")) {
    const actorId = String(user?.id || "");
    const actorName = normalizeSalesRepresentativeName(user?.name || "");
    const assignedId = String(result.approvalForm.salesRepresentativeUserId || "");
    const assignedName = normalizeSalesRepresentativeName(result.approvalForm.salesRepresentative || "");
    if (assignedId ? assignedId !== actorId : assignedName !== actorName) delete result.approvalForm;
  }
  return result;
}

function deliveryProductKey(item) {
  if (item.productId) return `product:${item.productId}`;
  return `code:${String(item.productCode || item.code || item.productName || item.name || "").trim().toLocaleLowerCase("tr")}`;
}

function deliveryItemKey(item) {
  if (item.id) return String(item.id);
  return deliveryProductKey(item);
}

function deliveryWaitingProduct(db, line) {
  const code = String(line.code || line.sku || line.productCode || "").trim().toLocaleLowerCase("tr");
  const name = String(line.name || line.productName || "").trim().toLocaleLowerCase("tr");
  return (db.orderCatalog || []).find((product) => code && [product.code, product.sku].some((value) => String(value || "").trim().toLocaleLowerCase("tr") === code))
    || (db.orderCatalog || []).find((product) => name && String(product.name || "").trim().toLocaleLowerCase("tr") === name)
    || (db.orderCatalog || []).find((product) => Number(product.id) === Number(line.productId));
}

function deliveryWaitingSalePrices(items, document) {
  const currency = String(document?.currency || "TRY").toUpperCase();
  if (!document || !["TRY", "USD", "EUR"].includes(currency)) return {};
  const lines = document.lines || [];
  const date = String(document.documentDate || document.createdAt || "").slice(0, 10);
  const rate = Number(document.invoiceDetails?.exchangeRate || document.exchangeRate) || undefined;
  return Object.fromEntries(items.flatMap((item) => {
    const matches = (line) => line && (
      line.productId != null && String(line.productId) === String(item.financeProductId ?? item.productId) ||
      item.productCode && String(line.code || line.sku || "").trim().toLocaleUpperCase("tr") === String(item.productCode).trim().toLocaleUpperCase("tr")
    );
    const indexed = item.sourceLineId != null
      ? lines.find((line) => String(line.id) === String(item.sourceLineId))
      : lines[item.lineIndex];
    const candidates = matches(indexed) ? [indexed] : lines.filter(matches);
    if (candidates.length !== 1) return [];
    const [line] = candidates;
    const quantity = Number(line.qty ?? line.quantity);
    const recordedAmount = line.payableAmount ?? line.total;
    const amount = Number(recordedAmount);
    if (!(quantity > 0) || recordedAmount == null || !Number.isFinite(amount) || amount < 0) return [];
    return [[item.id, { currency, amountPerUnit: amount / quantity, unit: line.unit, rate, date }]];
  }));
}

function deliveryWaitingSummary(record, db = null, deliveryDatesByOrderId = null) {
  const releases = Array.isArray(record.releases) ? record.releases : [];
  const sourceItems = new Map();
  for (const item of record.items || []) {
    sourceItems.set(String(item.id || deliveryItemKey(item)), item);
    sourceItems.set(deliveryProductKey(item), item);
  }
  const releasedByItem = new Map();
  const deliveredByItem = new Map();
  for (const release of releases) {
    if (release.cancelledAt) continue;
    for (const item of release.items || []) {
      const sourceItem = sourceItems.get(String(item.waitingItemId || "")) || sourceItems.get(deliveryProductKey(item));
      const key = String(sourceItem?.id || item.waitingItemId || deliveryItemKey(item));
      if (release.deliveredAt) {
        const delivered = deliveredByItem.get(key) || { quantity: 0, rollCount: 0 };
        delivered.quantity += Math.max(0, numberValue(item.deliveredQuantity ?? item.preparedQuantity ?? item.quantity));
        delivered.rollCount += Math.max(0, Math.trunc(numberValue(item.deliveredRollCount ?? item.preparedRollCount ?? item.orderedRollCount ?? item.rollCount)));
        deliveredByItem.set(key, delivered);
      } else {
        const released = releasedByItem.get(key) || { quantity: 0, rollCount: 0 };
        released.quantity += Math.max(0, numberValue(item.preparedQuantity ?? item.quantity));
        released.rollCount += Math.max(0, Math.trunc(numberValue(item.preparedRollCount ?? item.orderedRollCount ?? item.rollCount)));
        releasedByItem.set(key, released);
      }
    }
  }
  const items = (record.items || []).map((item) => {
    const key = String(item.id || deliveryItemKey(item));
    const released = releasedByItem.get(key) || { quantity: 0, rollCount: 0 };
    const delivered = deliveredByItem.get(key) || { quantity: 0, rollCount: 0 };
    const cancellations = Array.isArray(item.cancellations) ? item.cancellations : [];
    const cancelled = cancellations.reduce((result, entry) => {
      result.quantity += Math.max(0, numberValue(entry.quantity));
      result.rollCount += Math.max(0, Math.trunc(numberValue(entry.rollCount)));
      return result;
    }, { quantity: 0, rollCount: 0 });
    return {
      ...item,
      cancellations,
      releasedQuantity: Number(released.quantity.toFixed(3)),
      releasedRollCount: released.rollCount,
      deliveredQuantity: Number(delivered.quantity.toFixed(3)),
      deliveredRollCount: delivered.rollCount,
      cancelledQuantity: Number(cancelled.quantity.toFixed(3)),
      cancelledRollCount: cancelled.rollCount,
      remainingQuantity: Number(Math.max(0, numberValue(item.quantity) - released.quantity - delivered.quantity - cancelled.quantity).toFixed(3)),
      remainingRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount)) - released.rollCount - delivered.rollCount - cancelled.rollCount),
    };
  });
  const groupForms = {};
  if (db && Array.isArray(db.orderBoard)) {
    const groupIds = new Set(items.map((item) => String(item.sourceGroupId || "invoice")));
    const sourceOrders = (record.sourceOrderIds || [])
      .map((sourceId) => db.orderBoard.find((o) => String(o.id) === String(sourceId)))
      .filter(Boolean);
    for (const gid of groupIds) {
      let matchedOrder = sourceOrders.find((o) => o.documentOnly === true && String(o.documentOnlyGroupId || "") === gid);
      if (!matchedOrder && gid.startsWith("order:")) {
        const oid = gid.slice("order:".length);
        matchedOrder = db.orderBoard.find((o) => String(o.id) === oid) || sourceOrders.find((o) => String(o.id) === oid);
      }
      if (!matchedOrder && sourceOrders.length === 1) {
        matchedOrder = sourceOrders[0];
      }
      const activeForm = matchedOrder?.approvalForm?.exportDocuments?.proforma || matchedOrder?.approvalForm;
      const extDoc = record.externalDocuments?.[gid];
      if (activeForm) {
        groupForms[gid] = {
          hasForm: true,
          status: activeForm.status || "draft",
          submittedForApproval: Boolean(activeForm.submittedForApproval),
          number: activeForm.number || "",
          orderId: matchedOrder.id,
          rejectionReason: activeForm.rejectionReason || "",
        };
      } else if (extDoc?.hasApprovalForm) {
        groupForms[gid] = {
          hasForm: true,
          status: "external",
          number: extDoc.approvalFormNumber || "Harici form",
        };
      } else {
        groupForms[gid] = {
          hasForm: false,
          status: "none",
        };
      }
    }
  }
  const outstanding = items.some((item) => item.remainingQuantity > 0.000001 || item.remainingRollCount > 0);
  const active = releases.some((release) => !release.deliveredAt && !release.cancelledAt);
  const datedReleases = deliveryDatesByOrderId ? releases.map((release) => {
    if (!release.deliveredAt || release.deliveryDate) return release;
    const deliveryDate = deliveryDatesByOrderId.get(String(release.orderId));
    return deliveryDate ? { ...release, deliveryDate } : release;
  }) : releases;
  return { ...record, items, releases: datedReleases, groupForms, status: outstanding ? "waiting" : active ? "active" : "completed" };
}

function deferredReleaseForOrder(db, order) {
  if (!order) return null;
  const directWaiting = order.deliveryWaitingSourceId
    ? (db.deliveryWaiting || []).find((record) => String(record.id) === String(order.deliveryWaitingSourceId))
    : null;
  const directRelease = directWaiting?.releases?.find((release) => String(release.id) === String(order.deliveryReleaseId || ""));
  if (directWaiting && directRelease) return { waiting: directWaiting, release: directRelease };
  for (const waiting of db.deliveryWaiting || []) {
    const release = (waiting.releases || []).find((entry) => String(entry.orderId || "") === String(order.id) || String(entry.orderNumber || "") === String(order.number));
    if (release) return { waiting, release };
  }
  return null;
}

function refreshLoanDocumentBalances(db, counterparty, productIds = null) {
  const allowedProducts = productIds ? new Set([...productIds].map(Number)) : null;
  for (const document of db.stockDocuments || []) {
    if (document.type !== "loan_purchase" || normalizeSalesRepresentativeName(document.counterparty || "") !== normalizeSalesRepresentativeName(counterparty || "")) continue;
    for (const line of document.lines || []) {
      if (allowedProducts && !allowedProducts.has(Number(line.productId))) continue;
      const related = (db.stockTransactions || []).filter((entry) => entry.type === "loan_purchase" && entry.documentNumber === document.documentNumber && Number(entry.productId) === Number(line.productId));
      line.loanOutstanding = Number(related.reduce((sum, entry) => sum + (Number(entry.loanOutstanding) || 0), 0).toFixed(3));
      line.loanOutstandingRollCount = related.reduce((sum, entry) => sum + Math.max(0, Number(entry.loanOutstandingRollCount) || 0), 0);
    }
  }
}

// A loan return only changes the creditor balance once it is actually
// delivered. If that delivered return is later deleted, put both the stock and
// the exact original loan allocations back. This makes the flow reversible,
// just like a cancelled delivery-waiting release.
function reverseDeliveredLoanReturn(db, order, actor, at = new Date().toISOString()) {
  if (!order?.isLoanReturn || order.loanReturnReversedAt || !order.deliveredAt) return false;
  let changed = false;
  const touchedProducts = new Set();
  db.orderStockMovements ??= [];
  for (const item of order.items || []) {
    const movement = db.orderStockMovements.find((entry) => String(entry.id) === String(item.stockMovementId || ""));
    if (!movement || movement.reversedAt) continue;
    const product = db.orderCatalog.find((entry) => Number(entry.id) === Number(item.productId));
    if (product) {
      product.physicalQuantity = Number(((Number(product.physicalQuantity) || 0) + (Number(movement.stockQuantity) || 0)).toFixed(3));
      product.rollCount = Math.max(0, (Number(product.rollCount) || 0) + Math.max(0, Number(movement.rollCount) || 0));
      product.stockUpdatedAt = at;
      product.stockUpdatedBy = actor;
    }
    for (const allocation of item.loanReturnAllocations || []) {
      const transaction = (db.stockTransactions || []).find((entry) => String(entry.id) === String(allocation.stockTransactionId) && entry.type === "loan_purchase");
      if (!transaction) continue;
      transaction.loanOutstanding = Number(((Number(transaction.loanOutstanding) || 0) + Math.max(0, Number(allocation.quantity) || 0)).toFixed(3));
      transaction.loanOutstandingRollCount = Math.max(0, (Number(transaction.loanOutstandingRollCount) || 0) + Math.max(0, Number(allocation.rollCount) || 0));
    }
    movement.reversedAt = at;
    movement.reversedBy = actor;
    touchedProducts.add(Number(item.productId));
    changed = true;
  }
  if (changed) {
    refreshLoanDocumentBalances(db, order.customerName, touchedProducts);
    order.loanReturnReversedAt = at;
    order.loanReturnReversedBy = actor;
  }
  return changed;
}

function cancelDeferredRelease(db, order, actor, reason, at = new Date().toISOString()) {
  const linked = deferredReleaseForOrder(db, order);
  if (!linked || linked.release.deliveredAt || linked.release.cancelledAt) return false;
  linked.release.cancelledAt = at;
  linked.release.cancelledBy = actor;
  linked.release.cancellationReason = reason;
  linked.release.cancellationSource = order.deletedAt ? "deleted" : "cancelled";
  linked.waiting.updatedAt = at;
  linked.waiting.updatedBy = actor;
  order.deliveryWaitingSourceId ||= linked.waiting.id;
  order.deliveryWaitingNumber ||= linked.waiting.number;
  order.deliveryReleaseId ||= linked.release.id;
  return true;
}

function restoreDeferredRelease(db, order, actor, at = new Date().toISOString()) {
  const linked = deferredReleaseForOrder(db, order);
  if (!linked || !linked.release.cancelledAt || linked.release.deliveredAt) return { ok: true };
  const summary = deliveryWaitingSummary(linked.waiting);
  for (const item of linked.release.items || []) {
    const source = summary.items.find((entry) => String(entry.id) === String(item.waitingItemId || deliveryItemKey(item)));
    const quantity = Math.max(0, numberValue(item.quantity));
    const rolls = Math.max(0, Math.trunc(numberValue(item.orderedRollCount ?? item.rollCount)));
    if (!source || quantity > source.remainingQuantity + 0.000001 || rolls > source.remainingRollCount) {
      return { ok: false, error: `${item.productName || "Ürün"} miktarı başka bir teslimata ayrıldığı için silinen sipariş geri yüklenemez.` };
    }
  }
  delete linked.release.cancelledAt;
  delete linked.release.cancelledBy;
  delete linked.release.cancellationReason;
  delete linked.release.cancellationSource;
  linked.waiting.updatedAt = at;
  linked.waiting.updatedBy = actor;
  order.deliveryWaitingSourceId ||= linked.waiting.id;
  order.deliveryWaitingNumber ||= linked.waiting.number;
  order.deliveryReleaseId ||= linked.release.id;
  return { ok: true };
}

function syncDeferredDeliveryWaiting(db, document, actor = "AriX") {
  db.deliveryWaiting ??= [];
  const existing = db.deliveryWaiting.find((record) => String(record.sourceDocumentId || "") === String(document.id));
  if (document.type !== "sale" || document.deferStockUntilDelivery !== true || document.saleMode === "export" || document.exportMode) return existing || null;
  const now = new Date().toISOString();
  const invoiceLabel = String(document.documentNumber || document.invoiceNumber || document.number || `Fatura ${String(document.id || "").slice(0, 8)}`).trim();
  const invoiceDate = String(document.documentDate || document.createdAt || "").slice(0, 10);
  const previousItems = new Map((existing?.items || []).flatMap((item) => [
    [deliveryItemKey(item), item],
    [item.productId ? `product:${item.productId}` : deliveryItemKey(item), item],
  ]));
  const items = (document.lines || []).map((line, index) => {
    const product = deliveryWaitingProduct(db, line);
    const identity = product ? `product:${product.id}` : deliveryItemKey(line);
    const previous = previousItems.get(identity);
    return {
      id: previous?.id || randomUUID(),
      productId: product?.id ?? line.productId ?? null,
      financeProductId: line.productId ?? null,
      productCode: product?.code || product?.sku || line.code || line.sku || "",
      productName: product?.name || line.name || "Ürün",
      quantity: Math.max(0, numberValue(line.qty)),
      orderedRollCount: Math.max(0, Math.trunc(numberValue(line.rollCount ?? line.orderedRollCount))),
      lineIndex: index,
      sourceLineId: line.id || null,
      sourceGroupId: `document:${document.id}`,
      sourceGroupLabel: invoiceLabel,
      sourceGroupRange: invoiceDate,
    };
  });
  if (existing) {
    const summary = deliveryWaitingSummary(existing);
    for (const item of items) {
      const prior = summary.items.find((candidate) => deliveryItemKey(candidate) === deliveryItemKey(item));
      const committedQuantity = numberValue(prior?.releasedQuantity) + numberValue(prior?.deliveredQuantity);
      const committedRollCount = numberValue(prior?.releasedRollCount) + numberValue(prior?.deliveredRollCount);
      if (prior && (item.quantity + 0.000001 < committedQuantity || item.orderedRollCount < committedRollCount)) {
        throw new Error(`${item.productName} miktarı daha önce aktife gönderilen miktarın altına indirilemez.`);
      }
    }
    existing.customerName = document.counterpartyName || existing.customerName;
    existing.items = items;
    existing.updatedAt = now;
    existing.updatedBy = actor;
    return existing;
  }
  const record = {
    id: randomUUID(),
    number: `TB-${String(Date.now()).slice(-7)}`,
    sourceType: "finance_sale",
    sourceDocumentId: document.id,
    customerName: document.counterpartyName || "Müşteri",
    note: String(document.comment || "").trim(),
    items,
    releases: [],
    createdAt: now,
    createdBy: actor,
    createdByUserId: document.createdByUserId || null,
    updatedAt: now,
  };
  db.deliveryWaiting.unshift(record);
  document.deliveryWaitingId = record.id;
  return record;
}

function completeDeferredDeliveryRelease(db, order, actor, at) {
  if (!order.deliveryWaitingSourceId || !order.deliveryReleaseId) return;
  const waiting = (db.deliveryWaiting || []).find((record) => String(record.id) === String(order.deliveryWaitingSourceId));
  const release = waiting?.releases?.find((entry) => String(entry.id) === String(order.deliveryReleaseId));
  if (!waiting || !release || release.deliveredAt) return;
  const sourceDocument = waiting.sourceDocumentId
    ? (db.documents || []).find((document) => String(document.id) === String(waiting.sourceDocumentId))
    : null;
  const warehouse = normalizeWarehouse(db, sourceDocument?.account || "depo");
  db.deferredDeliveryMovements ??= [];
  const previousReleaseItems = Array.isArray(release.items) ? release.items : [];
  release.items = (order.items || []).map((item, itemIndex) => {
    const previousReleaseItem = previousReleaseItems[itemIndex];
    const waitingItemId = item.waitingItemId || previousReleaseItem?.waitingItemId;
    const waitingItem = (waiting.items || []).find((entry) => String(entry.id) === String(waitingItemId))
      || (waiting.items || []).find((entry) => Number(entry.productId) === Number(item.productId))
      || (waiting.items || []).find((entry) => String(entry.productCode || "").trim().toLocaleLowerCase("tr") === String(item.productCode || "").trim().toLocaleLowerCase("tr"));
    const quantity = Math.max(0, numberValue(item.preparedQuantity ?? item.quantity));
    const rollCount = Math.max(0, Math.trunc(numberValue(item.preparedRollCount ?? item.orderedRollCount)));
    const allowance = normalizeOrderCutAllowance({ ...item, preparedQuantity: quantity });
    const financeProduct = (db.products || []).find((product) => Number(product.id) === Number(waitingItem?.financeProductId))
      || (db.products || []).find((product) => String(product.code || product.sku || "").trim().toLocaleLowerCase("tr") === String(item.productCode || "").trim().toLocaleLowerCase("tr"));
    if (financeProduct && financeProduct.type !== "service") {
      changeStock(financeProduct, warehouse, -allowance.stockConsumptionQuantity);
      db.deferredDeliveryMovements.push({
        id: randomUUID(), waitingId: waiting.id, releaseId: release.id, orderId: order.id, orderNumber: order.number,
        sourceDocumentId: waiting.sourceDocumentId || null, productId: financeProduct.id,
        productCode: item.productCode, productName: item.productName, quantity: allowance.stockConsumptionQuantity,
        customerQuantity: quantity, rollCount, warehouse, createdAt: at, createdBy: actor,
      });
    }
    return { ...item, waitingItemId: waitingItem?.id || waitingItemId, deliveredQuantity: quantity, deliveredRollCount: rollCount };
  });
  release.deliveredAt = at;
  release.deliveryDate = order.deliveryDate;
  release.deliveredBy = actor;
  release.deliveryNote = order.deliveryNote || "";
  release.despatchNumber = order.despatchNumber || "";
  release.withoutDespatch = order.withoutDespatch === true;
  release.attachments = structuredClone((order.attachments || []).filter((attachment) => !attachment.deletedAt));
  waiting.updatedAt = at;
  waiting.updatedBy = actor;

  const summary = deliveryWaitingSummary(waiting);
  if (sourceDocument && summary.status === "completed") {
    sourceDocument.deferStockUntilDelivery = false;
    sourceDocument.stockDeliveryStatus = "delivered";
    sourceDocument.stockDeliveredAt = at;
    sourceDocument.stockDeliveredBy = actor;
    upsertDocumentJournal(db, sourceDocument);
    rebuildLotAccounting(db, {
      sourceDocumentId: sourceDocument.id,
      effectiveFrom: at,
      reason: "Bekleyen satışın bütün teslimatları tamamlandı",
    });
  }
}

const orderTcmbRates = createTcmbRateService({ cacheFile: join(DATA_DIR, "tcmb-order-rates.json") });
const latestTcmbRate = (currency, beforeDate) => orderTcmbRates.get(currency, beforeDate);

const CHAT_MEDIA_DIRS = { "/api/orders/chat/files/": "chat-files", "/api/orders/chat/images/": "chat-images", "/api/orders/chat/audio/": "chat-audio" };

async function purgeChatMedia(db, urls) {
  for (const url of new Set((urls || []).map(String))) {
    if ((db.chatMessages || []).some((m) => m.imageUrl === url || m.audioUrl === url || m.fileReference?.url === url)) continue;
    const prefix = Object.keys(CHAT_MEDIA_DIRS).find((key) => url.startsWith(key));
    const fileName = prefix ? url.slice(prefix.length) : "";
    if (prefix && /^[a-zA-Z0-9._-]+$/.test(fileName)) {
      try { await unlink(join(ORDER_UPLOAD_DIR, CHAT_MEDIA_DIRS[prefix], fileName)); } catch {}
    }
    if (prefix && db.chatUploads) delete db.chatUploads[url];
  }
}

async function handleOrderBoard(req, res, url, parts) {
  const db = await readDb();
  db.orderNotifications ??= [];
  const id = String(parts[1] ?? "");
  const workflowRole = orderWorkflowRole(req.authUser);
  const canSell = workflowRole === "owner" || hasPermission(req.authUser, "orders.create") || hasPermission(req.authUser, "order_forms.edit");
  const canPrepare = workflowRole === "owner" || workflowRole === "warehouse" || hasPermission(req.authUser, "orders.prepare");
  const canDeliver = workflowRole === "owner" || hasPermission(req.authUser, "orders.deliver");
  const canDeliverWithoutProof = workflowRole === "owner" || hasPermission(req.authUser, "orders.deliver_without_proof");

  if (req.method === "POST" && parts[1] === "ocr") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.create")) return send(res, 403, { error: "Sipariş görselini okumak için izniniz yok." });
    if (!VISION_OCR_API_KEY) return send(res, 503, { error: "Gelişmiş resim okuma henüz yapılandırılmadı." });
    const body = await parseBody(req, 10_000_000);
    const dataUrl = String(body?.imageData || "").trim();
    const image = dataUrl.match(/^data:image\/(?:png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
    if (!image) return send(res, 400, { error: "JPG, PNG, WEBP veya GIF resim seçin." });
    const bytes = Buffer.from(image[1], "base64");
    if (!bytes.length || bytes.length > 7_000_000) return send(res, 413, { error: "Resim en fazla 7 MB olabilir." });
    const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit" }).format(new Date());
    const meter = stateStore.reserveMeteredUse(`vision-ocr:${month}`, VISION_OCR_MONTHLY_LIMIT);
    if (!meter.allowed) return send(res, 429, { error: `Bu ayki resim okuma limiti (${meter.limit}) doldu. Yeni ayda yeniden açılacak.`, usage: meter });
    try {
      const visionResponse = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(VISION_OCR_API_KEY)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requests: [{ image: { content: image[1] }, features: [{ type: "DOCUMENT_TEXT_DETECTION" }], imageContext: { languageHints: ["tr", "az", "en"] } }] }),
        signal: AbortSignal.timeout(25_000),
      });
      const result = await visionResponse.json().catch(() => ({}));
      if (!visionResponse.ok || result?.responses?.[0]?.error) {
        throw new Error(String(result?.error?.message || result?.responses?.[0]?.error?.message || "Google Vision resmi okuyamadı."));
      }
      const text = String(result?.responses?.[0]?.fullTextAnnotation?.text || result?.responses?.[0]?.textAnnotations?.[0]?.description || "").replace(/\r/g, "").trim();
      if (!text) throw new Error("Resimde okunabilir sipariş metni bulunamadı.");
      return send(res, 200, { data: { text, usage: meter } });
    } catch (error) {
      // Keep the reservation even if Google returns an error or times out: a
      // request may already have reached the billed service. This makes the
      // in-app cap a real upper bound rather than an estimate.
      const message = error?.name === "TimeoutError" ? "Resim okuma zaman aşımına uğradı. Tekrar deneyin." : (error instanceof Error ? error.message : "Resim okunamadı.");
      return send(res, 502, { error: message });
    }
  }

  if (req.method === "GET" && parts[1] === "credit-usage") {
    if (workflowRole !== "owner" && !canViewOrderForms(req.authUser)) {
      return send(res, 403, { error: "Kontör kullanımını görmək üçün icazəniz yoxdur." });
    }
    const month = orderDocumentCreditMonth();
    const used = stateStore.meteredUseCount(orderDocumentCreditMeterKey(db, req.authUser, month));
    const freeUsed = Math.min(used, ORDER_DOCUMENT_CREDITS.freePerMonth);
    const billable = Math.max(0, used - ORDER_DOCUMENT_CREDITS.freePerMonth);
    const history = Array.from({ length: 12 }, (_, index) => {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - index);
      const historyMonth = orderDocumentCreditMonth(date);
      const historyUsed = stateStore.meteredUseCount(orderDocumentCreditMeterKey(db, req.authUser, historyMonth));
      const historyBillable = Math.max(0, historyUsed - ORDER_DOCUMENT_CREDITS.freePerMonth);
      return {
        month: historyMonth,
        used: historyUsed,
        freeLimit: ORDER_DOCUMENT_CREDITS.freePerMonth,
        freeUsed: Math.min(historyUsed, ORDER_DOCUMENT_CREDITS.freePerMonth),
        billable: historyBillable,
        unitPriceTry: ORDER_DOCUMENT_CREDITS.unitPriceTry,
        amountTry: historyBillable * ORDER_DOCUMENT_CREDITS.unitPriceTry,
      };
    });
    return send(res, 200, {
      data: {
        month,
        used,
        freeLimit: ORDER_DOCUMENT_CREDITS.freePerMonth,
        freeUsed,
        billable,
        unitPriceTry: ORDER_DOCUMENT_CREDITS.unitPriceTry,
        amountTry: billable * ORDER_DOCUMENT_CREDITS.unitPriceTry,
        continuesAfterLimit: true,
        history,
      },
    });
  }

  if (parts[1] === "chat") {
    const sub = parts[2];
    if (req.method === "POST") {
      const bucket = sub === "messages" ? "messages" : sub === "typing" ? "typing" : ["upload", "audio", "files"].includes(sub) ? "uploads" : "other";
      if (!chatRateLimit(String(req.authUser?.id || "anon"), bucket)) return send(res, 429, { error: "Çok fazla istek gönderdiniz. Lütfen biraz bekleyin." });
    }
    if (sub === "presence" && req.method === "POST") {
      const body = await parseBody(req).catch(() => ({}));
      const active = body?.active !== false;
      touchChatPresence(db, req.authUser, active);
      return send(res, 200, { data: { ok: true, active } });
    }
    if (sub === "events" && req.method === "GET") return openChatStream(req, res, req.authUser);
    if(sub==='typing' && req.method==='POST'){const body=await parseBody(req);const channelId=String(body.channelId||'');assertChatAccess(db,req.authUser,channelId);touchTyping(channelId,req.authUser);notifyChatStreams(db,channelId,{type:'typing',typing:getTyping(channelId,req.authUser)});return send(res,200,{data:{ok:true}});}
    if (sub === "profile") {
      if(req.method==='GET')return send(res,200,{data:chatProfile(db,req.authUser)});
      if(req.method==='POST'){const body=await parseBody(req,500000);const profile=saveChatProfile(db,req.authUser,body);await writeDb(db);return send(res,200,{data:profile});}
    }
    if(sub==='details' && req.method==='POST'){const body=await parseBody(req);const channel=updateChatGroup(db,req.authUser,body);await writeDb(db);notifyChatStreams(db,channel.id);return send(res,200,{data:channel});}
    if(sub==='details' && req.method==='GET')return send(res,200,{data:chatDetails(db,req.authUser,String(url.searchParams.get('channelId')||''))});
    if(sub==='preference' && req.method==='POST'){const body=await parseBody(req);const value=chatPreference(db,req.authUser,body);await writeDb(db);notifyChatStreams(db,String(body.channelId||''));return send(res,200,{data:value});}
    if(sub==='message-action' && req.method==='POST'){
      const body=await parseBody(req);
      const mediaUrls=[db.chatMessages.find(m=>m.id===String(body.messageId||'') && m.channelId===String(body.channelId||''))].filter(Boolean).flatMap(m=>[m.imageUrl,m.audioUrl,m.fileReference?.url]).filter(Boolean);
      const message=changeChatMessage(db,req.authUser,body);
      if(message.deletedAt)await purgeChatMedia(db,mediaUrls);
      await writeDb(db);notifyChatStreams(db,message.channelId);return send(res,200,{data:message});
    }
    if (sub === "channels") {
      if (req.method === "GET") {
        return send(res, 200, { data: getChatChannels(db, req.authUser) });
      }
      if (req.method === "POST") {
        const body = await parseBody(req);
        const channel = createChatChannel(db, req.authUser, body || {});
        await writeDb(db);
        return send(res, 201, { data: channel });
      }
    }
    if (sub === "avatar" && req.method === "GET") {
      if (!req.authUser?.id) return send(res, 401, { error: "Sohbet için giriş gerekli." });
      const rawId = String(parts[3] || "");
      let targetId = rawId;
      try { targetId = decodeURIComponent(rawId); } catch {}
      const target = (db.authUsers || []).find((u) => String(u.id) === targetId && u.active !== false);
      if (!target) return notFound(res);
      if (!canChatSeeUser(req.authUser, target)) return send(res, 403, { error: "Bu kullanıcıya erişim yetkiniz yok." });
      const avatar = getChatAvatar(db, targetId);
      if (!avatar) return notFound(res);
      const etag = `"${new Date(avatar.updatedAt || 0).getTime() || 0}"`;
      if (String(req.headers["if-none-match"] || "") === etag) {
        res.writeHead(304, { ETag: etag, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
        return res.end();
      }
      res.writeHead(200, { "Content-Type": avatar.mime, "Content-Length": avatar.bytes.length, "Cache-Control": "private, max-age=86400", ETag: etag, "X-Content-Type-Options": "nosniff" });
      return res.end(avatar.bytes);
    }
    if(sub==='files' && req.method==='POST'){
      const body=await parseBody(req,15000000);const name=String(body.name||'dosya').replace(/[\\/\r\n]/g,'_').slice(0,160);
      const ext=name.split('.').pop().toLowerCase();
      const mime={pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xls:'application/vnd.ms-excel',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',txt:'text/plain',csv:'text/csv'}[ext];
      const match=String(body.data||'').match(/^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/);
      if(!mime || !match)return send(res,400,{error:'PDF, Excel, Word, TXT veya CSV dosyası seçin.'});
      const buffer=Buffer.from(match[1],'base64');if(!buffer.length || buffer.length>10000000)return send(res,413,{error:'Dosya en fazla 10 MB olabilir.'});
      const filename=`file-${randomUUID()}.${ext}`;const dir=join(ORDER_UPLOAD_DIR,'chat-files');await mkdir(dir,{recursive:true});await writeFile(join(dir,filename),buffer);
      const fileUrl=`/api/orders/chat/files/${filename}`;db.chatUploads??={};db.chatUploads[fileUrl]={ownerId:String(req.authUser.id),name,mime,size:buffer.length};await writeDb(db);
      return send(res,201,{data:{url:fileUrl,name,size:buffer.length}});
    }
    if(sub==='files' && req.method==='GET'){
      const filename=String(parts[3]||'');if(!/^file-[a-zA-Z0-9-]+\.(pdf|xlsx|xls|docx|txt|csv)$/.test(filename))return notFound(res);
      const fileUrl=`/api/orders/chat/files/${filename}`;if(!canAccessChatMedia(db,req.authUser,fileUrl))return send(res,403,{error:'Bu dosyaya erişim yetkiniz yok.'});
      const meta=db.chatUploads?.[fileUrl];if(!meta)return notFound(res);
      try{const bytes=await readFile(join(ORDER_UPLOAD_DIR,'chat-files',filename));res.writeHead(200,{'content-type':meta.mime,'content-length':bytes.length,'content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(meta.name)}`,'cache-control':'private, no-store','x-content-type-options':'nosniff'});return res.end(bytes);}catch{return notFound(res);}
    }
    if (sub === "upload" && req.method === "POST") {
      const body = await parseBody(req, 10_000_000);
      const dataStr = String(body.data || "");
      const match = dataStr.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) return send(res, 400, { error: "Geçerli bir resim verisi (PNG, JPG, WEBP) yükleyin." });
      const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], "base64");
      if (!buffer.length || buffer.length > 8_000_000) return send(res, 413, { error: "Resim en fazla 8 MB olabilir." });
      const imgId = randomUUID();
      const fileName = `chat-${imgId}.${ext}`;
      const uploadDir = join(ORDER_UPLOAD_DIR, "chat-images");
      await mkdir(uploadDir, { recursive: true });
      await writeFile(join(uploadDir, fileName), buffer);
      db.chatUploads ??= {};
      db.chatUploads[`/api/orders/chat/images/${fileName}`] = { ownerId: String(req.authUser.id), createdAt: new Date().toISOString() };
      await writeDb(db);
      return send(res, 201, { data: { url: `/api/orders/chat/images/${fileName}` } });
    }
    if (sub === "images" && req.method === "GET") {
      const fileName = String(parts[3] || "");
      if (!/^chat-[a-zA-Z0-9\-_.]+\.(jpg|png|webp|gif)$/i.test(fileName)) return notFound(res);
      if (!canAccessChatMedia(db, req.authUser, `/api/orders/chat/images/${fileName}`)) return send(res, 403, { error: "Bu dosyaya erişim yetkiniz yok." });
      const filePath = join(ORDER_UPLOAD_DIR, "chat-images", fileName);
      try {
        const file = await readFile(filePath);
        const ext = fileName.split(".").pop().toLowerCase();
        const mimeTypes = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
        res.writeHead(200, {
          "Content-Type": mimeTypes[ext] || "application/octet-stream",
          "Content-Length": file.length,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        });
        return res.end(file);
      } catch {
        return notFound(res);
      }
    }
    if (sub === "audio" && req.method === "POST") {
      const body = await parseBody(req, 15_000_000);
      const dataStr = String(body.data || "").trim();
      const commaIndex = dataStr.indexOf(",");
      if (!dataStr.startsWith("data:") || commaIndex === -1) {
        return send(res, 400, { error: "Geçerli bir ses verisi (WEBM, MP4, WAV) yükleyin." });
      }
      const meta = dataStr.slice(5, commaIndex).toLowerCase();
      const rawBase64 = dataStr.slice(commaIndex + 1).replace(/\s+/g, "");
      let ext = "webm";
      if (meta.includes("mp4") || meta.includes("m4a")) ext = "mp4";
      else if (meta.includes("ogg")) ext = "ogg";
      else if (meta.includes("wav") || meta.includes("wave")) ext = "wav";
      else if (meta.includes("aac")) ext = "aac";
      else if (meta.includes("mpeg") || meta.includes("mp3")) ext = "mp3";
      const buffer = Buffer.from(rawBase64, "base64");
      if (!buffer.length || buffer.length > 10_000_000) return send(res, 413, { error: "Ses kaydı en fazla 10 MB olabilir." });
      const audioId = randomUUID();
      const fileName = `voice-${audioId}.${ext}`;
      const uploadDir = join(ORDER_UPLOAD_DIR, "chat-audio");
      await mkdir(uploadDir, { recursive: true });
      await writeFile(join(uploadDir, fileName), buffer);
      db.chatUploads ??= {};
      db.chatUploads[`/api/orders/chat/audio/${fileName}`] = { ownerId: String(req.authUser.id), createdAt: new Date().toISOString() };
      await writeDb(db);
      return send(res, 201, { data: { url: `/api/orders/chat/audio/${fileName}` } });
    }
    if (sub === "audio" && req.method === "GET") {
      const fileName = String(parts[3] || "");
      if (!/^voice-[a-zA-Z0-9\-_.]+\.(webm|ogg|mp4|m4a|wav|aac)$/i.test(fileName)) return notFound(res);
      if (!canAccessChatMedia(db, req.authUser, `/api/orders/chat/audio/${fileName}`)) return send(res, 403, { error: "Bu dosyaya erişim yetkiniz yok." });
      const filePath = join(ORDER_UPLOAD_DIR, "chat-audio", fileName);
      try {
        const file = await readFile(filePath);
        const ext = fileName.split(".").pop().toLowerCase();
        const mimeTypes = {
          webm: "audio/webm",
          ogg: "audio/ogg",
          mp4: "audio/mp4",
          m4a: "audio/mp4",
          wav: "audio/wav",
          aac: "audio/aac",
        };
        const mime = mimeTypes[ext] || "audio/webm";
        const range = String(req.headers?.range || "").trim();
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          const total = file.length;
          let start = match && match[1] ? Number(match[1]) : null;
          let end = match && match[2] ? Number(match[2]) : null;
          if (!match || (start === null && end === null)) {
            res.writeHead(416, { "Content-Range": `bytes */${total}`, "X-Content-Type-Options": "nosniff" });
            return res.end();
          }
          if (start === null) {
            start = Math.max(0, total - end);
            end = total - 1;
          } else if (end === null || end >= total) {
            end = total - 1;
          }
          if (start > end || start >= total) {
            res.writeHead(416, { "Content-Range": `bytes */${total}`, "X-Content-Type-Options": "nosniff" });
            return res.end();
          }
          const chunk = file.subarray(start, end + 1);
          res.writeHead(206, {
            "Content-Type": mime,
            "Content-Length": chunk.length,
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
          });
          return res.end(chunk);
        }
        res.writeHead(200, {
          "Content-Type": mime,
          "Content-Length": file.length,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        });
        return res.end(file);
      } catch {
        return notFound(res);
      }
    }
    if (sub === "mute" && req.method === "POST") {
      const body=await parseBody(req);
      const result=setChatMuted(db,req.authUser,String(body.channelId || ''),body.muted);
      await writeDb(db);
      notifyChatStreams(db,String(body.channelId || ''));
      return send(res,200,{data:result});
    }
    if (sub === "pin" && req.method === "POST") {
      const body = await parseBody(req);
      const result = toggleChatPin(db, req.authUser, body || {});
      await writeDb(db);
      notifyChatStreams(db, String(body?.channelId || ''));
      return send(res, 200, { data: result });
    }
    if (sub === "tasks") {
      if (req.method === "GET") return send(res, 200, { data: listChatTasks(db, req.authUser) });
      if (req.method === "POST" && parts[3] === "status") {
        const body = await parseBody(req);
        const task = setChatTaskStatus(db, req.authUser, body || {});
        await writeDb(db);
        notifyChatStreams(db, task.channelId || "orders-export", { type: "changed" });
        return send(res, 200, { data: task });
      }
      if (req.method === "POST") {
        const body = await parseBody(req);
        const channelId = String(body?.channelId || "general");
        assertChatAccess(db, req.authUser, channelId);
        const task = createChatTask(db, req.authUser, body || {});
        const dueText = task.dueAt ? ` · son: ${new Date(task.dueAt).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "";
        const posted = postChatMessage(db, req.authUser, { channelId, text: `📌 Görev: ${task.title} · @${task.assigneeName}${dueText}`, clientMessageId: body?.clientMessageId });
        const taskReference = { id: task.id, title: task.title, assigneeId: task.assigneeId, assigneeName: task.assigneeName, dueAt: task.dueAt, status: task.status };
        const stored = db.chatMessages.find((item) => item.id === posted.id);
        if (stored) stored.taskReference = taskReference;
        const message = { ...posted, taskReference };
        const assignee = (db.authUsers || []).find((user) => String(user.id) === task.assigneeId);
        if (assignee) {
          const dueLabel = task.dueAt ? new Date(task.dueAt).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "tarih yok";
          await notifyUsers(db, { id: `task:${task.id}`, approvalForm: null, isTest: false }, [assignee], "task_assigned", `Yeni görev: ${task.title}`, `${req.authUser?.name || "Ekip"} · ${dueLabel}`, req.authUser);
        }
        await writeDb(db);
        notifyChatStreams(db, channelId, { type: "message", message });
        return send(res, 201, { data: { task, message } });
      }
    }
    if (sub === "assistant-query" && req.method === "POST") {
      const body = await parseBody(req);
      const question = String(body?.question || "").trim();
      const permissions = {
        products: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "products.view"),
        orders: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "orders.view"),
        customers: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "counterparties.view"),
      };
      if (body?.stream === true) {
        res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
        res.flushHeaders?.();
        const emit = (event) => { if (!res.destroyed && !res.writableEnded) res.write(JSON.stringify(event) + "\n"); };
        const answer = await answerAssistantAsync(db, req.authUser, question, permissions, delta => emit({ type: "delta", delta }));
        emit({ type: "done", text: answer.text });
        res.end();
        return;
      }
      const answer = await answerAssistantAsync(db, req.authUser, question, permissions);
      return send(res, 200, { data: answer, text: answer?.text || "" });
    }
    if (sub === "messages") {
      if (req.method === "GET") {
        const channelId = url.searchParams.get("channelId") || "general";
        const limit = Number(url.searchParams.get("limit")) || 50;
        const before = url.searchParams.get("before") || null;
        const result = getChatMessages(db, req.authUser, channelId, { limit, before, search: url.searchParams.get("search") || "" });
        result.typing=getTyping(channelId,req.authUser);
        return send(res, 200, { data: result });
      }
      if (req.method === "POST") {
        const body = await parseBody(req, 10_000_000);
        const targetChannelId = String(body?.channelId || "general");
        const isAssistantChannel = targetChannelId.startsWith("assistant:");
        // "/fiyat 00233" answers in the channel instead of storing the command itself
        const priceMatch = /^\/(?:fiyat|price|qiym[əe]t|qiymet)\b\s*(.*)$/i.exec(String(body?.text || "").trim());
        if (priceMatch && !isAssistantChannel) {
          assertChatAccess(db, req.authUser, targetChannelId);
          const canSeeProducts = orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "products.view");
          const answer = chatPriceAnswer(db, targetChannelId, priceMatch[1], canSeeProducts);
          await writeDb(db);
          notifyChatStreams(db, targetChannelId, { type: "message", message: answer });
          return send(res, 201, { data: answer });
        }
        const message = postChatMessage(db, req.authUser, body || {});
        let assistantReply = null;
        if (isAssistantChannel) {
          const permissions = {
            products: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "products.view"),
            orders: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "orders.view"),
            customers: orderWorkflowRole(req.authUser) === "owner" || hasPermission(req.authUser, "counterparties.view"),
          };
          let partial = "";
          const history = (db.chatMessages || [])
            .filter(item => item.channelId === message.channelId && item.id !== message.id && !item.deletedAt)
            .slice(-6).map(item => ({ role: item.senderId === "system" ? "assistant" : "user", content: String(item.text || "").slice(0, 600) }));
          const answer = await answerAssistantAsync(db, req.authUser, String(body?.text || ""), permissions, delta => {
            partial += delta;
            notifyChatStreams(db, message.channelId, { type: "assistant-delta", requestId: message.id, text: partial });
          }, history);
          assistantReply = postSystemMessage(db, message.channelId, answer);
        }
        await writeDb(db);

        notifyChatStreams(db, message.channelId, { type: "message", message });
        if (assistantReply) notifyChatStreams(db, message.channelId, { type: "message", message: assistantReply });

        // Send HTTP response INSTANTLY (10ms) - do not wait on network push notifications
        send(res, 201, { data: message });
        if (assistantReply) return;

        // Dispatch Web Push Notifications asynchronously in background
        if (VAPID_PUBLIC_KEY && !message.duplicate) {
          (async () => {
            try {
              const currentUserId = String(req.authUser?.id || "");
              let recipientUserIds = [];
              let pushTitle = req.authUser?.name || "Ekip Üyesi";

              if (message.channelId.startsWith("dm:")) {
                const parts = message.channelId.split(":");
                const otherId = parts[1] === currentUserId ? parts[2] : parts[1];
                if (otherId) recipientUserIds.push(otherId);
              } else {
                const channel = (db.chatChannels || []).find((c) => c.id === message.channelId);
                pushTitle = `${channel?.name || "Grup"} · ${req.authUser?.name || "Ekip"}`;
                recipientUserIds = (db.authUsers || [])
                  .filter((u) => u.active !== false && String(u.id) !== currentUserId)
                  .map((u) => String(u.id));
              }

              const pushBody = message.text || (message.audioUrl ? "🎤 Sesli mesaj gönderdi" : (message.imageUrl ? "📷 Fotoğraf gönderdi" : (message.productReference ? `🏷️ ${message.productReference.name}` : (message.orderReference ? `📦 ${message.orderReference.number}` : "Yeni mesaj"))));
              const pushPayload = JSON.stringify({
                title: pushTitle,
                body: pushBody,
                type: "chat_message",
                channelId: message.channelId,
                url: `/?chat=${encodeURIComponent(message.channelId)}`,
              });

              const invalidEndpoints = new Set();
              await Promise.all((db.pushSubscriptions || [])
                .filter((entry) => recipientUserIds.includes(String(entry.userId)) && !db.chatMuted?.[String(entry.userId)]?.[message.channelId])
                .map(async (item) => {
                  try {
                    await webPush.sendNotification(item.subscription, pushPayload, { TTL: 86_400, urgency: "high", timeout: 4000 });
                    item.lastSuccessAt = new Date().toISOString();
                  } catch (error) {
                    item.lastError = `${error?.statusCode || "push"}: ${error?.message || "Bildirim gönderilemedi"}`.slice(0, 300);
                    item.lastErrorAt = new Date().toISOString();
                    if ([404, 410].includes(error?.statusCode)) invalidEndpoints.add(item.endpoint);
                  }
                })
              );
              if (invalidEndpoints.size) {
                db.pushSubscriptions = db.pushSubscriptions.filter((entry) => !invalidEndpoints.has(entry.endpoint));
              }
            } catch {
              // Ignore background push error
            }
          })().catch(() => {});
        }
        return;
      }
    }
    if (sub === "read" && req.method === "POST") {
      const body = await parseBody(req);
      const result = markChatRead(db, req.authUser, body?.channelId, body?.messageId);
      await writeDb(db);
      notifyChatStreams(db, String(body?.channelId || ''));
      return send(res, 200, { data: result });
    }
    return notFound(res);
  }

  if (req.method === "GET" && parts[1] === "print-settings") {
    const settings = db.companySettings?.printSettings ?? defaultPrintSettings;
    return send(res, 200, { data: {
      companyName: settings.companyName,
      brandSubtitle: settings.brandSubtitle,
      addressLine: settings.addressLine,
      phone: settings.phone,
      email: settings.email,
      website: settings.website,
      taxOffice: settings.taxOffice,
      taxNumber: settings.taxNumber,
      companyLogo: settings.companyLogo,
      companyStamp: settings.companyStamp,
    } });
  }

  if (req.method === "GET" && parts[1] === "push-config") return send(res, 200, { data: { publicKey: VAPID_PUBLIC_KEY } });

  if (parts[1] === "notification-preferences") {
    const user = db.authUsers.find((entry) => String(entry.id) === String(req.authUser?.id));
    if (!user) return send(res, 404, { error: "Kullanıcı bulunamadı." });
    const permissions = user.notificationPermissions ?? { events: {} };
    if (req.method === "GET") return send(res, 200, { data: {
      preferences: user.notificationPreferences ?? { inApp: true, push: true, events: {} },
      permissions,
    } });
    if (req.method === "PATCH") {
      const body = await parseBody(req);
      const requestedEvents = body.events && typeof body.events === "object" ? body.events : {};
      const currentEvents = user.notificationPreferences?.events ?? {};
      user.notificationPreferences = {
        inApp: body.inApp !== false,
        push: body.push !== false,
        events: Object.fromEntries(Object.entries({ ...currentEvents, ...requestedEvents }).map(([key, value]) => [key, permissions.events?.[key] === false ? false : value !== false])),
      };
      await writeDb(db);
      return send(res, 200, { data: { preferences: user.notificationPreferences, permissions } });
    }
    return notFound(res);
  }

  if (req.method === "POST" && parts[1] === "push-subscriptions") {
    const body = await parseBody(req);
    const endpoint = String(body.subscription?.endpoint || "").trim();
    if (!endpoint || !body.subscription?.keys) return send(res, 400, { error: "Bildirim aboneliği geçersizdir." });
    const existing = (db.pushSubscriptions || []).find((item) => item.endpoint === endpoint);
    if (existing) {
      existing.userId = req.authUser.id;
      existing.subscription = body.subscription;
      existing.lastRegisteredAt = new Date().toISOString();
    } else {
      db.pushSubscriptions ??= [];
      db.pushSubscriptions.push({ id: randomUUID(), endpoint, userId: req.authUser.id, subscription: body.subscription, createdAt: new Date().toISOString() });
    }
    await writeDb(db);
    return send(res, 201, { data: { enabled: true } });
  }

  if (req.method === "POST" && parts[1] === "push-test") {
    const subscriptions = (db.pushSubscriptions || []).filter((item) => item.userId === req.authUser.id);
    let delivered = 0;
    for (const item of subscriptions) {
      try {
        await webPush.sendNotification(item.subscription, JSON.stringify({ title: "AriX bildirim testi", body: "Bu cihaz bildirim almaya hazır.", type: "test", url: "/" }), { timeout: 5000 });
        item.lastSuccessAt = new Date().toISOString();
        delete item.lastError;
        delete item.lastErrorAt;
        delivered += 1;
      } catch (error) {
        item.lastError = `${error?.statusCode || "push"}: ${error?.message || "Bildirim gönderilemedi"}`.slice(0, 300);
        item.lastErrorAt = new Date().toISOString();
        if ([404, 410].includes(error?.statusCode)) db.pushSubscriptions = db.pushSubscriptions.filter((entry) => entry.endpoint !== item.endpoint);
      }
    }
    await writeDb(db);
    return send(res, 200, { data: { delivered } });
  }

  if (parts[1] === "notification-control" && ["GET", "PATCH"].includes(req.method)) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "employees.manage")) {
      return send(res, 403, { error: "Bildirim gönderimini yönetmek için kullanıcı yönetimi yetkisi gerekir." });
    }
    if (req.method === "PATCH") {
      const body = await parseBody(req);
      const paused = body.paused === true;
      db.notificationControl = {
        paused,
        updatedAt: new Date().toISOString(),
        updatedBy: req.authUser?.name || "AriX",
      };
      await writeDb(db);
    }
    return send(res, 200, { data: {
      paused: db.notificationControl?.paused === true,
      updatedAt: db.notificationControl?.updatedAt || null,
      updatedBy: db.notificationControl?.updatedBy || "",
    } });
  }

  if (req.method === "GET" && parts[1] === "notifications" && parts[2] === "recipients") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "notifications.broadcast") && !hasPermission(req.authUser, "employees.manage")) {
      return send(res, 403, { error: "Duyuru alıcılarını görmek için yetkiniz yok." });
    }
    const users = db.authUsers
      .filter((user) => user.active !== false && user.companyId === req.authUser?.companyId)
      .map((user) => ({ id: user.id, name: user.name, role: user.role }))
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "tr"));
    return send(res, 200, { data: users });
  }

  if (req.method === "POST" && parts[1] === "notifications" && parts[2] === "broadcast") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "notifications.broadcast") && !hasPermission(req.authUser, "employees.manage")) {
      return send(res, 403, { error: "Duyuru göndermek için yetkiniz yok." });
    }
    const body = await parseBody(req);
    const isTest = body.test === true;
    const title = String(isTest ? "AriX test bildirimi" : body.title || "").trim().slice(0, 100);
    const announcement = String(isTest ? "Bildirim sistemi çalışıyor." : body.message || "").trim().slice(0, 500);
    if (!title || !announcement) return send(res, 400, { error: "Bildirim başlığı ve mesajı zorunludur." });
    const recipientUserIds = !isTest && Array.isArray(body.recipientUserIds)
      ? body.recipientUserIds.map((value) => String(value || "").trim()).filter(Boolean)
      : [];
    const message = `${announcement} · Gönderen: ${req.authUser?.name || "AriX"}`;
    const result = await broadcastNotification(db, { title, message, type: isTest ? "broadcast_test" : "announcement", actor: req.authUser, recipientUserIds });
    await writeDb(db);
    return send(res, 201, { data: result });
  }

  if (req.method === "GET" && parts[1] === "notifications" && parts[2] === "history") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "notifications.broadcast") && !hasPermission(req.authUser, "employees.manage")) {
      return send(res, 403, { error: "Bildirim geçmişini görmek için yetkiniz yok." });
    }
    const groups = new Map();
    for (const item of [...(db.orderNotifications || [])]
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
      .slice(0, 1000)) {
      const timestamp = new Date(item.createdAt || 0).getTime();
      const timeBucket = Number.isFinite(timestamp) ? Math.floor(timestamp / 10_000) : 0;
      const key = [item.type, item.title, item.message, item.createdBy, item.orderId, item.dayKey, timeBucket].join("|");
      let group = groups.get(key);
      if (!group) {
        group = {
          id: item.id,
          type: item.type,
          title: item.title,
          message: item.message,
          createdAt: item.createdAt,
          createdBy: item.createdBy || "AriX",
          orderId: item.orderId || "",
          dayKey: item.dayKey || "",
          recipients: [],
          readCount: 0,
        };
        groups.set(key, group);
      }
      if (item.recipientName && !group.recipients.includes(item.recipientName)) group.recipients.push(item.recipientName);
      if (item.readAt) group.readCount += 1;
      if (String(item.createdAt) > String(group.createdAt)) group.createdAt = item.createdAt;
    }
    const data = [...groups.values()]
      .map((group) => ({ ...group, recipients: group.recipients.sort((left, right) => left.localeCompare(right, "tr")) }))
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
      .slice(0, 100);
    return send(res, 200, { data });
  }

  if (req.method === "GET" && parts[1] === "notifications") {
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const data = db.orderNotifications
      .filter((item) => String(item.recipientUserId || "") === actorId || normalizeSalesRepresentativeName(item.recipientName || "") === actorName)
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
      .slice(0, 50);
    return send(res, 200, { data });
  }

  if (req.method === "PATCH" && parts[1] === "notifications" && parts[2]) {
    const notification = db.orderNotifications.find((item) => String(item.id) === String(parts[2]));
    if (!notification) return notFound(res);
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    if (String(notification.recipientUserId || "") !== actorId && normalizeSalesRepresentativeName(notification.recipientName || "") !== actorName) return notFound(res);
    notification.readAt = new Date().toISOString();
    await writeDb(db);
    return send(res, 200, { data: notification });
  }

  if (req.method === "POST" && parts[1] === "notifications" && parts[2] === "read-all") {
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const readAt = new Date().toISOString();
    let updated = 0;
    for (const notification of db.orderNotifications) {
      const belongsToActor = String(notification.recipientUserId || "") === actorId || normalizeSalesRepresentativeName(notification.recipientName || "") === actorName;
      if (belongsToActor && !notification.readAt) {
        notification.readAt = readAt;
        updated += 1;
      }
    }
    await writeDb(db);
    return send(res, 200, { data: { updated, readAt } });
  }

  if (req.method === "GET" && parts[1] === "exchange-rate") {
    const currency = String(url.searchParams.get("currency") || "USD").toUpperCase();
    if (!["TRY", "USD", "EUR"].includes(currency)) return send(res, 400, { error: "Dəstəklənməyən valyuta." });
    const requestedDate = String(url.searchParams.get("date") || new Date().toISOString().slice(0, 10));
    res.setHeader("cache-control", "no-store, no-cache, must-revalidate");
    try { return send(res, 200, { data: await latestTcmbRate(currency, requestedDate) }); }
    catch (cause) { return send(res, 503, { error: cause instanceof Error ? cause.message : "TCMB məzənnəsi alınmadı." }); }
  }

  if (["GET", "HEAD"].includes(req.method) && parts[1] === "attachments" && parts[2]) {
    const attachmentId = String(parts[2]);
    const orders = [...(db.orderBoard || []), ...(db.orderTrash || [])];
    const attachment = orders.flatMap((order) => order.attachments || []).find((item) => String(item.id) === attachmentId);
    if (!attachment?.storageName) return notFound(res);
    if (attachment.deletedAt && normalizedRole(req.authUser?.role) !== "sahib") return notFound(res);
    try {
      const file = await readFile(join(ORDER_UPLOAD_DIR, attachment.storageName));
      const commonHeaders = {
        "content-type": attachment.mimeType || "application/octet-stream",
        "content-disposition": `${url.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(attachment.name || "document")}`,
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
        "accept-ranges": "bytes",
        etag: `"${attachment.id}-${file.length}"`,
      };
      const range = String(req.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
      if (range) {
        const requestedStart = range[1] ? Number(range[1]) : null;
        const requestedEnd = range[2] ? Number(range[2]) : null;
        const start = requestedStart ?? Math.max(0, file.length - (requestedEnd || file.length));
        const end = Math.min(file.length - 1, requestedStart === null ? file.length - 1 : (requestedEnd ?? file.length - 1));
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= file.length) {
          res.writeHead(416, { ...commonHeaders, "content-range": `bytes */${file.length}` });
          res.end();
          return;
        }
        const chunk = file.subarray(start, end + 1);
        res.writeHead(206, { ...commonHeaders, "content-length": chunk.length, "content-range": `bytes ${start}-${end}/${file.length}` });
        res.end(req.method === "HEAD" ? undefined : chunk);
        return;
      }
      res.writeHead(200, { ...commonHeaders, "content-length": file.length });
      res.end(req.method === "HEAD" ? undefined : file);
      return;
    } catch {
      return notFound(res);
    }
  }

  if (req.method === "GET" && parts[1] === "delivery-photos" && parts[2]) {
    const orderId = String(parts[2]);
    const order = [...(db.orderBoard || []), ...(db.orderTrash || [])].find((item) => String(item.id) === orderId);
    if (!order?.deliveryPhoto) return notFound(res);
    try {
      if (order.deliveryPhotoStorageName) {
        const file = await readFile(join(ORDER_UPLOAD_DIR, order.deliveryPhotoStorageName));
        res.writeHead(200, { "content-type": order.deliveryPhotoMimeType || "image/jpeg", "content-length": file.length, "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" });
        res.end(file);
        return;
      }
      const match = String(order.deliveryPhoto).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return notFound(res);
      const file = Buffer.from(match[2], "base64");
      res.writeHead(200, { "content-type": match[1], "content-length": file.length, "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" });
      res.end(file);
      return;
    } catch {
      return notFound(res);
    }
  }

  if (parts[1] === "day") {
    if (normalizedRole(req.authUser?.role) !== "sahib" && !hasPermission(req.authUser, req.method === "GET" ? "orders.days.view" : "orders.days.manage")) {
      return send(res, 403, { error: "Gün arxivinə baxmaq üçün icazəniz yoxdur." });
    }
    const requestedDate = url.searchParams.get("date");
    const date = String(requestedDate || (req.method === "GET" ? activeOrderDayKey(db) : orderDayKey())).trim();
    const existing = db.orderDays.find((item) => item.date === date);
    if (req.method === "GET") return send(res, 200, { data: existing ? { ...existing, closed: isEffectiveClosedOrderDay(existing) } : { date, closed: false } });
    if (req.method === "POST") {
      if (normalizedRole(req.authUser?.role) !== "sahib" && !hasPermission(req.authUser, "orders.days.manage")) return send(res, 403, { error: "Günü açıb bağlamaq üçün icazəniz yoxdur." });
      const body = await parseBody(req);
      const closed = body.closed === true;
      const now = new Date().toISOString();
      if (date > orderDayKey(new Date(now))) return send(res, 400, { error: "Gelecekteki bir iş günü kapatılamaz." });
      const actor = req.authUser?.name ?? "Sahib";
      let record = existing || { date };
      if (closed) {
        record = closeOrderDay(db, date, actor, { now: new Date(now), actorUser: req.authUser }).record;
      } else {
        record.closed = false;
        record.updatedAt = now;
        record.updatedBy = actor;
        record.openedAt = now;
        record.openedBy = actor;
        if (!existing) db.orderDays.push(record);
      }
      await writeDb(db);
      return send(res, 200, { data: record });
    }
    return notFound(res);
  }

  if (req.method === "GET" && parts[1] === "archived") {
    const canViewAll = workflowRole === "owner" || workflowRole === "warehouse" || hasPermission(req.authUser, "orders.view_all");
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const maySee = (order) => {
      if (canViewAll) return true;
      if (String(order.createdByUserId || "") === actorId) return true;
      if (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName) return true;
      const assignedId = String(order.approvalForm?.salesRepresentativeUserId || "");
      const assignedName = normalizeSalesRepresentativeName(order.approvalForm?.salesRepresentative || "");
      return assignedId ? assignedId === actorId : Boolean(assignedName && assignedName === actorName);
    };
    const archived = db.orderBoard
      .filter((order) => order.archivedAt && !order.deferredDeliveryWaitingId && maySee(order))
      .sort((left, right) => String(right.archivedAt).localeCompare(String(left.archivedAt)));
    return send(res, 200, { data: archived.map((order) => orderWithPresence(order, req.authUser)) });
  }

  if (parts[1] === "trash") {
    db.orderTrash ??= [];
    const trashId = String(parts[2] ?? "");
    if (req.method === "GET" && !trashId) {
      const canManageTrash = normalizedRole(req.authUser?.role) === "sahib" || hasPermission(req.authUser, "trash.manage");
      const actorId = String(req.authUser?.id || "");
      const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
      const maySee = (order) => canManageTrash || String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
      const deleted = db.orderTrash.filter(maySee);
      const cancelled = db.orderBoard.filter((order) => order.status === "cancelled" && maySee(order));
      return send(res, 200, { data: [...deleted, ...cancelled].sort((left, right) => String(right.deletedAt || right.updatedAt).localeCompare(String(left.deletedAt || left.updatedAt))).map((order) => orderWithPresence(order, req.authUser)) });
    }
    if (normalizedRole(req.authUser?.role) !== "sahib" && !hasPermission(req.authUser, "trash.manage")) return send(res, 403, { error: "Silinən sifarişləri idarə etmək üçün icazəniz yoxdur." });
    if (req.method === "POST" && trashId && parts[3] === "restore") {
      const index = db.orderTrash.findIndex((item) => String(item.id) === trashId);
      if (index < 0) return notFound(res);
      const order = db.orderTrash[index];
      const restoredAt = new Date().toISOString();
      const restoredBy = req.authUser?.name ?? "Sahib";
      const releaseRestore = restoreDeferredRelease(db, order, restoredBy, restoredAt);
      if (!releaseRestore.ok) return send(res, 409, { error: releaseRestore.error });
      db.orderTrash.splice(index, 1);
      delete order.deletedAt;
      delete order.deletedBy;
      order.updatedAt = restoredAt;
      order.audit ??= [];
      order.audit.push({ id: randomUUID(), action: "restored", by: restoredBy, userId: req.authUser?.id, at: order.updatedAt });
      db.orderBoard.push(order);
      await writeDb(db);
      return send(res, 200, { data: orderWithPresence(order, req.authUser) });
    }
    if (req.method === "DELETE" && trashId) {
      const before = db.orderTrash.length;
      db.orderTrash = db.orderTrash.filter((item) => String(item.id) !== trashId);
      if (db.orderTrash.length === before) return notFound(res);
      await writeDb(db);
      return send(res, 200, { ok: true });
    }
    return notFound(res);
  }

  if (req.method === "GET" && parts[1] === "catalog" && parts[2] && parts[3] === "stock-history") {
    const productId = Number(parts[2]);
    const product = db.orderCatalog.find((item) => Number(item.id) === productId);
    if (!product) return notFound(res);
    db.stockTransactions ??= [];
    return send(res, 200, { data: db.stockTransactions.filter((item) => Number(item.productId) === productId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) });
  }

  if (req.method === "GET" && parts[1] === "catalog") {
    const reservedByProduct = new Map();
    for (const order of db.orderBoard.filter((item) => !item.deletedAt && ["new", "preparing", "ready"].includes(item.status))) {
      for (const item of (Array.isArray(order.items) ? order.items : [])) {
        const productId = Number(item.productId);
        if (!productId) continue;
        const allowance = normalizeOrderCutAllowance(item);
        reservedByProduct.set(productId, (reservedByProduct.get(productId) ?? 0) + allowance.stockConsumptionQuantity);
      }
    }
    return send(res, 200, { data: db.orderCatalog.map((product) => {
      const physicalQuantity = Number.isFinite(Number(product.physicalQuantity)) ? Number(product.physicalQuantity) : 0;
      const reservedQuantity = reservedByProduct.get(Number(product.id)) ?? 0;
      return { ...product, physicalQuantity, reservedQuantity, availableQuantity: physicalQuantity - reservedQuantity, rollCount: Math.max(0, Number(product.rollCount) || 0) };
    }) });
  }

  if (req.method === "POST" && parts[1] === "catalog" && parts[2] && parts[3] === "stock-transaction") {
    const productId = Number(parts[2]);
    const product = db.orderCatalog.find((item) => Number(item.id) === productId);
    if (!product) return notFound(res);
    const body = await parseBody(req, 3_000_000);
    const type = String(body.type || "");
    const permissionByType = {
      adjustment: "stock.adjust",
      writeoff: "stock.writeoff",
      transfer: "stock.transfer",
      purchase: "stock.purchase",
      loan_purchase: "stock.loan_purchase",
    };
    const requiredPermission = permissionByType[type];
    if (!requiredPermission) return send(res, 400, { error: "Geçersiz stok işlem türü." });
    if (workflowRole !== "owner" && !hasPermission(req.authUser, requiredPermission)) return send(res, 403, { error: "Bu stok işlemi için yetkiniz yok." });
    const quantity = Math.abs(Number(body.quantity));
    const rollCount = Math.abs(Math.trunc(Number(body.rollCount || 0)));
    if (type !== "transfer" && (!Number.isFinite(quantity) || quantity <= 0)) return send(res, 400, { error: "Geçerli bir metre miktarı girin." });
    if (!String(body.note || "").trim()) return send(res, 400, { error: "İşlem açıklaması zorunludur." });
    if (type === "transfer" && (!String(body.fromLocation || "").trim() || !String(body.toLocation || "").trim())) return send(res, 400, { error: "Çıkış ve hedef konumu zorunludur." });
    const beforeQuantity = Number(product.physicalQuantity || 0);
    const beforeRollCount = Number(product.rollCount || 0);
    const direction = type === "writeoff" ? -1 : type === "transfer" ? 0 : 1;
    const signedQuantity = direction * quantity;
    const signedRollCount = direction * rollCount;
    if (beforeQuantity + signedQuantity < 0 || beforeRollCount + signedRollCount < 0) return send(res, 400, { error: "İşlem stok miktarını sıfırın altına düşürüyor." });
    const now = new Date().toISOString();
    const documentNumber = `STK-${now.slice(0, 10).replaceAll("-", "")}-${String(Date.now()).slice(-6)}`;
    let attachment = null;
    const attachmentMatch = String(body.attachmentData || "").match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (attachmentMatch) {
      const file = Buffer.from(attachmentMatch[2], "base64");
      if (file.length > 2_000_000) return send(res, 413, { error: "Stok evrakı en fazla 2 MB olabilir." });
      await mkdir(STOCK_IMPORT_DIR, { recursive: true });
      const safeName = String(body.attachmentName || "stok-evraki").replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
      const archivedFile = `${documentNumber}-${safeName}`;
      await writeFile(join(STOCK_IMPORT_DIR, archivedFile), file);
      attachment = { name: safeName, mimeType: attachmentMatch[1], archivedFile, size: file.length };
    }
    product.physicalQuantity = beforeQuantity + signedQuantity;
    product.rollCount = beforeRollCount + signedRollCount;
    product.stockUpdatedAt = now;
    product.stockUpdatedBy = req.authUser?.name ?? "Kullanıcı";
    db.stockTransactions ??= [];
    const transaction = {
      id: randomUUID(), documentNumber, productId, productCode: product.code || product.sku || "", productName: product.name,
      type, quantity, rollCount, signedQuantity, signedRollCount,
      beforeQuantity, afterQuantity: product.physicalQuantity, beforeRollCount, afterRollCount: product.rollCount,
      fromLocation: String(body.fromLocation || "").trim(), toLocation: String(body.toLocation || "").trim(),
      counterparty: String(body.counterparty || "").trim(), note: String(body.note || "").trim().slice(0, 500),
      loanOutstanding: type === "loan_purchase" ? quantity : 0,
      loanOutstandingRollCount: type === "loan_purchase" ? rollCount : 0, attachment,
      createdAt: now, createdBy: req.authUser?.name ?? "Kullanıcı", createdByUserId: req.authUser?.id || "",
    };
    db.stockTransactions.unshift(transaction);
    await writeDb(db);
    return send(res, 201, { data: transaction, product });
  }

  if (req.method === "POST" && parts[1] === "catalog" && parts[2] === "stock-import") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "products.manage")) return send(res, 403, { error: "Stok içe aktarma yetkiniz yok." });
    const body = await parseBody(req, 2_000_000);
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!rows.length) return send(res, 400, { error: "Excel dosyasında stok satırı bulunamadı." });
    const errors = [];
    const updates = [];
    let created = 0;
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index] ?? {};
      const code = String(row.code ?? row.sku ?? "").trim().toLocaleLowerCase("tr");
      if (!code) {
        errors.push({ row: index + 2, code: "", error: "Ürün kodu boş." });
        continue;
      }
      let product = db.orderCatalog.find((item) => [item.code, item.sku].some((value) => String(value ?? "").trim().toLocaleLowerCase("tr") === code));
      if (!product) {
        const originalCode = String(row.code ?? row.sku ?? "").trim();
        product = {
          id: db.orderCatalog.length ? Math.max(...db.orderCatalog.map((item) => Number(item.id) || 0)) + 1 : 1,
          name: String(row.name ?? originalCode).trim() || originalCode,
          code: originalCode,
          sku: originalCode,
          unit: "mt",
        };
        db.orderCatalog.push(product);
        created += 1;
      }
      const physicalQuantity = Number(row.physicalQuantity);
      const rollCount = Number(row.rollCount ?? 0);
      if (!Number.isFinite(physicalQuantity) || !Number.isFinite(rollCount) || rollCount < 0) {
        errors.push({ row: index + 2, code: row.code, error: "Metraj veya rulo sayısı geçersiz." });
        continue;
      }
      updates.push({ product, physicalQuantity, rollCount: Math.trunc(rollCount) });
    }
    if (errors.length) return send(res, 400, { error: "Excel kontrolünde hata bulundu. Hiçbir stok değiştirilmedi.", details: errors });
    const updatedAt = new Date().toISOString();
    const sourceName = String(body.sourceName || "Stok sayım dosyası.xlsx").replace(/[\\/:*?"<>|]/g, "_").slice(0, 180);
    const sourceDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.sourceDate)) ? String(body.sourceDate) : updatedAt.slice(0, 10);
    let archivedFile = "";
    const fileMatch = String(body.sourceFile || "").match(/^data:application\/(?:vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|octet-stream);base64,([A-Za-z0-9+/=]+)$/);
    if (fileMatch) {
      const file = Buffer.from(fileMatch[1], "base64");
      if (file.length > 1_500_000) return send(res, 413, { error: "Stok sayım dosyası en fazla 1,5 MB olabilir." });
      await mkdir(STOCK_IMPORT_DIR, { recursive: true });
      archivedFile = `${updatedAt.replace(/[:.]/g, "-")}-${sourceName}`;
      await writeFile(join(STOCK_IMPORT_DIR, archivedFile), file);
    }
    for (const update of updates) {
      update.product.physicalQuantity = update.physicalQuantity;
      update.product.rollCount = update.rollCount;
      update.product.stockUpdatedAt = updatedAt;
      update.product.stockUpdatedBy = req.authUser?.name ?? "Sahib";
      update.product.stockSourceDate = sourceDate;
      update.product.stockSourceName = sourceName;
    }
    db.stockImportHistory ??= [];
    const history = { id: randomUUID(), sourceName, sourceDate, archivedFile, importedAt: updatedAt, importedBy: req.authUser?.name ?? "Kullanıcı", updated: updates.length, created };
    db.stockImportHistory.unshift(history);
    db.stockImportHistory = db.stockImportHistory.slice(0, 100);
    await writeDb(db);
    return send(res, 200, { data: { updated: updates.length, created, history } });
  }

  if (req.method === "GET" && parts[1] === "catalog" && parts[2] === "stock-import-history") {
    return send(res, 200, { data: (db.stockImportHistory ?? []).slice(0, 20) });
  }

  if (req.method === "GET" && parts[1] === "sales-representatives") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "counterparties.view") && !hasPermission(req.authUser, "counterparties.manage")) return send(res, 403, { error: "Satış temsilcisi listesini görme yetkiniz yok." });
    const representatives = (db.authUsers || [])
      .filter((user) => user.companyId === req.authUser?.companyId && user.active !== false)
      .map((user) => ({ id: String(user.id), name: String(user.name || "").trim(), active: user.active !== false }))
      .filter((user) => user.name)
      .sort((left, right) => left.name.localeCompare(right.name, "tr"));
    return send(res, 200, { data: representatives });
  }

  if (req.method === "POST" && parts[1] === "catalog") {
    const body = await parseBody(req);
    const mayCreateFromOrder = body.fromOrderMatch === true && hasPermission(req.authUser, "orders.create");
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "products.manage") && !mayCreateFromOrder) return send(res, 403, { error: "Ürün oluşturma yetkiniz yok." });
    const name = String(body.name ?? "").trim();
    const code = String(body.code ?? body.sku ?? "").trim();
    if (!name) return send(res, 400, { error: "Məhsul adı məcburidir." });
    const requestedId = Number(body.id) || null;
    const duplicateCode = code && db.orderCatalog.find((item) =>
      Number(item.id) !== requestedId
      && [item.code, item.sku].some((value) => String(value ?? "").trim().toLocaleLowerCase("tr") === code.toLocaleLowerCase("tr"))
    );
    if (duplicateCode) return send(res, 409, { error: `Bu məhsul kodu artıq istifadə olunur: ${code}` });
    const existingProduct = requestedId ? db.orderCatalog.find((item) => Number(item.id) === requestedId) : null;
    const unit = normalizeCatalogProductUnit(body.unit ?? existingProduct?.unit ?? "mt");
    const packageUnit = body.packageUnit === undefined
      ? String(existingProduct?.packageUnit ?? "").trim()
      : (String(body.packageUnit ?? "").trim() ? normalizeCatalogProductUnit(body.packageUnit) : "");
    const packageQuantity = body.packageQuantity === undefined
      ? Number(existingProduct?.packageQuantity ?? 0) || 0
      : Math.max(0, Number(body.packageQuantity) || 0);
    const allowedPriceCategories = new Set([
      "FOLYOLU SATİN RENKLER (0,35mm)", "MAT RENKLER (0,35mm)", "DESENLİ RENKLER (0,35mm)",
      "3D DÜZ RENKLER (0,35mm)", "AHŞAP RENKLER (0,35mm)", "0,20mm RENKLER", "0,25mm RENKLER",
      "METALİK RENKLER (0,35mm)", "STARLIGHT RENKLER (0,35mm)", "SOFT TOUCH RENKLER (0,35mm)",
      "PARLAK RENKLER (0,37mm)", "DİĞER ÜRÜNLER",
    ]);
    const requestedPriceCategory = String(body.priceCategory ?? existingProduct?.priceCategory ?? "").trim();
    if (requestedPriceCategory && !allowedPriceCategories.has(requestedPriceCategory)) {
      return send(res, 400, { error: "Fiyat teklifi kategorisi geçersiz." });
    }
    const product = {
      ...(existingProduct ?? {}),
      id: requestedId || (db.orderCatalog.length ? Math.max(...db.orderCatalog.map((p) => Number(p.id) || 0)) + 1 : 1),
      name,
      code: code || existingProduct?.code || `ERSA-${String(Date.now()).slice(-4)}`,
      sku: code || existingProduct?.sku || `ERSA-${String(Date.now()).slice(-4)}`,
      priceCategory: requestedPriceCategory,
      unit,
      packageUnit,
      packageQuantity,
      type: "product",
      active: body.active !== false,
      physicalQuantity: Math.max(0, Number(body.physicalQuantity ?? existingProduct?.physicalQuantity) || 0),
      rollCount: Math.max(0, Math.trunc(Number(body.rollCount ?? existingProduct?.rollCount) || 0)),
    };
    const existingIndex = db.orderCatalog.findIndex((p) => p.id === product.id);
    if (existingIndex >= 0) db.orderCatalog[existingIndex] = product;
    else db.orderCatalog.push(product);
    await writeDb(db);
    return send(res, 201, { data: product });
  }

  if (req.method === "DELETE" && parts[1] === "catalog" && parts[2]) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "products.manage")) return send(res, 403, { error: "Məhsul kataloqunu dəyişmək icazəniz yoxdur." });
    const targetId = Number(parts[2]);
    const product = db.orderCatalog.find((item) => Number(item.id) === targetId);
    if (!product) return notFound(res);
    const isUsed = [
      ...(db.orderBoard || []).flatMap((order) => order.items || []),
      ...(db.stockTransactions || []),
      ...(db.stockDocuments || []).flatMap((document) => document.lines || []),
      ...(db.orderOffers || []).flatMap((offer) => offer.items || []),
    ].some((item) => Number(item.productId) === targetId);
    if (isUsed) return send(res, 409, { error: "Bu ürün sipariş, stok evrakı veya teklif içinde kullanılmış. Geçmiş kayıtları korumak için silinemez." });
    db.orderCatalog = db.orderCatalog.filter((p) => p.id !== targetId);
    await writeDb(db);
    return send(res, 200, { ok: true });
  }

  if (req.method === "GET" && parts[1] === "customers") {
    const combined = [
      ...db.orderCustomers,
      ...(db.counterparties || []).map((c) => ({ id: `cp-${c.id}`, name: c.name, phone: c.phone || "", email: c.email || "", address: c.address || "", note: "Panel kontragenti", prices: {} }))
    ];
    const seen = new Set();
    const unique = [];
    for (const item of combined) {
      const key = String(item.name || "").trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return send(res, 200, { data: unique });
  }

  if (req.method === "POST" && parts[1] === "customers" && !parts[2]) {
    if (
      workflowRole !== "owner" &&
      !hasPermission(req.authUser, "counterparties.manage") &&
      !hasPermission(req.authUser, "orders.create") &&
      !hasPermission(req.authUser, "order_forms.edit")
    ) return send(res, 403, { error: "Müşteri kaydetme yetkiniz yok." });
    const body = await parseBody(req);
    const name = String(body.name ?? "").trim();
    if (!name) return send(res, 400, { error: "Müştəri adı məcburidir." });
    const customerType = body.customerType === "foreign" ? "foreign" : "domestic";
    const country = String(body.country ?? (customerType === "domestic" ? "Türkiye" : "")).trim();
    if (customerType === "foreign" && !country) return send(res, 400, { error: "Yurtdışı müşteri için ülke klasörü zorunludur." });
    const customer = {
      id: randomUUID(),
      name,
      customerType,
      country,
      phone: String(body.phone ?? "").trim(),
      contact: String(body.contact ?? "").trim(),
      salesRepresentative: customerType === "foreign" ? "Ekrem Tiryaki" : normalizeSalesRepresentativeName(body.salesRepresentative),
      salesRepresentativeUserId: customerType === "foreign" ? "" : String(body.salesRepresentativeUserId ?? "").trim(),
      folderName: customerType === "foreign" ? exportCustomerFolder(name) : String(body.folderName ?? "").trim(),
      addressLine1: String(body.addressLine1 ?? "").trim(),
      addressLine2: String(body.addressLine2 ?? "").trim(),
      address: String(body.address ?? [body.addressLine1, body.addressLine2].filter(Boolean).join(" · ") ?? "").trim(),
      email: String(body.email ?? "").trim(),
      note: String(body.note ?? "").trim(),
      prices: {},
      createdAt: new Date().toISOString(),
    };
    db.orderCustomers.push(customer);
    await writeDb(db);
    return send(res, 201, { data: customer });
  }

  if (req.method === "POST" && parts[1] === "customers" && parts[2] === "import") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "counterparties.manage")) return send(res, 403, { error: "Müştəri məlumatlarını idxal etmək icazəniz yoxdur." });
    const body = await parseBody(req);
    const entries = Array.isArray(body.entries) ? body.entries : [];
    let imported = 0;
    let prices = 0;
    for (const entry of entries) {
      const name = String(entry.name ?? "").trim();
      if (!name) continue;
      const normalizedName = name.toLocaleLowerCase("tr");
      let customer = db.orderCustomers.find((item) => String(item.name ?? "").trim().toLocaleLowerCase("tr") === normalizedName);
      const normalizedPrices = Object.fromEntries(
        Object.entries(entry.prices ?? {})
          .map(([code, price]) => [String(code).trim().toLocaleUpperCase("tr"), Number(price)])
          .filter(([code, price]) => code && Number.isFinite(price) && price >= 0),
      );
      const importedPriceLists = Object.fromEntries(
        Object.entries(entry.priceLists ?? {}).map(([listName, listPrices]) => [
          String(listName).trim().toLocaleUpperCase("tr"),
          Object.fromEntries(
            Object.entries(listPrices && typeof listPrices === "object" ? listPrices : {})
              .map(([code, price]) => [String(code).trim().toLocaleUpperCase("tr"), Number(price)])
              .filter(([code, price]) => code && Number.isFinite(price) && price > 0),
          ),
        ]),
      );
      const normalizedPriceLists = entry.customerType === "foreign"
        ? {
            DEPO: importedPriceLists.DEPO ?? normalizedPrices,
            ANTREPO_TRANSIT: importedPriceLists.ANTREPO_TRANSIT
              ?? { ...(importedPriceLists.TRANSIT ?? {}), ...(importedPriceLists.ANTREPO ?? {}) },
          }
        : importedPriceLists;
      if (!customer) {
        customer = { id: randomUUID(), name, phone: "", note: "Excel aktarımı", prices: {}, createdAt: new Date().toISOString() };
        db.orderCustomers.push(customer);
      }
      customer.contact = String(entry.contact ?? customer.contact ?? "").trim();
      customer.phone = String(entry.phone ?? customer.phone ?? "").trim();
      customer.country = String(entry.country ?? customer.country ?? "").trim();
      customer.customerType = entry.customerType === "foreign" ? "foreign" : (customer.customerType ?? "domestic");
      customer.salesRepresentative = customer.customerType === "foreign"
        ? "Ekrem Tiryaki"
        : normalizeSalesRepresentativeName(entry.salesRepresentative ?? customer.salesRepresentative);
      customer.salesRepresentativeUserId = customer.customerType === "foreign"
        ? ""
        : String(entry.salesRepresentativeUserId ?? customer.salesRepresentativeUserId ?? "").trim();
      customer.folderName = customer.customerType === "foreign"
        ? exportCustomerFolder(name)
        : String(entry.folderName ?? customer.folderName ?? "").trim();
      customer.addressLine1 = String(entry.addressLine1 ?? customer.addressLine1 ?? "").trim();
      customer.addressLine2 = String(entry.addressLine2 ?? customer.addressLine2 ?? "").trim();
      customer.address = String(entry.address ?? customer.address ?? "").trim();
      customer.prices = { ...(customer.prices ?? {}), ...normalizedPrices };
      customer.priceLists = entry.customerType === "foreign"
        ? normalizedPriceLists
        : { ...(customer.priceLists ?? {}), ...normalizedPriceLists };
      customer.updatedAt = new Date().toISOString();
      imported += 1;
      prices += Object.values(normalizedPriceLists).reduce((total, list) => total + Object.keys(list).length, 0)
        || Object.keys(normalizedPrices).length;
    }
    await writeDb(db);
    return send(res, 200, { data: { imported, prices } });
  }

  if (req.method === "PATCH" && parts[1] === "customers" && parts[2]) {
    if (
      workflowRole !== "owner" &&
      !hasPermission(req.authUser, "counterparties.manage") &&
      !hasPermission(req.authUser, "orders.create") &&
      !hasPermission(req.authUser, "order_forms.edit")
    ) return send(res, 403, { error: "Müşteri bilgilerini kaydetme yetkiniz yok." });
    const customer = db.orderCustomers.find((item) => String(item.id) === String(parts[2]));
    if (!customer) return notFound(res);
    const body = await parseBody(req);
    if (Object.hasOwn(body, "name")) {
      const name = String(body.name ?? "").trim();
      if (!name) return send(res, 400, { error: "Müşteri adı zorunludur." });
      const duplicate = db.orderCustomers.find((item) => String(item.id) !== String(customer.id)
        && String(item.name ?? "").trim().toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"));
      if (duplicate) return send(res, 409, { error: "Bu isimde başka bir müşteri zaten var." });
      customer.name = name;
    }
    if (body.prices && typeof body.prices === "object") {
      customer.prices = Object.fromEntries(
        Object.entries(body.prices)
          .map(([code, price]) => [String(code).trim().toLocaleUpperCase("tr"), Number(price)])
          .filter(([code, price]) => code && Number.isFinite(price) && price >= 0),
      );
    }
    if (body.priceLists && typeof body.priceLists === "object" && customer.customerType === "foreign") {
      const normalizePriceList = (list) => Object.fromEntries(
        Object.entries(list && typeof list === "object" ? list : {})
          .map(([code, price]) => [String(code).trim().toLocaleUpperCase("tr"), Number(price)])
          .filter(([code, price]) => code && Number.isFinite(price) && price >= 0),
      );
      customer.priceLists = {
        DEPO: normalizePriceList(body.priceLists.DEPO),
        ANTREPO_TRANSIT: normalizePriceList(body.priceLists.ANTREPO_TRANSIT),
      };
      customer.prices = customer.priceLists.DEPO;
    }
    if (Object.hasOwn(body, "contact")) customer.contact = String(body.contact ?? "").trim();
    if (Object.hasOwn(body, "phone")) customer.phone = String(body.phone ?? "").trim();
    if (Object.hasOwn(body, "email")) customer.email = String(body.email ?? "").trim();
    if (Object.hasOwn(body, "note")) customer.note = String(body.note ?? "").trim().slice(0, 2000);
    if (Object.hasOwn(body, "salesRepresentative")) customer.salesRepresentative = normalizeSalesRepresentativeName(body.salesRepresentative);
    if (Object.hasOwn(body, "salesRepresentativeUserId")) customer.salesRepresentativeUserId = String(body.salesRepresentativeUserId ?? "").trim();
    if (Object.hasOwn(body, "country")) {
      const country = String(body.country ?? "").trim();
      if (customer.customerType === "foreign" && !country) return send(res, 400, { error: "Yurtdışı müşteri için ülke klasörü zorunludur." });
      customer.country = country;
    }
    if (Object.hasOwn(body, "folderName")) customer.folderName = customer.customerType === "foreign"
      ? exportCustomerFolder(customer.name)
      : String(body.folderName ?? "").trim();
    if (Object.hasOwn(body, "addressLine1")) customer.addressLine1 = String(body.addressLine1 ?? "").trim();
    if (Object.hasOwn(body, "addressLine2")) customer.addressLine2 = String(body.addressLine2 ?? "").trim();
    if (Object.hasOwn(body, "addressLine1") || Object.hasOwn(body, "addressLine2")) {
      customer.address = [customer.addressLine1, customer.addressLine2].filter(Boolean).join(" · ");
    }
    if (Array.isArray(body.priceQuotes)) {
      customer.priceQuotes = body.priceQuotes.slice(0, 100);
    }
    customer.updatedAt = new Date().toISOString();
    await writeDb(db);
    return send(res, 200, { data: customer });
  }

  if (req.method === "POST" && parts[1] === "customers" && parts[2] && parts[3] === "price-quotes") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "counterparties.manage") && !hasPermission(req.authUser, "orders.create")) {
      return send(res, 403, { error: "Fiyat teklifi kaydetmek için yetkiniz yok." });
    }
    const customer = db.orderCustomers.find((item) => String(item.id) === String(parts[2]));
    if (!customer) return notFound(res);
    const body = await parseBody(req);
    const priceSource = body.priceSource === "ANTREPO_TRANSIT" ? "ANTREPO_TRANSIT" : "DEPO";
    const currency = ["USD", "EUR", "TRY"].includes(String(body.currency)) ? String(body.currency) : "USD";
    const termsLanguage = ["tr", "en", "az", "ru"].includes(String(body.termsLanguage)) ? String(body.termsLanguage) : "tr";
    const termsText = String(body.termsText ?? "").trim();
    const layoutVariant = body.layoutVariant === "corporate" ? "corporate" : "classic";
    const includeStamp = body.includeStamp !== false;
    const quoteDate = String(body.date ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
    const note = String(body.note ?? "").trim().slice(0, 500);
    const prices = Object.fromEntries(
      Object.entries(body.prices && typeof body.prices === "object" ? body.prices : {})
        .map(([code, price]) => [String(code).trim().toLocaleUpperCase("tr"), Number(price)])
        .filter(([code, price]) => code && Number.isFinite(price) && price > 0),
    );
    const existingQuotes = Array.isArray(customer.priceQuotes) ? customer.priceQuotes : [];
    const nextRevision = existingQuotes.reduce((maxRev, item) => Math.max(maxRev, Number(item.revision) || 0), 0) + 1;
    const revTag = `Rev.${String(nextRevision).padStart(2, "0")}`;
    const baseQuoteNumber = String(body.quoteNumber || `FT-${quoteDate.replace(/-/g, "").slice(2)}`).trim();
    const fullQuoteNumber = `${baseQuoteNumber}-${revTag}`;

    const prevQuote = existingQuotes.find((item) => (item.priceSource || "DEPO") === priceSource) || existingQuotes[0] || null;
    const prevPrices = (prevQuote && prevQuote.prices && typeof prevQuote.prices === "object") ? prevQuote.prices : {};
    const allCodes = new Set([...Object.keys(prevPrices), ...Object.keys(prices)]);
    const changes = [];
    for (const code of [...allCodes].sort((a, b) => a.localeCompare(b, "tr"))) {
      const oldPrice = Number(prevPrices[code]) > 0 ? Number(prevPrices[code]) : null;
      const newPrice = Number(prices[code]) > 0 ? Number(prices[code]) : null;
      if (oldPrice === newPrice) continue;
      const catalogItem = (db.orderCatalog || []).find((p) => String(p.code || p.sku || p.id).trim().toLocaleUpperCase("tr") === code);
      changes.push({
        code,
        name: catalogItem?.name || code,
        oldPrice,
        newPrice,
        kind: oldPrice === null ? "added" : newPrice === null ? "removed" : "changed",
      });
    }

    const record = {
      id: randomUUID(),
      quoteNumber: fullQuoteNumber,
      baseQuoteNumber,
      revision: nextRevision,
      date: quoteDate,
      createdAt: new Date().toISOString(),
      createdBy: req.authUser?.name || "Satış",
      createdByUserId: req.authUser?.id || "",
      priceSource,
      currency,
      termsLanguage,
      termsText,
      layoutVariant,
      includeStamp,
      note,
      pricedCount: Object.keys(prices).length,
      prices,
      customerSnapshot: {
        name: String(body.customerName || customer.name || "").trim(),
        contact: String(body.customerContact ?? customer.contact ?? "").trim(),
        phone: String(body.customerPhone ?? customer.phone ?? "").trim(),
        email: String(body.customerEmail ?? customer.email ?? "").trim(),
        salesRepresentative: String(body.salesRepresentative ?? customer.salesRepresentative ?? "").trim(),
        country: String(body.customerCountry ?? customer.country ?? "").trim(),
        addressLine1: String(body.addressLine1 ?? customer.addressLine1 ?? "").trim(),
        addressLine2: String(body.addressLine2 ?? customer.addressLine2 ?? "").trim(),
      },
      changes,
    };

    customer.priceQuotes = [record, ...existingQuotes].slice(0, 100);
    customer.updatedAt = record.createdAt;
    await writeDb(db);
    return send(res, 201, { data: { quote: record, customer } });
  }

  if (req.method === "DELETE" && parts[1] === "customers" && parts[2] && parts[3] === "price-quotes" && parts[4]) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "counterparties.delete_price_quote")) {
      return send(res, 403, { error: "Kayıtlı fiyat tekliflerini silme yetkiniz yok." });
    }
    const customer = db.orderCustomers.find((item) => String(item.id) === String(parts[2]));
    if (!customer) return notFound(res);
    const quoteId = String(parts[4]);
    const existingQuotes = Array.isArray(customer.priceQuotes) ? customer.priceQuotes : [];
    const quote = existingQuotes.find((item) => String(item.id) === quoteId);
    if (!quote) return notFound(res);
    customer.priceQuotes = existingQuotes.filter((item) => String(item.id) !== quoteId);
    customer.updatedAt = new Date().toISOString();
    await writeDb(db);
    const cachedPdfPath = publicPriceQuotePdfPath(quote);
    if (cachedPdfPath) await unlink(cachedPdfPath).catch(() => {});
    return send(res, 200, { data: { deletedId: quoteId, customer } });
  }

  if (req.method === "POST" && parts[1] === "customers" && parts[2] === "price-quote-pdf") {
    const body = await parseBody(req, 8_000_000);
    const html = String(body.html || "");
    if (!html || html.length > 7_500_000) return send(res, 400, { error: "Fiyat teklifi PDF içeriği geçersiz." });
    try {
      const pdf = await renderOrderApprovalPdf(html);
      const customerId = String(body.customerId || "").trim();
      const quoteId = String(body.quoteId || "").trim();
      if (customerId && quoteId) {
        const customer = db.orderCustomers.find((item) => String(item.id) === customerId);
        const quote = customer?.priceQuotes?.find((item) => String(item.id) === quoteId);
        if (!quote) return send(res, 404, { error: "PDF'nin bağlanacağı fiyat teklifi bulunamadı." });
        const pdfPath = publicPriceQuotePdfPath(quote);
        await mkdir(PRICE_QUOTE_PDF_DIR, { recursive: true });
        const temporary = `${pdfPath}.${randomUUID()}.tmp`;
        await writeFile(temporary, pdf);
        await rename(temporary, pdfPath);
      }
      res.writeHead(200, {
        "content-type": "application/pdf",
        "content-length": pdf.length,
        "cache-control": "no-store",
      });
      return res.end(pdf);
    } catch (error) {
      return send(res, error.statusCode || 503, { error: `Fiyat teklifi PDF oluşturulamadı: ${error.message}` });
    }
  }

  if (req.method === "DELETE" && parts[1] === "customers" && parts[2]) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "counterparties.manage")) return send(res, 403, { error: "Müştəri silmək icazəniz yoxdur." });
    const targetId = String(parts[2]);
    db.orderCustomers = db.orderCustomers.filter((c) => c.id !== targetId);
    await writeDb(db);
    return send(res, 200, { ok: true });
  }

  if (req.method === "GET" && parts[1] === "aliases") {
    return send(res, 200, { data: db.orderAliases });
  }

  // Offers are deliberately separate from orderBoard: no stock reservation,
  // no sales or preparation flow exists until the user converts one.
  if (parts[1] === "offers") {
    if (workflowRole !== "owner" && !canViewOrderForms(req.authUser)) return send(res, 403, { error: "Teklifleri görmek için izin gerekli." });
    const offerId = String(parts[2] || "");
    const canViewAll = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.view_all");
    const actorId = String(req.authUser?.id || "");
    const maySee = (offer) => canViewAll || String(offer.createdByUserId || "") === actorId;
    if (req.method === "GET" && !offerId) return send(res, 200, { data: db.orderOffers.filter(maySee).sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt))) });
    if (req.method === "POST" && !offerId) {
      if (!canSell) return send(res, 403, { error: "Teklif oluşturma izniniz yok." });
      const body = await parseBody(req);
      const customerName = String(body.customerName || "").trim().slice(0, 200);
      const rows = Array.isArray(body.items) ? body.items : [];
      if (!customerName) return send(res, 400, { error: "Müşteri adı zorunludur." });
      if (!rows.length) return send(res, 400, { error: "En az bir ürün ekleyin." });
      const items = rows.map((row) => {
        const product = db.orderCatalog.find((item) => Number(item.id) === Number(row.productId));
        if (!product) throw new Error("Teklifteki ürün katalogda bulunamadı.");
        return { productId: Number(product.id), productCode: product.code || product.sku || "", productName: product.name, quantity: Math.max(0, Number(row.quantity) || 0), rollCount: Math.max(0, Math.trunc(Number(row.rollCount) || 0)), unitPrice: Math.max(0, Number(row.unitPrice) || 0), vatRate: Math.max(0, Number(row.vatRate) || 0), discountRate: Math.max(0, Number(row.discountRate) || 0) };
      });
      if (items.some((item) => !(item.quantity > 0 || item.rollCount > 0))) return send(res, 400, { error: "Her teklif ürünü için miktar girin." });
      const now = new Date().toISOString();
      const offer = { id: randomUUID(), number: `TKL-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${String(db.orderOffers.length + 1).padStart(3, "0")}`, customerName, note: String(body.note || "").trim().slice(0, 2000), validUntil: String(body.validUntil || "").slice(0, 10), currency: ["TRY", "USD", "EUR"].includes(String(body.currency)) ? String(body.currency) : "TRY", documentType: body.documentType === "export" ? "export" : "domestic", overallDiscountRate: Math.min(100, Math.max(0, Number(body.overallDiscountRate) || 0)), items, status: "draft", createdAt: now, updatedAt: now, createdBy: req.authUser?.name || "Kullanıcı", createdByUserId: req.authUser?.id || null, history: [{ status: "draft", at: now, by: req.authUser?.name || "Kullanıcı" }] };
      db.orderOffers.unshift(offer); await writeDb(db); return send(res, 201, { data: offer });
    }
    const offer = db.orderOffers.find((item) => String(item.id) === offerId && maySee(item));
    if (!offer) return notFound(res);
    if (req.method === "POST" && ["send", "approve", "reject", "revise"].includes(String(parts[3] || ""))) {
      if (!canSell) return send(res, 403, { error: "Teklif işlemi için izin gerekli." });
      if (offer.convertedOrderId) return send(res, 409, { error: "Siparişe aktarılmış teklif üzerinde işlem yapılamaz." });
      const action = String(parts[3]);
      const body = await parseBody(req);
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";
      offer.history = Array.isArray(offer.history) ? offer.history : [];
      if (action === "revise") {
        const revision = Math.max(1, ...db.orderOffers.filter((item) => String(item.revisionOf || "") === String(offer.revisionOf || offer.id)).map((item) => Number(item.revision) || 1)) + 1;
        const copy = { ...structuredClone(offer), id: randomUUID(), number: `${offer.number.replace(/-R\\d+$/i, "")}-R${revision}`, status: "draft", revisionOf: offer.revisionOf || offer.id, revision, revisedFromId: offer.id, convertedOrderId: undefined, convertedOrderNumber: undefined, convertedAt: undefined, sentAt: undefined, sentBy: undefined, approvedAt: undefined, approvedBy: undefined, rejectedAt: undefined, rejectedBy: undefined, rejectionReason: undefined, createdAt: now, updatedAt: now, createdBy: actor, createdByUserId: req.authUser?.id || null, history: [{ status: "draft", at: now, by: actor, note: `Revizyon kaynağı: ${offer.number}` }] };
        db.orderOffers.unshift(copy); await writeDb(db); return send(res, 201, { data: copy });
      }
      if (action === "send") { offer.status = "sent"; offer.sentAt = now; offer.sentBy = actor; }
      if (action === "approve") { offer.status = "approved"; offer.approvedAt = now; offer.approvedBy = actor; }
      if (action === "reject") { offer.status = "rejected"; offer.rejectedAt = now; offer.rejectedBy = actor; offer.rejectionReason = String(body.reason || "Sebep belirtilmedi.").trim().slice(0, 500); }
      offer.updatedAt = now; offer.history.push({ status: offer.status, at: now, by: actor, note: offer.rejectionReason || "" });
      await writeDb(db); return send(res, 200, { data: offer });
    }
    if (req.method === "POST" && parts[3] === "convert") {
      if (!canSell) return send(res, 403, { error: "Teklifi siparişe aktarma izniniz yok." });
      if (offer.convertedOrderId) return send(res, 409, { error: "Bu teklif daha önce siparişe aktarıldı." });
      if (!["sent", "approved"].includes(String(offer.status))) return send(res, 409, { error: "Teklif önce müşteriye gönderilmelidir." });
      const now = new Date().toISOString(); const businessDate = activeOrderDayKey(db);
      if (offer.status === "sent") {
        offer.status = "approved";
        offer.approvedAt = now;
        offer.approvedBy = req.authUser?.name || "Satışçı";
        offer.history = Array.isArray(offer.history) ? offer.history : [];
        offer.history.push({ status: "approved", at: now, by: offer.approvedBy, note: "Müşteri onayıyla siparişe aktarıldı" });
      }
      const items = offer.items.map((item) => ({ productId: item.productId, productCode: item.productCode, productName: item.productName, quantity: item.quantity, orderedRollCount: item.rollCount, unit: "mt", confidence: 1, needsReview: false, alternatives: [], ...normalizeOrderCutAllowance({ quantity: item.quantity, cutAllowanceApplied: false, cutPieceCount: 0, cutAllowancePerPiece: 0 }), preparedQuantity: null, quoteUnitPrice: item.unitPrice, quoteVatRate: item.vatRate, quoteDiscountRate: item.discountRate }));
      const orderNumber = nextOrderNumber(db, businessDate);
      const customer = db.orderCustomers.find((item) => String(item.name || "").trim().toLocaleLowerCase("tr") === offer.customerName.trim().toLocaleLowerCase("tr"));
      const isExport = offer.documentType === "export";
      const approvalForm = { number: isExport ? exportApprovalDocumentNumber("proforma", orderNumber) : documentNumberFromSource("SOF", orderNumber), documentType: isExport ? "proforma" : "domestic", proformaNumber: isExport ? exportApprovalDocumentNumber("proforma", orderNumber) : undefined, date: now.slice(0, 10), revisionDate: now.slice(0, 16), salesRepresentative: normalizeSalesRepresentativeName(customer?.salesRepresentative || req.authUser?.name || ""), salesRepresentativeUserId: String(customer?.salesRepresentativeUserId || req.authUser?.id || ""), currency: offer.currency, exchangeRate: 1, priceSource: "DEPO", vatIncluded: false, lines: offer.items.map((item) => ({ productId: item.productId, productCode: item.productCode, productName: item.productName, quantity: Number(item.quantity) || 0, rollCount: Number(item.rollCount) || 0, unitPrice: Number(item.unitPrice) || 0, discountRate: Number(item.discountRate) || 0, vatRate: Number(item.vatRate) || 0, hsCode: "392043100000" })), overallDiscountRate: Math.min(100, Math.max(0, Number(offer.overallDiscountRate) || 0)), extraCharge: 0, extraChargeLabel: "Nakliye / ek ücret", paymentTerms: "", deliveryTerms: "", note: offer.note || "", status: "draft", submittedForApproval: false, customerName: offer.customerName, customerContact: customer?.contact || "", customerAddress: customer?.addressLine1 || customer?.address || "", customerPhone: customer?.phone || "", customerEmail: customer?.email || "", preparedAt: now, preparedBy: req.authUser?.name || "Satışçı", preparedByUserId: req.authUser?.id || null, updatedAt: now, updatedBy: req.authUser?.name || "Satışçı" };
      const offerFormVersion = { ...structuredClone(approvalForm), number: offer.number, proformaNumber: isExport ? offer.number : undefined, date: String(offer.createdAt || now).slice(0, 10), revisionDate: String(offer.updatedAt || now).slice(0, 16), status: "approved", submittedForApproval: false, approvedAt: offer.approvedAt || now, approvedBy: offer.approvedBy || req.authUser?.name || "Satışçı", updatedAt: offer.updatedAt || now, updatedBy: offer.approvedBy || req.authUser?.name || "Satışçı" };
      approvalForm.revisions = [{ id: randomUUID(), documentType: approvalForm.documentType, status: "approved", createdAt: offerFormVersion.updatedAt, createdBy: offerFormVersion.updatedBy, reason: `Teklif formu · ${offer.number} siparişe aktarıldı`, form: offerFormVersion }];
      const order = { id: randomUUID(), number: orderNumber, customerName: offer.customerName, note: offer.note || `Tekliften aktarıldı: ${offer.number}`, originalText: `Tekliften aktarıldı: ${offer.number}`, businessDate, status: "new", isTest: false, isLoanReturn: false, isExport, quoteId: offer.id, quoteNumber: offer.number, quoteOverallDiscountRate: Math.min(100, Math.max(0, Number(offer.overallDiscountRate) || 0)), items, originalItems: structuredClone(items), approvalForm, createdBy: req.authUser?.name || "Satışçı", createdByUserId: req.authUser?.id || null, createdAt: now, updatedAt: now, history: [{ status: "new", at: now, by: req.authUser?.name || "Satışçı" }], audit: [{ id: randomUUID(), action: "createdFromOffer", newValue: offer.number, by: req.authUser?.name || "Satışçı", userId: req.authUser?.id, at: now }] };
      db.orderBoard.push(order); offer.status = "converted"; offer.convertedOrderId = order.id; offer.convertedOrderNumber = order.number; offer.convertedAt = now; offer.updatedAt = now; await writeDb(db); return send(res, 201, { data: orderWithPresence(order, req.authUser) });
    }
    if (req.method === "POST" && parts[3] === "preview-pdf") {
      const body = await parseBody(req, 8_000_000);
      const html = String(body.html || "");
      if (!html || html.length > 7_500_000) return send(res, 400, { error: "Teklif formu önizleme içeriği geçersiz." });
      try {
        const pdf = await renderOrderApprovalPdf(html);
        res.writeHead(200, { "content-type": "application/pdf", "content-length": pdf.length, "cache-control": "no-store" });
        return res.end(pdf);
      } catch (error) {
        return send(res, error.statusCode || 503, { error: `Teklif formu PDF oluşturulamadı: ${error.message}` });
      }
    }
    if (req.method === "PATCH") {
      if (!canSell) return send(res, 403, { error: "Teklif düzenleme izniniz yok." });
      if (offer.convertedOrderId) return send(res, 409, { error: "Siparişe aktarılmış teklif düzenlenemez." });
      const body = await parseBody(req);
      if (body.status === "sent" || body.status === "rejected" || body.status === "draft") offer.status = body.status;
      if (Object.prototype.hasOwnProperty.call(body, "customerName")) offer.customerName = String(body.customerName || "").trim().slice(0, 200);
      if (Object.prototype.hasOwnProperty.call(body, "note")) offer.note = String(body.note || "").trim().slice(0, 2000);
      if (Object.prototype.hasOwnProperty.call(body, "validUntil")) offer.validUntil = String(body.validUntil || "").slice(0, 10);
      if (["TRY", "USD", "EUR"].includes(String(body.currency))) offer.currency = String(body.currency);
      if (Object.prototype.hasOwnProperty.call(body, "documentType")) offer.documentType = body.documentType === "export" ? "export" : "domestic";
      if (Object.prototype.hasOwnProperty.call(body, "overallDiscountRate")) offer.overallDiscountRate = Math.min(100, Math.max(0, Number(body.overallDiscountRate) || 0));
      if (Array.isArray(body.items)) {
        const items = body.items.map((row) => {
          const product = db.orderCatalog.find((item) => Number(item.id) === Number(row.productId));
          if (!product) throw new Error("Teklifteki ürün katalogda bulunamadı.");
          return { productId: Number(product.id), productCode: product.code || product.sku || "", productName: product.name, quantity: Math.max(0, Number(row.quantity) || 0), rollCount: Math.max(0, Math.trunc(Number(row.rollCount) || 0)), unitPrice: Math.max(0, Number(row.unitPrice) || 0), vatRate: Math.max(0, Number(row.vatRate) || 0), discountRate: Math.max(0, Number(row.discountRate) || 0) };
        });
        if (!items.length || items.some((item) => !(item.quantity > 0 || item.rollCount > 0))) return send(res, 400, { error: "Her teklif ürünü için miktar girin." });
        offer.items = items;
      }
      if (!offer.customerName) return send(res, 400, { error: "Müşteri adı zorunludur." });
      offer.updatedAt = new Date().toISOString(); await writeDb(db); return send(res, 200, { data: offer });
    }
    if (req.method === "DELETE") {
      if (!canSell) return send(res, 403, { error: "Teklif silme izniniz yok." });
      if (offer.convertedOrderId) return send(res, 409, { error: "Siparişe aktarılmış teklif silinemez." });
      db.orderOffers = db.orderOffers.filter((item) => String(item.id) !== String(offer.id));
      await writeDb(db); return send(res, 200, { ok: true });
    }
    return notFound(res);
  }

  if (req.method === "GET" && parts[1] === "approval-forms") {
    if (workflowRole !== "owner" && !canViewOrderForms(req.authUser)) {
      return send(res, 403, { error: "Sifariş formalarını görmək üçün icazəniz yoxdur." });
    }
    const canViewAll = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.view_all");
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const activeWaitingIds = new Set((db.deliveryWaiting || []).map((w) => String(w.id)));
    const data = db.orderBoard
      // Teslimatı ertelenen sipariş aktif panodan kalkar, ancak onay formu
      // satış belgesi olarak görünmeye devam etmelidir. Teslimat bekleyen
      // kaydı silinmişse (ve özellikle documentOnly / reddedilmiş ise) artık gösterilmez.
      .filter((order) => {
        if (order.deletedAt) return false;
        if (order.documentOnly && order.deliveryWaitingSourceId && !activeWaitingIds.has(String(order.deliveryWaitingSourceId))) {
          return false;
        }
        if (order.deferredDeliveryWaitingId && !activeWaitingIds.has(String(order.deferredDeliveryWaitingId))) {
          return false;
        }
        return !order.archivedAt || Boolean(order.deferredDeliveryWaitingId);
      })
      .filter((order) => !order.isTest || workflowRole === "owner" || (
        String(order.createdByUserId || "") === actorId ||
        normalizeSalesRepresentativeName(order.createdBy || "") === actorName
      ))
      .filter((order) => !order.isLoanReturn && order.approvalForm && (
        ["ready", "delivered", "fulfilled"].includes(order.status) || Boolean(order.mergeUndoneAt) ||
        (order.status === "preparing" && order.exportPackingRequired)
      ))
      // Keep source forms accessible as historical documents after a merge.
      .map((order) => {
        const customerName = String(order.approvalForm?.customerName || order.customerName || "").trim().toLocaleLowerCase("tr");
        const customer = (db.orderCustomers || []).find((item) => String(item.name || "").trim().toLocaleLowerCase("tr") === customerName);
        return {
          ...order,
          approvalForm: {
            ...order.approvalForm,
            revisions: [...(order.approvalForm.revisions || []), ...mergedApprovalHistory(order, db.orderBoard, (source) => Boolean(orderWithPresence(source, req.authUser).approvalForm))],
	            ...(isUlkuAltunUser(req.authUser) ? (() => {
	              const currentRevision = String(order.approvalForm?.archive?.archivedAt || order.approvalForm?.updatedAt || "");
	              const printRecord = db.orderApprovalPrints.find((record) => String(record.orderId) === String(order.id) && String(record.userId) === actorId && String(record.formNumber) === String(order.approvalForm?.number || "") && String(record.revision) === currentRevision);
	              return { printedByCurrentUser: Boolean(printRecord), printedAtForCurrentUser: printRecord?.printedAt };
	            })() : {}),
            customerContact: order.approvalForm?.customerContact || customer?.contact || "",
            salesRepresentative: order.approvalForm?.salesRepresentative || customer?.salesRepresentative || "",
            salesRepresentativeUserId: order.approvalForm?.salesRepresentativeUserId || customer?.salesRepresentativeUserId || "",
          },
        };
      })
      .filter((order) => {
        if (canViewAll) return true;
        const assignedId = String(order.approvalForm?.salesRepresentativeUserId || "");
        const assignedName = normalizeSalesRepresentativeName(order.approvalForm?.salesRepresentative || "");
        const ownsOrder = String(order.createdByUserId || "") === actorId
          || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
        return assignedId ? assignedId === actorId || ownsOrder : Boolean(assignedName && assignedName === actorName) || ownsOrder;
      })
      .sort((left, right) => String(right.approvalForm?.updatedAt || right.updatedAt || "").localeCompare(String(left.approvalForm?.updatedAt || left.updatedAt || "")));
    return send(res, 200, { data: collapseMergedApprovalRows(data.map((order) => orderWithPresence(order, req.authUser))) });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "printed") {
    if (!isUlkuAltunUser(req.authUser)) return send(res, 403, { error: "Bu yazdırma takibi yalnız Ülkü Altun için kullanılabilir." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm || order.approvalForm.status !== "approved") return send(res, 400, { error: "Yalnız onaylanmış sipariş formları yazdırıldı olarak işaretlenebilir." });
    const body = await parseBody(req);
    if (String(body.formNumber || "") !== String(order.approvalForm.number || "")) return send(res, 409, { error: "Form sürümü değişti. Formu yeniden açın." });
    const revision = String(order.approvalForm.archive?.archivedAt || order.approvalForm.updatedAt || "");
    db.orderApprovalPrints = db.orderApprovalPrints.filter((record) => !(String(record.orderId) === id && String(record.userId) === String(req.authUser.id) && String(record.formNumber) === String(order.approvalForm.number || "")));
    if (body.printed === false) {
      await writeDb(db);
      return send(res, 200, { data: { printedAt: null } });
    }
    const printedAt = new Date().toISOString();
    db.orderApprovalPrints.push({ orderId: id, formNumber: order.approvalForm.number, revision, userId: String(req.authUser.id), userName: req.authUser.name, printedAt });
    await writeDb(db);
    return send(res, 200, { data: { printedAt } });
  }

  if (req.method === "POST" && parts[1] === "aliases") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "company.manage")) return send(res, 403, { error: "Uyğunlaşdırma qaydalarını dəyişmək icazəniz yoxdur." });
    const body = await parseBody(req);
    if (Array.isArray(body.aliases)) {
      const normalizedAliases = body.aliases.map((item) => ({
        trigger: String(item?.trigger ?? "").trim().toLowerCase(),
        replacement: String(item?.replacement ?? "").trim(),
        category: String(item?.category ?? "custom").trim() || "custom",
      }));
      if (normalizedAliases.some((item) => !item.trigger || !item.replacement)) {
        return send(res, 400, { error: "Bütün qısaltmalar və əvəz olunan sözlər doldurulmalıdır." });
      }
      db.orderAliases = normalizedAliases;
    } else {
      const trigger = String(body.trigger ?? "").trim().toLowerCase();
      const replacement = String(body.replacement ?? "").trim();
      if (!trigger || !replacement) return send(res, 400, { error: "Qısaltma və əvəz olunan söz məcburidir." });
      const idx = db.orderAliases.findIndex((a) => a.trigger.toLowerCase() === trigger);
      const entry = { trigger, replacement, category: body.category || "custom" };
      if (idx >= 0) db.orderAliases[idx] = entry;
      else db.orderAliases.push(entry);
    }
    await writeDb(db);
    return send(res, 200, { data: db.orderAliases });
  }

  if (req.method === "DELETE" && parts[1] === "aliases" && parts[2]) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "company.manage")) return send(res, 403, { error: "Uyğunlaşdırma qaydalarını silmək icazəniz yoxdur." });
    const trigger = decodeURIComponent(parts[2]).trim().toLowerCase();
    db.orderAliases = db.orderAliases.filter((a) => a.trigger.toLowerCase() !== trigger);
    await writeDb(db);
    return send(res, 200, { data: db.orderAliases });
  }

  if (parts[1] === "delivery-waiting") {
    const canManageWaiting = workflowRole === "owner" || hasPermission(req.authUser, "orders.create") || hasPermission(req.authUser, "orders.edit") || hasPermission(req.authUser, "order_forms.edit");
    const canViewWaiting = canManageWaiting || canViewOrderForms(req.authUser) || hasPermission(req.authUser, "orders.days.view");
    if (req.method === "GET" && !canViewWaiting) return send(res, 403, { error: "Teslimat bekleyen satışları görüntüleme yetkiniz yok." });
    if (req.method !== "GET" && !canManageWaiting) return send(res, 403, { error: "Teslimat bekleyen satışları yönetme yetkiniz yok." });
    const canViewAllWaiting = workflowRole === "owner" || hasPermission(req.authUser, "orders.view_all");
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const maySeeWaiting = (record) => {
      if (canViewAllWaiting) return true;
      if (String(record.createdByUserId || "") === actorId) return true;
      if (!record.createdByUserId && normalizeSalesRepresentativeName(record.createdBy || "") === actorName) return true;
      const customer = findOrderCustomerByName(db.orderCustomers, record.customerName);
      const representativeId = String(customer?.salesRepresentativeUserId || "");
      const representativeName = normalizeSalesRepresentativeName(customer?.salesRepresentative || "");
      return representativeId ? representativeId === actorId : Boolean(representativeName && representativeName === actorName);
    };
    const waitingId = String(parts[2] || "");

    if (req.method === "GET" && !waitingId) {
      const deliveryDatesByOrderId = new Map(db.orderBoard
        .filter((order) => order.status === "delivered" && order.deliveryDate)
        .map((order) => [String(order.id), order.deliveryDate]));
      const includeSales = url.searchParams.get("salesReport") === "1" &&
        (workflowRole === "owner" || canViewOrderForms(req.authUser));
      const salesById = includeSales ? new Map((db.documents || [])
        .filter((document) => document.type === "sale" && document.posted !== false)
        .map((document) => [String(document.id), document])) : null;
      const data = (db.deliveryWaiting || [])
        .filter(maySeeWaiting)
        .map((record) => deliveryWaitingSummary(record, db, deliveryDatesByOrderId))
        .map((record) => {
          if (!salesById) return record;
          const customer = findOrderCustomerByName(db.orderCustomers, record.customerName);
          const source = salesById.get(String(record.sourceDocumentId || ""));
          return { ...record, salesRepresentative: customer?.salesRepresentative || "", salePrices: deliveryWaitingSalePrices(record.items, source) };
        })
        .sort((left, right) => String(right.updatedAt || right.createdAt).localeCompare(String(left.updatedAt || left.createdAt)));
      return send(res, 200, { data });
    }

    if (req.method === "POST" && !waitingId) {
      const body = await parseBody(req);
      const customerName = String(body.customerName || "").trim();
      const inputItems = Array.isArray(body.items) ? body.items : [];
      if (!customerName) return send(res, 400, { error: "Müşteri adı zorunludur." });
      if (!inputItems.length) return send(res, 400, { error: "En az bir ürün ekleyin." });
      const items = inputItems.map((input) => {
        const product = deliveryWaitingProduct(db, input);
        const quantity = Math.max(0, numberValue(input.quantity));
        const orderedRollCount = Math.max(0, Math.trunc(numberValue(input.orderedRollCount ?? input.rollCount)));
        if (!product) throw new Error("Ürünlerden biri katalogda bulunamadı.");
        if (!(quantity > 0 || orderedRollCount > 0)) throw new Error(`${product.name} için metre veya rulo girin.`);
        return { id: randomUUID(), productId: product.id, productCode: product.code || product.sku || "", productName: product.name, quantity, orderedRollCount };
      });
      const now = new Date().toISOString();
      const record = {
        id: randomUUID(), number: `TB-${String(Date.now()).slice(-7)}`, sourceType: "opening_balance",
        customerName, note: String(body.note || "").trim(), items, releases: [],
        createdAt: now, createdBy: req.authUser?.name || "Kullanıcı", createdByUserId: req.authUser?.id || null, updatedAt: now,
      };
      db.deliveryWaiting.unshift(record);
      await writeDb(db);
      return send(res, 201, { data: deliveryWaitingSummary(record, db) });
    }

    const waiting = (db.deliveryWaiting || []).find((record) => String(record.id) === waitingId);
    if (!waiting) return notFound(res);
    if (!maySeeWaiting(waiting)) return send(res, 403, { error: "Bu teslimat kaydını görme yetkiniz yok." });

    if (req.method === "DELETE" && !parts[3]) {
      const hasHistory = (waiting.releases || []).some((release) => !release.cancelledAt);
      if (hasHistory) return send(res, 409, { error: "Aktife gönderilmiş veya teslim edilmiş partisi olan kayıt silinemez. Önce ilgili partiyi iptal edin." });
      db.deliveryWaiting = (db.deliveryWaiting || []).filter((record) => String(record.id) !== waitingId);
      db.orderBoard = (db.orderBoard || []).filter(
        (o) => !(o.documentOnly === true && String(o.deliveryWaitingSourceId || "") === waitingId)
      );
      await writeDb(db);
      return send(res, 200, { data: { id: waitingId, deleted: true } });
    }

    if (req.method === "PUT" && parts[3] === "documents") {
      const body = await parseBody(req);
      const groupId = String(body.groupId || "invoice");
      const groupExists = (waiting.items || []).some((item) => String(item.sourceGroupId || "invoice") === groupId);
      if (!groupExists) return send(res, 400, { error: "Belge durumu için geçerli fatura grubu bulunamadı." });
      const policy = String(body.policy || "per_release");
      waiting.externalDocuments ??= {};
      if (policy === "per_release") {
        delete waiting.externalDocuments[groupId];
        if (!Object.keys(waiting.externalDocuments).length) delete waiting.externalDocuments;
      } else {
        const sourceLabel = String(body.sourceLabel || (waiting.items || []).find((item) => String(item.sourceGroupId || "invoice") === groupId)?.sourceGroupLabel || waiting.number).trim();
        waiting.externalDocuments[groupId] = {
          sourceLabel,
          hasApprovalForm: body.hasApprovalForm === true,
          hasDespatch: body.hasDespatch === true,
          approvalFormNumber: String(body.approvalFormNumber || "").trim().slice(0, 120),
          despatchNumber: String(body.despatchNumber || "").trim().slice(0, 120),
          markedAt: new Date().toISOString(),
          markedBy: req.authUser?.name || "Kullanıcı",
          markedByUserId: req.authUser?.id || null,
        };
      }
      waiting.updatedAt = new Date().toISOString();
      waiting.updatedBy = req.authUser?.name || "Kullanıcı";
      await writeDb(db);
      return send(res, 200, { data: deliveryWaitingSummary(waiting, db) });
    }

    if (req.method === "PATCH" && parts[3] === "items") {
      const body = await parseBody(req);
      const groupId = String(body.groupId || "invoice");
      const summary = deliveryWaitingSummary(waiting, db);
      const groupForm = summary.groupForms?.[groupId];
      // Item removal and meter editing are allowed when no order form has been created yet,
      // or when the order form is in draft (not submitted) or rejected state.
      const isFormLocked = groupForm && (
        groupForm.status === "approved" ||
        groupForm.status === "external" ||
        (groupForm.status === "draft" && groupForm.submittedForApproval === true)
      );
      if (isFormLocked) {
        return send(res, 409, {
          error: groupForm.status === "approved"
            ? "Sipariş formu onaylanmış kayıtlarda ürün çıkarma veya metre değişikliği yapılamaz. Önce sipariş formunu reddedin."
            : groupForm.status === "external"
            ? "Harici sipariş formu işaretlenmiş kayıtta ürün düzenlemek için önce Belgeler sekmesinden harici form işaretini kaldırın."
            : "Sipariş formu onay bekliyor durumunda. Ürün çıkarmak veya metre değiştirmek için önce formu reddedin veya geri çekin.",
        });
      }
      const action = String(body.action || "");
      const waitingItemId = String(body.waitingItemId || "");
      const targetIndex = (waiting.items || []).findIndex((item) => String(item.id) === waitingItemId);
      if (targetIndex < 0) return send(res, 404, { error: "Düzenlenecek ürün satırı bulunamadı." });
      const targetItem = waiting.items[targetIndex];
      const summaryItem = summary.items.find((item) => String(item.id) === waitingItemId);
      const committedQty = Number(((summaryItem?.releasedQuantity || 0) + (summaryItem?.deliveredQuantity || 0) + (summaryItem?.cancelledQuantity || 0)).toFixed(3));
      const committedRolls = (summaryItem?.releasedRollCount || 0) + (summaryItem?.deliveredRollCount || 0) + (summaryItem?.cancelledRollCount || 0);
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";

      if (action === "remove") {
        if (committedQty > 0.000001 || committedRolls > 0) {
          return send(res, 409, { error: `${targetItem.productName} ürününün aktif, teslim edilmiş veya iptal geçmişine bağlı miktarı bulunuyor (${committedQty} mt). Ürün satırı tamamen çıkarılamaz.` });
        }
        const groupItems = (waiting.items || []).filter((item) => String(item.sourceGroupId || "invoice") === String(targetItem.sourceGroupId || "invoice"));
        if (groupItems.length <= 1) {
          return send(res, 400, { error: "Kayıttaki son ürün satırı çıkarılamaz. Kaydın tamamını silmek için üstteki Sil butonunu kullanın." });
        }
        waiting.items.splice(targetIndex, 1);
      } else if (action === "update") {
        const nextQuantity = Math.max(0, numberValue(body.quantity));
        const nextRolls = Math.max(0, Math.trunc(numberValue(body.orderedRollCount ?? body.rollCount ?? targetItem.orderedRollCount)));
        if (!(nextQuantity > 0 || nextRolls > 0)) {
          return send(res, 400, { error: "Metre veya rulo miktarından en az biri sıfırdan büyük olmalıdır." });
        }
        if (nextQuantity + 0.000001 < committedQty || nextRolls < committedRolls) {
          return send(res, 409, { error: `${targetItem.productName} için yeni miktar, aktif/teslim edilmiş/iptal edilmiş toplamdan (${committedQty} mt · ${committedRolls} rulo) az olamaz.` });
        }
        targetItem.quantity = Number(nextQuantity.toFixed(3));
        targetItem.orderedRollCount = nextRolls;
        if (targetItem.preparedQuantity != null) targetItem.preparedQuantity = Number(nextQuantity.toFixed(3));
        if (targetItem.preparedRollCount != null) targetItem.preparedRollCount = nextRolls;
      } else {
        return send(res, 400, { error: "Geçersiz işlem türü." });
      }

      // Sync any linked source orders (documentOnly order or deferred order)
      const currentGroupItems = (waiting.items || []).filter((item) => String(item.sourceGroupId || "invoice") === groupId);
      const sourceOrders = (waiting.sourceOrderIds || [])
        .map((sourceId) => db.orderBoard.find((o) => String(o.id) === String(sourceId)))
        .filter(Boolean);
      for (const srcOrder of sourceOrders) {
        const matchesGroup = (srcOrder.documentOnly === true && String(srcOrder.documentOnlyGroupId || "") === groupId)
          || `order:${srcOrder.id}` === groupId
          || sourceOrders.length === 1;
        if (!matchesGroup) continue;
        srcOrder.items = currentGroupItems.map((item) => ({
          ...structuredClone(item),
          quantity: Math.max(0, numberValue(item.quantity)),
          orderedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount))),
          preparedQuantity: srcOrder.status === "ready" ? Math.max(0, numberValue(item.quantity)) : (item.preparedQuantity ?? null),
          preparedRollCount: srcOrder.status === "ready" ? Math.max(0, Math.trunc(numberValue(item.orderedRollCount))) : (item.preparedRollCount ?? null),
        }));
        srcOrder.originalItems = structuredClone(srcOrder.items);
        srcOrder.updatedAt = now;
        if (srcOrder.approvalForm) {
          syncOrderApprovalFormOnItemsChange(db, srcOrder, {
            actor,
            userId: req.authUser?.id,
            now,
            reason: action === "remove" ? `Teslimat bekleyenlerden ürün çıkarıldı: ${targetItem.productName}` : `Teslimat bekleyenlerde miktar güncellendi: ${targetItem.productName}`,
            submitForApproval: false,
          });
        }
      }

      waiting.updatedAt = now;
      waiting.updatedBy = actor;
      await writeDb(db);
      return send(res, 200, { data: deliveryWaitingSummary(waiting, db) });
    }

    if (req.method === "POST" && parts[3] === "items" && parts[4] && parts[5] === "cancel") {
      const waitingItemId = String(parts[4]);
      const targetItem = (waiting.items || []).find((item) => String(item.id) === waitingItemId);
      if (!targetItem) return send(res, 404, { error: "İptal edilecek ürün bakiyesi bulunamadı." });
      const body = await parseBody(req);
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (!reason) return send(res, 400, { error: "Bakiye iptal nedeni zorunludur." });
      const summaryItem = deliveryWaitingSummary(waiting, db).items.find((item) => String(item.id) === waitingItemId);
      const quantity = Math.max(0, numberValue(body.quantity));
      const rollCount = Math.max(0, Math.trunc(numberValue(body.rollCount ?? body.orderedRollCount)));
      if (!(quantity > 0 || rollCount > 0)) return send(res, 400, { error: "İptal edilecek metre veya rulo miktarını girin." });
      if (!summaryItem || quantity > summaryItem.remainingQuantity + 0.000001 || rollCount > summaryItem.remainingRollCount) {
        return send(res, 409, { error: "İptal miktarı kalan ürün bakiyesinden fazla olamaz." });
      }
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";
      const cancellation = {
        id: randomUUID(), quantity: Number(quantity.toFixed(3)), rollCount, reason,
        note: String(body.note || "").trim().slice(0, 500), createdAt: now, createdBy: actor,
        createdByUserId: req.authUser?.id || null,
      };
      targetItem.cancellations ??= [];
      targetItem.cancellations.push(cancellation);
      waiting.audit ??= [];
      waiting.audit.push({
        id: randomUUID(), action: "balanceCancellation", itemId: targetItem.id,
        productCode: targetItem.productCode, productName: targetItem.productName,
        quantity: cancellation.quantity, rollCount: cancellation.rollCount,
        reason, by: actor, userId: req.authUser?.id || null, at: now,
      });
      waiting.updatedAt = now;
      waiting.updatedBy = actor;
      await writeDb(db);
      return send(res, 201, { data: deliveryWaitingSummary(waiting, db) });
    }

    if (req.method === "POST" && parts[3] === "documents" && parts[4] === "create-form") {
      const body = await parseBody(req);
      const groupId = String(body.groupId || "invoice");
      const groupItems = (waiting.items || []).filter((item) => String(item.sourceGroupId || "invoice") === groupId);
      if (!groupItems.length) return send(res, 400, { error: "Sipariş formu için fatura grubu bulunamadı." });
      const existing = (waiting.sourceOrderIds || []).map((sourceId) => db.orderBoard.find((order) => String(order.id) === String(sourceId))).find((order) => order && order.documentOnly === true && String(order.documentOnlyGroupId || "") === groupId);
      if (existing) {
        existing.items = groupItems.map((item) => ({ ...structuredClone(item), quantity: Math.max(0, numberValue(item.quantity)), orderedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount))), preparedQuantity: Math.max(0, numberValue(item.quantity)), preparedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount))) }));
        return send(res, 200, { data: { waiting: deliveryWaitingSummary(waiting, db), order: orderWithPresence(existing, req.authUser) } });
      }
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";
      const order = {
        id: randomUUID(), number: nextOrderNumber(db, activeOrderDayKey(db)), customerName: waiting.customerName,
        note: String(waiting.note || "").trim(), originalText: "Teslimat bekleyen toplam sipariş formu",
        businessDate: activeOrderDayKey(db), status: "ready", documentOnly: true, documentOnlyGroupId: groupId,
        isDeferredDelivery: true, deliveryWaitingSourceId: waiting.id, deliveryWaitingNumber: waiting.number,
        items: groupItems.map((item) => ({ ...structuredClone(item), quantity: Math.max(0, numberValue(item.quantity)), orderedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount))), preparedQuantity: Math.max(0, numberValue(item.quantity)), preparedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount)))})),
        originalItems: structuredClone(groupItems), createdBy: actor, createdByUserId: req.authUser?.id || null, createdAt: now, updatedAt: now,
        history: [{ status: "ready", at: now, by: actor, reason: "Teslimat bekleyen toplam formu için oluşturuldu." }], audit: [{ id: randomUUID(), action: "deliveryWaitingTotalFormCreated", newValue: waiting.number, by: actor, userId: req.authUser?.id, at: now }],
      };
      db.orderBoard.push(order);
      waiting.sourceOrderIds = [...new Set([...(waiting.sourceOrderIds || []), order.id])];
      waiting.sourceOrderNumbers = [...new Set([...(waiting.sourceOrderNumbers || []), order.number])];
      waiting.updatedAt = now; waiting.updatedBy = actor;
      await writeDb(db);
      return send(res, 201, { data: { waiting: deliveryWaitingSummary(waiting, db), order: orderWithPresence(order, req.authUser) } });
    }

    if (req.method === "POST" && parts[3] === "releases" && parts[4] && parts[5] === "cancel") {
      const release = (waiting.releases || []).find((entry) => String(entry.id) === String(parts[4]));
      if (!release) return send(res, 404, { error: "İptal edilecek teslimat partisi bulunamadı." });
      if (release.deliveredAt) return send(res, 409, { error: "Teslim edilmiş parti iptal edilemez. Teslim edilen ürün için İade al işlemini kullanın." });
      if (release.cancelledAt) return send(res, 409, { error: "Bu teslimat partisi daha önce iptal edilmiş." });
      const body = await parseBody(req);
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (!reason) return send(res, 400, { error: "İptal nedeni zorunludur." });
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";
      release.cancelledAt = now;
      release.cancelledBy = actor;
      release.cancellationReason = reason;
      release.cancellationSource = "delivery_waiting";
      const linkedOrder = (db.orderBoard || []).find((entry) => String(entry.id) === String(release.orderId));
      if (linkedOrder && linkedOrder.status !== "delivered") {
        const previousStatus = linkedOrder.status;
        linkedOrder.status = "cancelled";
        linkedOrder.cancelledAt = now;
        linkedOrder.cancelledBy = actor;
        linkedOrder.cancellationReason = reason;
        linkedOrder.updatedAt = now;
        linkedOrder.history ??= [];
        linkedOrder.history.push({ status: "cancelled", at: now, by: actor, reason });
        linkedOrder.audit ??= [];
        linkedOrder.audit.push({ id: randomUUID(), action: "status", oldValue: previousStatus, newValue: "cancelled", reason, by: actor, userId: req.authUser?.id, at: now });
        await notifyUsers(db, linkedOrder, orderActivityRecipients(db, linkedOrder), "order_cancelled", "Teslimat partisi iptal edildi", `${actor} tarafından iptal edildi · ${linkedOrder.number} · Sebep: ${reason}`, req.authUser);
      }
      waiting.updatedAt = now;
      waiting.updatedBy = actor;
      await writeDb(db);
      return send(res, 200, { data: deliveryWaitingSummary(waiting, db) });
    }

    if (req.method === "POST" && parts[3] === "releases" && parts[4] && parts[5] === "return") {
      const release = (waiting.releases || []).find((entry) => String(entry.id) === String(parts[4]));
      if (!release) return send(res, 404, { error: "İade alınacak teslimat partisi bulunamadı." });
      if (!release.deliveredAt) return send(res, 409, { error: "Yalnız teslim edilmiş ürünler iade alınabilir. Teslim edilmemiş parti için İptal et işlemini kullanın." });
      const body = await parseBody(req);
      const reason = String(body.reason || "").trim().slice(0, 500);
      if (!reason) return send(res, 400, { error: "İade nedeni zorunludur." });
      const requested = Array.isArray(body.items) ? body.items : [];
      const previousReturns = Array.isArray(release.returns) ? release.returns : [];
      const returnedByItem = new Map();
      for (const customerReturn of previousReturns) for (const item of customerReturn.items || []) {
        const key = String(item.waitingItemId || item.productId || item.productCode || "");
        const current = returnedByItem.get(key) || { quantity: 0, rollCount: 0 };
        current.quantity += Math.max(0, numberValue(item.quantity));
        current.rollCount += Math.max(0, Math.trunc(numberValue(item.rollCount)));
        returnedByItem.set(key, current);
      }
      const returnedItems = [];
      for (const input of requested) {
        const key = String(input.waitingItemId || input.productId || input.productCode || "");
        const source = (release.items || []).find((item) => String(item.waitingItemId || item.productId || item.productCode || "") === key);
        if (!source) return send(res, 400, { error: "İade seçilen ürün teslimat partisinde bulunamadı." });
        const deliveredQuantity = Math.max(0, numberValue(source.deliveredQuantity ?? source.preparedQuantity ?? source.quantity));
        const deliveredRolls = Math.max(0, Math.trunc(numberValue(source.deliveredRollCount ?? source.preparedRollCount ?? source.orderedRollCount ?? source.rollCount)));
        const alreadyReturned = returnedByItem.get(key) || { quantity: 0, rollCount: 0 };
        const availableQuantity = Math.max(0, deliveredQuantity - alreadyReturned.quantity);
        const availableRolls = Math.max(0, deliveredRolls - alreadyReturned.rollCount);
        const quantity = Math.max(0, numberValue(input.quantity));
        const rollCount = Math.max(0, Math.trunc(numberValue(input.rollCount)));
        if (!(quantity > 0 || rollCount > 0)) continue;
        if (quantity > availableQuantity + 0.000001 || rollCount > availableRolls) return send(res, 409, { error: `${source.productName || "Ürün"} için teslim edilenden fazla iade girilemez.` });
        const disposition = ["restock", "damaged", "discard"].includes(String(input.disposition)) ? String(input.disposition) : "restock";
        returnedItems.push({ waitingItemId: source.waitingItemId, productId: source.productId, productCode: source.productCode, productName: source.productName, quantity: Number(quantity.toFixed(3)), rollCount, disposition });
      }
      if (!returnedItems.length) return send(res, 400, { error: "İade alınacak en az bir ürün ve miktar seçin." });
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Kullanıcı";
      const returnId = randomUUID();
      db.orderStockMovements ??= [];
      for (const item of returnedItems) {
        if (item.disposition !== "restock") continue;
        const product = (db.orderCatalog || []).find((entry) => Number(entry.id) === Number(item.productId));
        if (product) {
          product.physicalQuantity = Number(((Number(product.physicalQuantity) || 0) + item.quantity).toFixed(3));
          product.rollCount = Math.max(0, (Number(product.rollCount) || 0) + item.rollCount);
          product.stockUpdatedAt = now;
          product.stockUpdatedBy = actor;
        }
        db.orderStockMovements.push({
          id: randomUUID(), orderId: release.orderId, orderNumber: release.orderNumber, customerName: waiting.customerName,
          productId: item.productId, productCode: item.productCode, productName: item.productName,
          customerQuantity: item.quantity, cutAllowanceQuantity: 0, cutPieceCount: 0, cutAllowancePerPiece: 0,
          stockQuantity: item.quantity, rollCount: item.rollCount, movementType: "customer_return", returnId,
          createdAt: now, createdBy: actor,
        });
      }
      release.returns ??= [];
      release.returns.push({ id: returnId, reason, note: String(body.note || "").trim().slice(0, 500), items: returnedItems, createdAt: now, createdBy: actor, createdByUserId: req.authUser?.id || null, financialStatus: "pending" });
      const linkedOrder = (db.orderBoard || []).find((entry) => String(entry.id) === String(release.orderId));
      if (linkedOrder) {
        linkedOrder.audit ??= [];
        linkedOrder.audit.push({ id: randomUUID(), action: "customerReturn", oldValue: release.orderNumber, newValue: returnedItems.map((item) => `${item.productName}: ${item.quantity} mt · ${item.rollCount} rulo`).join(" | "), reason, by: actor, userId: req.authUser?.id, at: now });
        linkedOrder.updatedAt = now;
      }
      waiting.updatedAt = now;
      waiting.updatedBy = actor;
      await writeDb(db);
      return send(res, 201, { data: deliveryWaitingSummary(waiting, db) });
    }

    if (req.method === "POST" && parts[3] === "release") {
      const body = await parseBody(req);
      const summary = deliveryWaitingSummary(waiting);
      const requested = Array.isArray(body.items) ? body.items : [];
      const selectedItems = [];
      for (const input of requested) {
        const source = summary.items.find((item) => String(item.id) === String(input.waitingItemId));
        if (!source) return send(res, 400, { error: "Seçilen ürün bekleyen kayıtta bulunamadı." });
        const quantity = Math.max(0, numberValue(input.quantity));
        const orderedRollCount = Math.max(0, Math.trunc(numberValue(input.orderedRollCount ?? input.rollCount)));
        if (!(quantity > 0 || orderedRollCount > 0)) continue;
        if (quantity > source.remainingQuantity + 0.000001 || orderedRollCount > source.remainingRollCount) {
          return send(res, 409, { error: `${source.productName} için kalan miktardan fazlası seçildi.` });
        }
        selectedItems.push({
          waitingItemId: source.id,
          productId: source.productId,
          productCode: source.productCode,
          productName: source.productName,
          source: `${source.productCode || ""} ${source.productName}`.trim(),
          quantity: quantity || null,
          orderedRollCount: orderedRollCount || undefined,
          preparedQuantity: null,
          preparedRollCount: null,
          confidence: 1,
        });
      }
      if (!selectedItems.length) return send(res, 400, { error: "Aktif siparişe gönderilecek en az bir miktar seçin." });
      const now = new Date().toISOString();
      const actor = req.authUser?.name || "Satış";
      const releaseId = randomUUID();
      const businessDate = activeOrderDayKey(db);
      const selectedSourceGroupId = String(summary.items.find((item) => String(item.id) === String(selectedItems[0]?.waitingItemId))?.sourceGroupId || "invoice");
      const externalDocument = waiting.externalDocuments?.[selectedSourceGroupId] || null;
      const firstOrderId = (waiting.releases || []).find((release) => release.orderId && !release.cancelledAt)?.orderId;
      const sourceOrders = (waiting.sourceOrderIds || [])
        .map((sourceOrderId) => db.orderBoard.find((sourceOrder) => String(sourceOrder.id) === String(sourceOrderId)))
        .filter(Boolean);
      const sourceOrderId = selectedSourceGroupId.startsWith("order:") ? selectedSourceGroupId.slice("order:".length) : "";
      const sourceOrder = (sourceOrderId
        ? db.orderBoard.find((candidate) => String(candidate.id) === sourceOrderId)
        : null) || (sourceOrders.length === 1 ? sourceOrders[0] : null);
      // Hazır durumundayken teslimatı ertelenen sipariş yeniden aktife
      // alındığında tekrar hazırlama kuyruğuna dönmez. Diğer kaynaklar yeni
      // sipariş olarak devam eder.
      const releaseStatus = sourceOrder?.status === "ready" ? "ready" : "new";
      const usedSourceItemIndexes = new Set();
      const findMatchingSourceItem = (item) => {
        if (!sourceOrder || !Array.isArray(sourceOrder.items)) return null;
        const waitingItem = (waiting.items || []).find((w) => String(w.id) === String(item.waitingItemId));
        if (waitingItem && Number.isInteger(waitingItem.lineIndex) && sourceOrder.items[waitingItem.lineIndex] && !usedSourceItemIndexes.has(waitingItem.lineIndex)) {
          usedSourceItemIndexes.add(waitingItem.lineIndex);
          return sourceOrder.items[waitingItem.lineIndex];
        }
        const idx = sourceOrder.items.findIndex((candidate, i) => !usedSourceItemIndexes.has(i) && (
          (candidate.productId != null && item.productId != null && Number(candidate.productId) === Number(item.productId)) ||
          (candidate.productCode && item.productCode && String(candidate.productCode).trim().toLocaleLowerCase("tr") === String(item.productCode).trim().toLocaleLowerCase("tr"))
        ));
        if (idx >= 0) {
          usedSourceItemIndexes.add(idx);
          return sourceOrder.items[idx];
        }
        return null;
      };
      const releaseItems = selectedItems.map((item) => {
        if (releaseStatus !== "ready") return item;
        const srcItem = findMatchingSourceItem(item);
        const srcPrepQty = Number(srcItem?.preparedQuantity ?? srcItem?.quantity) || 0;
        const srcPrepRolls = Number(srcItem?.preparedRollCount ?? srcItem?.orderedRollCount) || 0;
        const reqQty = Number(item.quantity) || 0;
        const reqRolls = Number(item.orderedRollCount) || 0;
        let preparedQuantity = reqQty > 0 ? reqQty : (srcPrepQty > 0 ? srcPrepQty : null);
        if (reqQty <= 0 && reqRolls > 0 && srcPrepQty > 0 && srcPrepRolls > 0 && reqRolls !== srcPrepRolls) {
          preparedQuantity = Number(((srcPrepQty / srcPrepRolls) * reqRolls).toFixed(2));
        }
        let preparedRollCount = reqRolls > 0 ? reqRolls : (srcPrepRolls > 0 ? srcPrepRolls : 0);
        if (reqRolls <= 0 && reqQty > 0 && srcPrepRolls > 0 && srcPrepQty > 0 && Math.abs(reqQty - srcPrepQty) > 0.001) {
          preparedRollCount = Math.max(1, Math.round((srcPrepRolls / srcPrepQty) * reqQty));
        }
        const cutAllowanceMeters = Number(srcItem?.cutAllowanceMeters) || 0;
        const stockConsumptionQuantity = (Number(preparedQuantity) || 0) + cutAllowanceMeters;
        return {
          ...item,
          ...(srcItem?.unit ? { unit: srcItem.unit } : {}),
          ...(srcItem?.source ? { source: srcItem.source } : {}),
          ...(srcItem?.query ? { query: srcItem.query } : {}),
          ...(srcItem?.lineNote ? { lineNote: srcItem.lineNote } : {}),
          preparedQuantity,
          preparedRollCount,
          cutAllowanceApplied: Boolean(srcItem?.cutAllowanceApplied),
          cutPieceCount: Number(srcItem?.cutPieceCount) || 0,
          cutAllowancePerPiece: Number(srcItem?.cutAllowancePerPiece) || 0,
          cutAllowanceMeters,
          stockConsumptionQuantity,
          ...(srcItem?.preparedBy || sourceOrder?.preparedBy ? { preparedBy: srcItem?.preparedBy || sourceOrder?.preparedBy } : {}),
          ...(srcItem?.preparedByUserId ? { preparedByUserId: srcItem.preparedByUserId } : {}),
          ...(srcItem?.preparedAt || sourceOrder?.readyAt ? { preparedAt: srcItem?.preparedAt || sourceOrder?.readyAt } : {}),
        };
      });
      const sourceWithApprovalForm = sourceOrders.find((sourceOrder) => sourceOrder.approvalForm);
      const sourceWithDespatch = sourceOrders.find((sourceOrder) => sourceOrder.despatchReady === true);
      const sourcePreparedBy = sourceOrder?.preparedBy || sourceOrder?.items?.find((i) => i.preparedBy)?.preparedBy || actor;
      const sourcePreparedAt = sourceOrder?.preparedAt || sourceOrder?.items?.find((i) => i.preparedAt)?.preparedAt || sourceOrder?.readyAt || now;
      const sourceReadyAt = sourceOrder?.readyAt || now;
      const sourceReadyBy = sourceOrder?.readyBy || sourcePreparedBy;
      const inheritedHistory = releaseStatus === "ready" && Array.isArray(sourceOrder?.history) && sourceOrder.history.length
        ? [
            ...sourceOrder.history.map((entry) => structuredClone(entry)),
            { status: "ready", at: now, by: actor, reason: "Hazır sipariş bekleyen teslimattan geri aktarıldı." },
          ]
        : [{ status: releaseStatus, at: now, by: actor, ...(releaseStatus === "ready" ? { reason: "Hazır sipariş bekleyen teslimattan geri aktarıldı." } : {}) }];
      const inheritedAudit = releaseStatus === "ready" && Array.isArray(sourceOrder?.audit) && sourceOrder.audit.length
        ? [
            ...sourceOrder.audit.map((entry) => ({ ...structuredClone(entry), id: randomUUID() })),
            { id: randomUUID(), action: "deliveryWaitingReleased", newValue: waiting.number, by: actor, userId: req.authUser?.id, at: now },
          ]
        : [{ id: randomUUID(), action: "deliveryWaitingReleased", newValue: waiting.number, by: actor, userId: req.authUser?.id, at: now }];
      const sourceGroupItems = summary.items.filter((item) => !selectedSourceGroupId || String(item.sourceGroupId || "invoice") === selectedSourceGroupId);
      const isFullSourceOrderRelease = Boolean(
        sourceOrder &&
        sourceOrder.archivedAt &&
        String(sourceOrder.deferredDeliveryWaitingId || "") === String(waiting.id) &&
        !(waiting.releases || []).some((rel) => !rel.cancelledAt && String(rel.orderId) === String(sourceOrder.id)) &&
        sourceGroupItems.length > 0 &&
        sourceGroupItems.every((wItem) => {
          const picked = selectedItems.find((s) => String(s.waitingItemId) === String(wItem.id));
          if (!picked) return false;
          const qMatch = Math.abs((Number(picked.quantity) || 0) - (Number(wItem.remainingQuantity) || 0)) <= 0.000001;
          const rMatch = (Number(picked.orderedRollCount) || 0) === (Number(wItem.remainingRollCount) || 0);
          return qMatch && rMatch;
        }),
      );
      let order;
      if (isFullSourceOrderRelease) {
        delete sourceOrder.archivedAt;
        delete sourceOrder.archivedBy;
        delete sourceOrder.archiveReason;
        delete sourceOrder.deferredDeliveryWaitingId;
        delete sourceOrder.documentOnly;
        sourceOrder.businessDate = businessDate;
        sourceOrder.status = releaseStatus;
        if (body.note && String(body.note).trim()) sourceOrder.note = String(body.note).trim();
        sourceOrder.isDeferredDelivery = true;
        sourceOrder.deliveryWaitingSourceId = waiting.id;
        sourceOrder.deliveryWaitingNumber = waiting.number;
        sourceOrder.deliveryReleaseId = releaseId;
        sourceOrder.items = structuredClone(releaseItems);
        if (releaseStatus === "ready") {
          sourceOrder.readyAt = sourceReadyAt;
          sourceOrder.readyBy = sourceReadyBy;
          sourceOrder.preparedAt = sourcePreparedAt;
          sourceOrder.preparedBy = sourcePreparedBy;
        }
        sourceOrder.updatedAt = now;
        sourceOrder.history = inheritedHistory;
        sourceOrder.audit = inheritedAudit;
        order = sourceOrder;
      } else {
        order = {
          id: randomUUID(), number: nextOrderNumber(db, businessDate), customerName: waiting.customerName,
          note: String(body.note || waiting.note || "").trim(), originalText: "Teslimat bekleyen satıştan aktarıldı",
          businessDate, status: releaseStatus, isTest: waiting.isTest === true, isLoanReturn: waiting.isLoanReturn === true,
          ...(releaseStatus === "ready" ? { readyAt: sourceReadyAt, readyBy: sourceReadyBy, preparedAt: sourcePreparedAt, preparedBy: sourcePreparedBy } : {}),
          isDeferredDelivery: true, deliveryWaitingSourceId: waiting.id, deliveryWaitingNumber: waiting.number, deliveryReleaseId: releaseId,
          ...(sourceWithApprovalForm ? {
            inheritedApprovalForm: {
              orderId: sourceWithApprovalForm.id,
              orderNumber: sourceWithApprovalForm.number,
              formNumber: sourceWithApprovalForm.approvalForm?.number || sourceWithApprovalForm.number,
            },
          } : {}),
          ...(sourceWithDespatch ? {
            inheritedDespatch: {
              orderId: sourceWithDespatch.id,
              orderNumber: sourceWithDespatch.number,
              number: sourceWithDespatch.despatchNumber || "",
              withoutDespatch: sourceWithDespatch.withoutDespatch === true,
            },
            despatchReady: true,
            despatchNumber: sourceWithDespatch.despatchNumber || "",
            withoutDespatch: sourceWithDespatch.withoutDespatch === true,
            despatchReadyAt: sourceWithDespatch.despatchReadyAt || now,
            despatchReadyBy: sourceWithDespatch.despatchReadyBy || actor,
            despatchScope: "full",
          } : {}),
          ...(!sourceWithApprovalForm && externalDocument?.hasApprovalForm ? {
            inheritedApprovalForm: {
              orderId: "external",
              orderNumber: externalDocument.sourceLabel || selectedSourceGroupId,
              formNumber: externalDocument.approvalFormNumber || "Harici mevcut sipariş formu",
            },
          } : {}),
          ...(!sourceWithDespatch && externalDocument?.hasDespatch ? {
            inheritedDespatch: {
              orderId: "external",
              orderNumber: externalDocument.sourceLabel || selectedSourceGroupId,
              number: externalDocument.despatchNumber || "Harici mevcut irsaliye",
              withoutDespatch: externalDocument.withoutDespatch === true,
            },
            despatchReady: true,
            despatchNumber: externalDocument.despatchNumber || "",
            withoutDespatch: externalDocument.withoutDespatch === true,
            despatchReadyAt: externalDocument.markedAt || now,
            despatchReadyBy: externalDocument.markedBy || actor,
            despatchScope: "full",
          } : {}),
          ...(firstOrderId ? { parentOrderId: firstOrderId, parentOrderNumber: (waiting.releases || []).find((release) => release.orderId === firstOrderId)?.orderNumber } : {}),
          items: structuredClone(releaseItems),
          originalItems: (waiting.items || []).map((item) => ({ ...item, preparedQuantity: null, preparedRollCount: null })),
          createdBy: actor, createdByUserId: req.authUser?.id || null, createdAt: now, updatedAt: now,
          history: inheritedHistory,
          audit: inheritedAudit,
        };
        db.orderBoard.push(order);
      }
      waiting.releases ??= [];
      waiting.releases.push({ id: releaseId, orderId: order.id, orderNumber: order.number, items: structuredClone(releaseItems), createdAt: now, createdBy: actor, note: order.note });
      waiting.updatedAt = now;
      waiting.updatedBy = actor;
      await notifyUsers(db, order, db.authUsers.filter((user) => orderWorkflowRole(user) === "warehouse" || hasPermission(user, "orders.prepare")), "order_created", "Yeni planlı teslimat", `${actor} tarafından aktife gönderildi · ${order.number} · ${order.customerName}`, req.authUser);
      await writeDb(db);
      return send(res, 201, { data: { waiting: deliveryWaitingSummary(waiting, db), order: orderWithPresence(order, req.authUser) } });
    }
    return notFound(res);
  }

  if (req.method === "GET" && parts.length === 1) {
    const status = String(url.searchParams.get("status") ?? "");
    const canViewAllOrders = workflowRole === "owner" || workflowRole === "warehouse" || hasPermission(req.authUser, "orders.view_all");
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const data = db.orderBoard
      .filter((order) => !order.archivedAt)
      // Form-only source orders are internal document records. They must never
      // appear as a real ready delivery on the board.
      .filter((order) => order.documentOnly !== true)
      .filter((order) => !status || order.status === status)
      .filter((order) => !order.isTest || workflowRole === "owner" || (
        String(order.createdByUserId || "") === actorId ||
        normalizeSalesRepresentativeName(order.createdBy || "") === actorName
      ))
      .filter((order) => {
        if (canViewAllOrders) return true;
        if (order.status === "preparing" && hasPermission(req.authUser, "orders.prepare")) return true;
        if (String(order.createdByUserId || "") === actorId) return true;
        if (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName) return true;
        const assignedId = String(order.approvalForm?.salesRepresentativeUserId || "");
        const assignedName = normalizeSalesRepresentativeName(order.approvalForm?.salesRepresentative || "");
        if (assignedId ? assignedId === actorId : Boolean(assignedName && assignedName === actorName)) return true;
        const customer = findOrderCustomerByName(db.orderCustomers, order.customerName);
        const customerRepresentativeId = String(customer?.salesRepresentativeUserId || "");
        const customerRepresentativeName = normalizeSalesRepresentativeName(customer?.salesRepresentative || "");
        return customerRepresentativeId ? customerRepresentativeId === actorId : Boolean(customerRepresentativeName && customerRepresentativeName === actorName);
      })
      .filter((order) => workflowRole !== "delivery" || order.status === "delivered" || (order.status === "ready" && (
        order.despatchReady === true || order.hasPartialDelivery === true || (order.audit || []).some((entry) => entry.action === "partialDeliveryCreated")
      )))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return send(res, 200, { data: data.map((order) => orderWithPresence(order, req.authUser)) });
  }

  if (req.method === "GET" && parts[1] === "stock-movements") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "products.view") && !hasPermission(req.authUser, "orders.audit.view")) {
      return send(res, 403, { error: "Stok hareketlerini görme yetkiniz yok." });
    }
    return send(res, 200, { data: [...db.orderStockMovements].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) });
  }

  if (req.method === "GET" && parts[1] === "stock-documents") {
    db.stockDocuments ??= [];
    return send(res, 200, { data: [...db.stockDocuments].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) });
  }

  if (req.method === "GET" && parts[1] === "access-logs") {
    if (normalizedRole(req.authUser?.role) !== "sahib") return send(res, 403, { error: "Erişim geçmişini yalnızca Sahib görebilir." });
    db.orderAccessLogs ??= [];
    return send(res, 200, { data: db.orderAccessLogs.slice(0, 1000) });
  }

  if (req.method === "POST" && parts[1] === "access-log") {
    const body = await parseBody(req);
    const action = ["page_view", "order_view", "app_open"].includes(String(body.action)) ? String(body.action) : "page_view";
    const now = new Date().toISOString();
    const forwarded = String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const remoteAddress = forwarded || String(req.socket.remoteAddress || "");
    const entry = {
      id: randomUUID(), action, page: String(body.page || "").slice(0, 80),
      orderId: String(body.orderId || "").slice(0, 80), orderNumber: String(body.orderNumber || "").slice(0, 80),
      userId: req.authUser?.id || "", userName: req.authUser?.name || "Kullanıcı", role: req.authUser?.role || "",
      ip: remoteAddress, userAgent: String(req.headers["user-agent"] || "").slice(0, 500), createdAt: now,
    };
    db.orderAccessLogs ??= [];
    const latest = db.orderAccessLogs[0];
    const duplicate = latest && latest.userId === entry.userId && latest.action === entry.action && latest.page === entry.page && latest.orderId === entry.orderId && Date.now() - new Date(latest.createdAt).getTime() < 15_000;
    if (!duplicate) db.orderAccessLogs.unshift(entry);
    db.orderAccessLogs = db.orderAccessLogs.slice(0, 5000);
    if (!duplicate) await writeDb(db);
    return send(res, 201, { data: duplicate ? latest : entry });
  }

  if (req.method === "POST" && parts[1] === "stock-documents" && parts[2] && parts[3] === "receive-back") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.create") && !hasPermission(req.authUser, "stock.loan_purchase")) return send(res, 403, { error: "Borç ürünü geri alma yetkiniz yok." });
    const document = (db.stockDocuments || []).find((item) => String(item.id) === String(parts[2]) && item.type === "loan_lend");
    if (!document) return send(res, 404, { error: "Açık borç verme kaydı bulunamadı." });
    const body = await parseBody(req);
    const requested = new Map((Array.isArray(body.lines) ? body.lines : []).map((line) => [Number(line.productId), line]));
    const now = new Date().toISOString();
    db.stockTransactions ??= [];
    for (const line of document.lines || []) {
      const remainingQuantity = Math.max(0, Number(line.loanOutstanding ?? 0));
      const remainingRolls = Math.max(0, Number(line.loanOutstandingRollCount ?? 0));
      const input = requested.get(Number(line.productId)) || {};
      const quantity = Math.min(remainingQuantity, Math.max(0, Number(input.quantity ?? remainingQuantity) || 0));
      const rollCount = Math.min(remainingRolls, Math.max(0, Math.trunc(Number(input.rollCount ?? remainingRolls) || 0)));
      if (!(quantity > 0 || rollCount > 0)) continue;
      const product = db.orderCatalog.find((item) => Number(item.id) === Number(line.productId));
      if (!product) continue;
      const beforeQuantity = Number(product.physicalQuantity || 0);
      const beforeRollCount = Number(product.rollCount || 0);
      product.physicalQuantity = beforeQuantity + quantity;
      product.rollCount = beforeRollCount + rollCount;
      product.stockUpdatedAt = now;
      product.stockUpdatedBy = req.authUser?.name ?? "Kullanıcı";
      line.loanOutstanding = Number((remainingQuantity - quantity).toFixed(3));
      line.loanOutstandingRollCount = Math.max(0, remainingRolls - rollCount);
      db.stockTransactions.unshift({ id: randomUUID(), documentNumber: `${document.documentNumber}-IADE`, type: "loan_lend_return", productId: product.id, productCode: product.code || product.sku || "", productName: product.name, quantity, rollCount, signedQuantity: quantity, signedRollCount: rollCount, beforeQuantity, afterQuantity: product.physicalQuantity, beforeRollCount, afterRollCount: product.rollCount, counterparty: document.counterparty || "", note: String(body.note || "Borç verilen ürün geri alındı").trim().slice(0, 500), createdAt: now, createdBy: req.authUser?.name ?? "Kullanıcı", createdByUserId: req.authUser?.id || "" });
    }
    document.returnedAt = now;
    document.returnedBy = req.authUser?.name ?? "Kullanıcı";
    await writeDb(db);
    return send(res, 200, { data: document });
  }

  if (req.method === "POST" && parts[1] === "stock-documents") {
    const body = await parseBody(req, 8_000_000);
    const type = String(body.type || "");
    const permissionByType = { adjustment: "stock.adjust", writeoff: "stock.writeoff", transfer: "stock.transfer", purchase: "stock.purchase", loan_purchase: "stock.loan_purchase", loan_lend: "stock.loan_purchase" };
    const requiredPermission = permissionByType[type];
    if (!requiredPermission) return send(res, 400, { error: "Geçersiz stok evrakı türü." });
    // Borrowed-product intake is started from the order screen.  Sales users
    // who may create orders can record that intake, while every other stock
    // document still requires its dedicated stock permission.
    const mayCreateLoanFromOrder = ["loan_purchase", "loan_lend"].includes(type) && hasPermission(req.authUser, "orders.create");
    if (workflowRole !== "owner" && !hasPermission(req.authUser, requiredPermission) && !mayCreateLoanFromOrder) return send(res, 403, { error: "Bu stok evrakını oluşturma yetkiniz yok." });
    const lines = Array.isArray(body.lines) ? body.lines : [];
    if (!lines.length) return send(res, 400, { error: "Stok evrakına en az bir ürün ekleyin." });
    if (!String(body.note || "").trim()) return send(res, 400, { error: "Evrak açıklaması zorunludur." });
    if (type === "transfer" && (!String(body.fromLocation || "").trim() || !String(body.toLocation || "").trim())) return send(res, 400, { error: "Çıkış ve hedef konumu zorunludur." });
    const normalizedLines = [];
    for (const input of lines) {
      const product = db.orderCatalog.find((item) => Number(item.id) === Number(input.productId));
      if (!product) return send(res, 400, { error: "Evraktaki ürünlerden biri bulunamadı." });
      const quantity = Math.abs(Number(input.quantity || 0));
      const rollCount = Math.abs(Math.trunc(Number(input.rollCount || 0)));
      if (type !== "transfer" && !(quantity > 0 || rollCount > 0)) return send(res, 400, { error: `${product.name} için metre veya rulo girin.` });
      const direction = (type === "writeoff" || type === "loan_lend") ? -1 : type === "transfer" ? 0 : 1;
      const beforeQuantity = Number(product.physicalQuantity || 0);
      const beforeRollCount = Number(product.rollCount || 0);
      // During the initial stock migration, sales and loaned-out stock may
      // legitimately go below the recorded physical balance.  The company
      // setting keeps this a deliberate, reversible policy rather than a
      // hard-coded bypass.
      const blocksNegativeStock = db.companySettings?.allowNegativeStock !== true;
      if (blocksNegativeStock && (beforeQuantity + direction * quantity < 0 || beforeRollCount + direction * rollCount < 0)) return send(res, 400, { error: `${product.name} işlemi stoğu sıfırın altına düşürüyor.` });
      normalizedLines.push({ product, quantity, rollCount, direction, beforeQuantity, beforeRollCount });
    }
    const now = new Date().toISOString();
    const documentNumber = `STK-${now.slice(0, 10).replaceAll("-", "")}-${String(Date.now()).slice(-6)}`;
    const attachments = [];
    for (const [index, input] of (Array.isArray(body.attachments) ? body.attachments : []).entries()) {
      const match = String(input?.data || "").match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) continue;
      const file = Buffer.from(match[2], "base64");
      if (file.length > 2_000_000) return send(res, 413, { error: "Her stok evrakı dosyası en fazla 2 MB olabilir." });
      await mkdir(STOCK_IMPORT_DIR, { recursive: true });
      const safeName = String(input?.name || `evrak-${index + 1}`).replace(/[\\/:*?"<>|]/g, "_").slice(0, 120);
      const archivedFile = `${documentNumber}-${index + 1}-${safeName}`;
      await writeFile(join(STOCK_IMPORT_DIR, archivedFile), file);
      attachments.push({ name: safeName, mimeType: match[1], archivedFile, size: file.length });
    }
    db.stockTransactions ??= [];
    const documentLines = normalizedLines.map(({ product, quantity, rollCount, direction, beforeQuantity, beforeRollCount }) => {
      product.physicalQuantity = beforeQuantity + direction * quantity;
      product.rollCount = beforeRollCount + direction * rollCount;
      product.stockUpdatedAt = now;
      product.stockUpdatedBy = req.authUser?.name ?? "Kullanıcı";
      const isLoan = type === "loan_purchase" || type === "loan_lend";
      const line = { productId: product.id, productCode: product.code || product.sku || "", productName: product.name, quantity, rollCount, signedQuantity: direction * quantity, beforeQuantity, afterQuantity: product.physicalQuantity, beforeRollCount, afterRollCount: product.rollCount, ...(isLoan ? { loanOutstanding: quantity, loanOutstandingRollCount: rollCount } : {}) };
      db.stockTransactions.unshift({ id: randomUUID(), documentNumber, type, ...line, fromLocation: String(body.fromLocation || "").trim(), toLocation: String(body.toLocation || "").trim(), counterparty: String(body.counterparty || "").trim(), note: String(body.note || "").trim(), loanOutstanding: isLoan ? quantity : 0, loanOutstandingRollCount: isLoan ? rollCount : 0, attachments, createdAt: now, createdBy: req.authUser?.name ?? "Kullanıcı", createdByUserId: req.authUser?.id || "" });
      return line;
    });
    db.stockDocuments ??= [];
    const document = { id: randomUUID(), documentNumber, type, date: String(body.date || now.slice(0, 10)), counterparty: String(body.counterparty || "").trim(), fromLocation: String(body.fromLocation || "").trim(), toLocation: String(body.toLocation || "").trim(), note: String(body.note || "").trim(), lines: documentLines, attachments, createdAt: now, createdBy: req.authUser?.name ?? "Kullanıcı", createdByUserId: req.authUser?.id || "" };
    db.stockDocuments.unshift(document);
    await writeDb(db);
    return send(res, 201, { data: document });
  }

  if (req.method === "POST" && parts[1] === "match") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.create")) return send(res, 403, { error: "Sifariş mətnini uyğunlaşdırmaq icazəniz yoxdur." });
    const body = await parseBody(req);
    return send(res, 200, { data: parseOrderText(body.text, db.orderCatalog, db.orderAliases) });
  }

  if (req.method === "POST" && parts.length === 1) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.create")) return send(res, 403, { error: "Yeni sifariş yaratmaq icazəniz yoxdur." });
    const body = await parseBody(req);
    const customerName = String(body.customerName ?? "").trim();
    const items = Array.isArray(body.items) ? body.items : parseOrderText(body.text, db.orderCatalog, db.orderAliases);
    if (!customerName) return send(res, 400, { error: "Müştəri adı məcburidir." });
    if (!items.length) return send(res, 400, { error: "Ən az bir məhsul sətri olmalıdır." });
    if (items.some((item) => !isOrderItemValid(item))) return send(res, 400, { error: "Bütün məhsullar üçün miqdar təsdiqlənməlidir." });
    const now = new Date().toISOString();
    const changeReason = String(body.reason || "").trim().slice(0, 300);
    const isTest = body.isTest === true;
    const isLoanReturn = body.isLoanReturn === true;
    const deferDelivery = body.deferDelivery === true;
    const customer = findOrderCustomerByName(db.orderCustomers, customerName);
    const isExport = body.isExport === true || customer?.customerType === "foreign";
    const businessDate = activeOrderDayKey(db);
    if (deferDelivery) {
      const waitingId = randomUUID();
      const waitingNumber = `TB-${String(Date.now()).slice(-7)}`;
      const sourceGroupId = `draft:${waitingId}`;
      const itemsForWaiting = items.map((item, index) => ({
        id: randomUUID(),
        productId: item.productId ?? null,
        productCode: item.productCode || "",
        productName: item.productName || "Ürün",
        quantity: Math.max(0, numberValue(item.quantity)),
        orderedRollCount: Math.max(0, Math.trunc(numberValue(item.orderedRollCount))),
        lineIndex: index,
        sourceGroupId,
        sourceGroupLabel: `Yeni sipariş · ${customerName}`,
        sourceGroupRange: businessDate,
      }));
      const waiting = {
        id: waitingId,
        number: waitingNumber,
        sourceType: "order_draft",
        customerName,
        note: String(body.note ?? "").trim(),
        originalText: String(body.text ?? "").trim(),
        isTest,
        isLoanReturn,
        items: itemsForWaiting,
        releases: [],
        createdAt: now,
        createdBy: req.authUser?.name ?? "Satışçı",
        createdByUserId: req.authUser?.id ?? null,
        updatedAt: now,
      };
      db.deliveryWaiting ??= [];
      db.deliveryWaiting.unshift(waiting);
      await writeDb(db);
      return send(res, 201, { data: { deferred: true, waiting: deliveryWaitingSummary(waiting) } });
    }
    const shouldLock = body.locked === true;
    if (shouldLock && workflowRole !== "owner" && !hasPermission(req.authUser, "orders.lock")) {
      return send(res, 403, { error: "Siparişi kilitleme yetkiniz yok." });
    }
    const lockReason = shouldLock ? String(body.lockReason || "").trim().slice(0, 300) : "";
    const order = {
      id: randomUUID(),
      number: nextOrderNumber(db, businessDate),
      customerName,
      note: String(body.note ?? "").trim(),
      originalText: String(body.text ?? "").trim(),
      businessDate,
      status: "new",
      isTest,
      isLoanReturn,
      loanSourceDocumentId: isLoanReturn ? String(body.loanSourceDocumentId || "").trim() : "",
      isExport,
      ...(body.deliveryMethod ? { deliveryMethod: normalizeOrderDeliveryMethod(body.deliveryMethod) } : {}),
      ...(shouldLock ? {
        lockedAt: now,
        lockedBy: req.authUser?.name ?? "Satışçı",
        lockedByUserId: req.authUser?.id ?? "",
        lockReason,
      } : {}),
      items: items.map((item) => ({ ...item, ...normalizeOrderCutAllowance({ ...item, cutAllowanceApplied: false, cutPieceCount: 0, cutAllowancePerPiece: 0 }), preparedQuantity: null })),
      originalItems: items.map((item) => ({ ...item, ...normalizeOrderCutAllowance({ ...item, cutAllowanceApplied: false, cutPieceCount: 0, cutAllowancePerPiece: 0 }), preparedQuantity: null })),
      createdBy: req.authUser?.name ?? "Satışçı",
      createdByUserId: req.authUser?.id ?? null,
      createdAt: now,
      updatedAt: now,
      history: [{ status: "new", at: now, by: req.authUser?.name ?? "Satışçı" }],
      audit: [
        { id: randomUUID(), action: "created", by: req.authUser?.name ?? "Satışçı", userId: req.authUser?.id, at: now },
        ...(shouldLock ? [{ id: randomUUID(), action: "orderLocked", newValue: lockReason, by: req.authUser?.name ?? "Satışçı", userId: req.authUser?.id, at: now }] : []),
      ],
    };
    db.orderBoard.push(order);
    if (!isTest) await notifyUsers(db, order, db.authUsers.filter((user) => orderWorkflowRole(user) === "warehouse" || hasPermission(user, "orders.prepare")), "order_created", isLoanReturn ? "Yeni borç iadesi" : "Yeni sipariş", `${req.authUser?.name || "Satış"} tarafından oluşturuldu · ${order.number} · ${order.customerName}${isLoanReturn ? " · Borç iadesi" : ""}`, req.authUser);
    await writeDb(db);
    return send(res, 201, { data: order });
  }

  if (req.method === "POST" && id && parts[2] === "append-items") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const isCreator = String(order.createdByUserId || "") === String(req.authUser?.id || "")
      || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === normalizeSalesRepresentativeName(req.authUser?.name || ""));
    if (workflowRole !== "owner" && !isCreator && !hasPermission(req.authUser, "orders.create") && !hasPermission(req.authUser, "orders.edit")) {
      return send(res, 403, { error: "Bu siparişe ürün ekleme yetkiniz yok." });
    }
    if (!["new", "preparing", "ready"].includes(order.status)) return send(res, 409, { error: "Yalnız Yeni, Hazırlanıyor veya Hazır aşamasındaki siparişlerin içine ürün eklenebilir." });
    if (order.archivedAt || order.mergedIntoOrderId) return send(res, 409, { error: "Arşivdeki veya birleştirilmiş siparişe ürün eklenemez." });
    const body = await parseBody(req);
    const incomingItems = Array.isArray(body.items) ? body.items : [];
    if (!incomingItems.length || incomingItems.some((item) => !isOrderItemValid(item))) {
      return send(res, 400, { error: "Eklenecek bütün ürünlerde miktar yazılmalıdır." });
    }
    const now = new Date().toISOString();
    const actor = req.authUser?.name ?? "Satışçı";
    const normalizedIncoming = incomingItems.map((item) => ({
      ...item,
      ...normalizeOrderCutAllowance({ ...item, cutAllowanceApplied: false, cutPieceCount: 0, cutAllowancePerPiece: 0 }),
      preparedQuantity: null,
      isExtraAddition: true,
      addedAt: now,
      addedBy: actor,
    }));
    const mergeSameProducts = body.mergeSameProducts !== false;
    const appendIntoList = (existingList, toAdd) => {
      const nextList = structuredClone(existingList || []);
      if (!mergeSameProducts) return [...nextList, ...structuredClone(toAdd)];
      for (const item of toAdd) {
        const identity = item.productId != null
          ? `id:${item.productId}`
          : `name:${String(item.productCode || "").trim().toLocaleUpperCase("tr")}|${String(item.productName || "").trim().toLocaleUpperCase("tr")}`;
        const unitKey = String(item.unit || "mt").trim().toLowerCase();
        const match = nextList.find((candidate) => {
          const candId = candidate.productId != null
            ? `id:${candidate.productId}`
            : `name:${String(candidate.productCode || "").trim().toLocaleUpperCase("tr")}|${String(candidate.productName || "").trim().toLocaleUpperCase("tr")}`;
          return candId === identity && String(candidate.unit || "mt").trim().toLowerCase() === unitKey && !candidate.cutAllowanceApplied;
        });
        if (!match) {
          nextList.push(structuredClone(item));
        } else {
          const sumQty = (Number(match.quantity) || 0) + (Number(item.quantity) || 0);
          match.quantity = sumQty > 0 ? Number(sumQty.toFixed(3)) : null;
          const sumRolls = (Number(match.orderedRollCount) || 0) + (Number(item.orderedRollCount) || 0);
          if (sumRolls > 0) match.orderedRollCount = sumRolls;
          match.isExtraAddition = true;
          match.addedAt = now;
          match.addedBy = actor;
        }
      }
      return nextList;
    };
    const addedLabels = normalizedIncoming.map((item) => `${item.productCode || ""} ${item.productName || ""}`.trim()).filter(Boolean).join(", ");
    if (order.status === "new") {
      order.items = appendIntoList(order.items, normalizedIncoming);
      order.originalItems = appendIntoList(order.originalItems || order.items, normalizedIncoming);
      order.hasExtraAdditions = true;
      order.lastExtraAdditionAt = now;
      const extraNote = String(body.note || "").trim();
      if (extraNote && !String(order.note || "").includes(extraNote)) {
        order.note = order.note ? `${order.note} · ${extraNote}` : extraNote;
      }
      const extraText = String(body.text || "").trim();
      if (extraText) {
        order.originalText = order.originalText ? `${order.originalText}\n${extraText}` : extraText;
      }
      order.updatedAt = now;
      order.audit ??= [];
      order.audit.push({ id: randomUUID(), action: "itemsAppended", newValue: `+${normalizedIncoming.length} ürün (${addedLabels})`, by: actor, userId: req.authUser?.id, at: now });
      if (order.approvalForm) {
        syncOrderApprovalFormOnItemsChange(db, order, {
          actor,
          userId: req.authUser?.id,
          now,
          reason: `Ek ürün eklendi: ${addedLabels}`,
          submitForApproval: body.submitRevisedForm !== false,
        });
      }
    } else {
      const child = createChangeCardInNew(db, order, {
        items: normalizedIncoming,
        summary: `EK ÜRÜN: ${addedLabels}`,
        added: normalizedIncoming.map((item) => `${item.productCode || ""} ${item.productName || ""}`.trim()),
        reason: "Sonradan ek ürün eklendi",
        actor,
        userId: req.authUser?.id,
        now,
        isExtra: true,
      });
      order.audit ??= [];
      order.audit.push({ id: randomUUID(), action: "changeCardCreatedForExtra", newValue: `${child.number} · ${addedLabels}`, by: actor, userId: req.authUser?.id, at: now });
      if (order.approvalForm) {
        const activeForm = order.approvalForm.exportDocuments?.proforma || order.approvalForm;
        if (activeForm?.status === "approved") {
          syncOrderApprovalFormOnItemsChange(db, order, {
            actor,
            userId: req.authUser?.id,
            now,
            reason: `Ek ürün eklendi (${child.number}): ${addedLabels}`,
            submitForApproval: false,
          });
        }
      }
    }
    if (!order.isTest) {
      await notifyUsers(
        db,
        order,
        db.authUsers.filter((user) => orderWorkflowRole(user) === "warehouse" || hasPermission(user, "orders.prepare")),
        "order_edited",
        order.status === "new" ? "Mevcut siparişe EK ÜRÜN eklendi" : "Yeni sütuna EK ÜRÜN kartı düştü",
        `${actor} · ${order.number} · ${order.customerName} · Eklenen: ${addedLabels}`,
        req.authUser,
      );
    }
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "presence") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const body = await parseBody(req);
    touchOrderEditor(id, req.authUser, body.active !== false);
    return send(res, 200, { data: activeOrderEditors(id) });
  }

  if (req.method === "PATCH" && id && parts[2] === "test-mode") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (workflowRole !== "owner") return send(res, 403, { error: "Test modunu yalnız şirket sahibi değiştirebilir." });
    const body = await parseBody(req);
    const enabled = body.enabled === true;
    order.isTest = enabled;
    order.updatedAt = new Date().toISOString();
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: enabled ? "testModeEnabled" : "testModeDisabled", by: req.authUser?.name ?? "Sahib", userId: req.authUser?.id, at: order.updatedAt });
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PATCH" && id && parts[2] === "lock") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.lock")) return send(res, 403, { error: "Siparişi kilitleme yetkiniz yok." });
    const body = await parseBody(req);
    const locked = body.locked === true;
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Kullanıcı";
    if (locked) {
      order.lockedAt = now;
      order.lockedBy = actor;
      order.lockedByUserId = req.authUser?.id || "";
      order.lockReason = String(body.reason || "").trim().slice(0, 300);
    } else {
      delete order.lockedAt;
      delete order.lockedBy;
      delete order.lockedByUserId;
      delete order.lockReason;
    }
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: locked ? "orderLocked" : "orderUnlocked", newValue: locked ? order.lockReason : "", by: actor, userId: req.authUser?.id, at: now });
    if (!order.isTest) await notifyUsers(db, order, orderActivityRecipients(db, order), locked ? "order_locked" : "order_unlocked", locked ? "Sipariş kilitlendi" : "Sipariş kilidi açıldı", `${actor} tarafından · ${order.number} · ${order.customerName}${locked && order.lockReason ? ` · ${order.lockReason}` : ""}`, req.authUser);
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (id && !["GET", "HEAD"].includes(req.method)) {
    const lockedOrder = db.orderBoard.find((item) => String(item.id) === id);
    const readOnlyPreview = isReadOnlyApprovalPreview(req.method, parts[2], parts[3]);
    const lockExempt = readOnlyPreview || parts[2] === "lock" || parts[2] === "presence" || parts[2] === "append-items" || (parts[2] === "approval-form" && parts[3] === "presence");
    const allowSeparateMergedForm = Boolean(lockedOrder?.keepSeparateFormOnMerge && !lockedOrder?.mergeUndoneAt && parts[2] === "approval-form");
    if (lockedOrder?.archivedAt && parts[2] !== "unarchive" && !readOnlyPreview) return send(res, 409, { error: "Bu sipariş arşivde. İşlem yapmak için önce aktife alın." });
    if (lockedOrder?.lockedAt && !lockExempt) return send(res, 423, { error: `Bu sipariş ${lockedOrder.lockedBy || "bir kullanıcı"} tarafından kilitlendi. İşlem yapmak için önce kilidi açın.` });
    if ((lockedOrder?.mergedIntoOrderId || lockedOrder?.mergeUndoneAt) && !lockExempt && !allowSeparateMergedForm && !(req.method === "DELETE" && parts[3] === "revisions")) {
      return send(res, 409, { error: "Bu sipariş birleştirme geçmişindedir. İşlemi güncel siparişten yapın." });
    }
  }

  if ((req.method === "PATCH" && parts[2] === "loan-return") || (req.method === "POST" && parts[2] === "undo-merge")) {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const undoMerge = parts[2] === "undo-merge";
    if (workflowRole !== "owner" && !hasPermission(req.authUser, undoMerge ? "orders.merge_ready" : "orders.edit")) return send(res, 403, { error: "Bu işlem için yetkiniz yok." });
    const body = await parseBody(req);
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (!reason) return send(res, 400, { error: "Geri alma nedeni zorunludur." });
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Kullanıcı";
    let restored = [];
    try {
      if (undoMerge) restored = undoReadyMerge(db.orderBoard, order);
      else removeLoanReturn(order);
    } catch (error) { return send(res, error.status || 409, { error: error.message }); }
    if (undoMerge) {
      order.mergeUndoneAt = now;
      order.cancellationReason = `Birleştirme geri alındı: ${reason}`;
    }
    for (const target of [order, ...restored]) {
      target.updatedAt = now;
      target.audit ??= [];
      target.audit.push({ id: randomUUID(), action: undoMerge ? "readyMergeUndone" : "loanReturnRemoved", reason, by: actor, userId: req.authUser?.id, at: now });
      if (undoMerge) {
        target.history ??= [];
        target.history.push({ status: target.status, at: now, by: actor });
      }
    }
    if (!order.isTest) await notifyUsers(db, order, orderActivityRecipients(db, order), "order_edited", undoMerge ? "Sipariş birleştirmesi geri alındı" : "Borç iadesi kaldırıldı", `${actor} · ${order.number} · ${reason}`, req.authUser);
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "archive") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const isCreator = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.edit") && !hasPermission(req.authUser, "orders.delete") && !isCreator) {
      return send(res, 403, { error: "Bu siparişi arşivleme yetkiniz yok." });
    }
    if (!["new", "preparing", "ready"].includes(order.status)) return send(res, 409, { error: "Yalnız aktif siparişler arşivlenebilir." });
    const body = await parseBody(req);
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (!reason) return send(res, 400, { error: "Arşivleme nedeni zorunludur." });
    const now = new Date().toISOString();
    order.archivedAt = now;
    order.archivedBy = req.authUser?.name ?? "Kullanıcı";
    order.archiveReason = reason;
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "orderArchived", reason, by: order.archivedBy, userId: req.authUser?.id, at: now });
    orderEditorPresence.delete(String(id));
    if (!order.isTest) await notifyUsers(
      db,
      order,
      orderActivityRecipients(db, order),
      "order_archived",
      "Sipariş arşivlendi",
      `${order.archivedBy} tarafından arşivlendi · ${order.number} · ${order.customerName} · Sebep: ${reason}`,
      req.authUser,
    );
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "GET" && id && parts[2] === "defer-delivery-options") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!["new", "preparing", "ready"].includes(order.status)) return send(res, 409, { error: "Yalnız teslim edilmemiş aktif siparişler sonraki teslimata alınabilir." });
    const customerKey = normalizeSalesRepresentativeName(order.customerName || "");
    const orderProductIds = new Set((order.items || []).map((item) => Number(item.productId)).filter(Boolean));
    const orderProductCodes = new Set((order.items || []).map((item) => String(item.productCode || "").trim().toLocaleLowerCase("tr")).filter(Boolean));
    const waitingOptions = (db.deliveryWaiting || []).flatMap((waiting) => {
      if (normalizeSalesRepresentativeName(waiting.customerName || "") !== customerKey) return [];
      const summary = deliveryWaitingSummary(waiting);
      if (summary.status === "completed") return [];
      const groups = new Map();
      for (const item of summary.items || []) {
        const groupId = String(item.sourceGroupId || "invoice");
        const group = groups.get(groupId) || { id: groupId, label: item.sourceGroupLabel || waiting.number, range: item.sourceGroupRange || "", items: [] };
        group.items.push(item);
        groups.set(groupId, group);
      }
      return [...groups.values()]
        .filter((group) => group.items.some((item) => orderProductIds.has(Number(item.productId)) || orderProductCodes.has(String(item.productCode || "").trim().toLocaleLowerCase("tr"))))
        .filter((group) => group.items.some((item) => numberValue(item.remainingQuantity) > 0.000001 || numberValue(item.remainingRollCount) > 0))
        .map((group) => ({
          id: `waiting:${waiting.id}:${group.id}`,
          sourceKind: "waiting",
          number: String(group.label || waiting.number),
          date: String(group.range || waiting.createdAt || ""),
          total: 0,
          currency: "",
          itemCount: group.items.length,
          deferred: true,
          completed: false,
          remainingQuantity: group.items.reduce((sum, item) => sum + numberValue(item.remainingQuantity), 0),
          waitingNumber: waiting.number,
        }));
    });
    const documentOptions = (db.documents || [])
      .filter((document) => document.type === "sale" && document.posted !== false && document.saleMode !== "export" && !document.exportMode)
      .filter((document) => normalizeSalesRepresentativeName(document.counterpartyName || "") === customerKey)
      .filter((document) => (document.lines || []).some((line) => orderProductIds.has(Number(line.productId)) || orderProductCodes.has(String(line.code || line.sku || "").trim().toLocaleLowerCase("tr"))))
      .map((document) => {
        const waiting = (db.deliveryWaiting || []).find((record) => String(record.sourceDocumentId || "") === String(document.id));
        const summary = waiting ? deliveryWaitingSummary(waiting) : null;
        return {
          id: `document:${document.id}`,
          sourceKind: "document",
          number: String(document.documentNumber || document.invoiceNumber || document.number || `Fatura ${String(document.id).slice(0, 8)}`),
          date: String(document.documentDate || document.createdAt || ""),
          total: Math.max(0, numberValue(document.total)),
          currency: String(document.currency || "TRY"),
          itemCount: Array.isArray(document.lines) ? document.lines.length : 0,
          deferred: document.deferStockUntilDelivery === true,
          completed: summary?.status === "completed",
          remainingQuantity: summary ? summary.items.reduce((sum, item) => sum + numberValue(item.remainingQuantity), 0) : (document.lines || []).reduce((sum, line) => sum + numberValue(line.qty), 0),
        };
      })
      .filter((option) => !option.completed)
      .filter((option) => !waitingOptions.some((waitingOption) => waitingOption.id.startsWith(`waiting:${(db.deliveryWaiting || []).find((record) => String(record.sourceDocumentId || "") === option.id.slice("document:".length))?.id || "__none__"}:`)));
    const options = [...waitingOptions, ...documentOptions].sort((left, right) => String(right.date).localeCompare(String(left.date)));
    if (!options.length) {
      const preparedQuantity = (order.items || []).reduce((sum, item) => sum + Math.max(0, numberValue(item.preparedQuantity ?? item.quantity)), 0);
      options.push({
        id: `order:${order.id}`,
        sourceKind: "order",
        number: order.approvalForm?.invoiceNumber || order.approvalForm?.number || order.number,
        date: String(order.readyAt || order.updatedAt || order.createdAt || ""),
        total: 0,
        currency: "",
        itemCount: (order.items || []).length,
        deferred: true,
        completed: false,
        remainingQuantity: preparedQuantity,
        waitingNumber: "Yeni teslimat bakiyesi",
      });
    }
    return send(res, 200, { data: options });
  }

  if (req.method === "POST" && id && parts[2] === "defer-delivery") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const isCreator = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.edit") && !isCreator) return send(res, 403, { error: "Bu siparişin teslimatını erteleme yetkiniz yok." });
    if (!["new", "preparing", "ready"].includes(order.status)) return send(res, 409, { error: "Yalnız teslim edilmemiş aktif siparişler sonraki teslimata alınabilir." });
    if ((db.orderStockMovements || []).some((movement) => String(movement.orderId) === String(order.id))) return send(res, 409, { error: "Stok hareketi oluşmuş sipariş sonraki teslimata alınamaz." });
    const body = await parseBody(req);
    const selectionId = String(body.documentId || "");
    const createFromOrder = selectionId === `order:${order.id}`;
    const waitingSelection = selectionId.startsWith("waiting:") ? selectionId.slice("waiting:".length) : "";
    const waitingSeparator = waitingSelection.indexOf(":");
    const waitingId = waitingSeparator >= 0 ? waitingSelection.slice(0, waitingSeparator) : waitingSelection;
    const waitingGroupId = waitingSeparator >= 0 ? waitingSelection.slice(waitingSeparator + 1) : "invoice";
    let waiting = waitingId ? (db.deliveryWaiting || []).find((record) => String(record.id) === waitingId) : null;
    const documentId = selectionId.startsWith("document:") ? selectionId.slice("document:".length) : selectionId;
    const document = waiting ? null : (db.documents || []).find((entry) => String(entry.id) === documentId);
    if (!waiting && !createFromOrder && (!document || document.type !== "sale" || document.saleMode === "export" || document.exportMode)) return send(res, 400, { error: "Geçerli bir satış faturası veya teslimat bakiyesi seçin." });
    const selectedCustomer = waiting?.customerName || document?.counterpartyName || (createFromOrder ? order.customerName : "");
    if (normalizeSalesRepresentativeName(selectedCustomer) !== normalizeSalesRepresentativeName(order.customerName || "")) return send(res, 409, { error: "Seçilen fatura farklı bir müşteriye ait." });
    const reason = String(body.reason || "Teslimat müşteri talebiyle daha sonra yapılacak").trim().slice(0, 500);
    if (!reason) return send(res, 400, { error: "Erteleme nedeni zorunludur." });
    if (document && document.deferStockUntilDelivery !== true) {
      reverseRegularSaleStock(db, document);
      document.deferStockUntilDelivery = true;
      document.stockDeliveryStatus = "waiting";
      delete document.stockDeliveredAt;
      delete document.stockDeliveredBy;
      document.updatedAt = new Date().toISOString();
      document.updatedBy = req.authUser?.name || "Kullanıcı";
      upsertDocumentJournal(db, document);
    }
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Kullanıcı";
    if (createFromOrder) {
      const sourceGroupLabel = order.approvalForm?.invoiceNumber || order.approvalForm?.number || order.number;
      const sourceGroupId = `order:${order.id}`;
      const isReadySource = order.status === "ready";
      const items = (order.items || []).map((item, index) => ({
        id: randomUUID(),
        productId: item.productId ?? null,
        productCode: item.productCode || "",
        productName: item.productName || "Ürün",
        // A new order has not been prepared yet. The deferred balance must
        // therefore always retain the ordered amount, not an empty prepared amount.
        // For an already-ready order, preserve the prepared meters and rolls.
        quantity: Math.max(0, numberValue(isReadySource ? (item.preparedQuantity ?? item.quantity) : item.quantity)),
        orderedRollCount: Math.max(0, Math.trunc(numberValue(isReadySource ? (item.preparedRollCount || item.orderedRollCount) : item.orderedRollCount))),
        ...(isReadySource ? {
          preparedQuantity: item.preparedQuantity ?? item.quantity ?? null,
          preparedRollCount: item.preparedRollCount ?? item.orderedRollCount ?? null,
        } : {}),
        lineIndex: index,
        sourceGroupId,
        sourceGroupLabel,
        sourceGroupRange: String(order.readyAt || order.updatedAt || order.createdAt || "").slice(0, 10),
      })).filter((item) => item.quantity > 0 || item.orderedRollCount > 0);
      if (!items.length) return send(res, 409, { error: "Teslimat bakiyesine aktarılacak sipariş ürünü bulunamadı." });
      waiting = {
        id: randomUUID(),
        number: `TB-${String(Date.now()).slice(-7)}`,
        sourceType: "opening_balance",
        customerName: order.customerName,
        note: String(order.note || "").trim(),
        items,
        releases: [],
        sourceOrderIds: [order.id],
        sourceOrderNumbers: [order.number],
        createdAt: now,
        createdBy: actor,
        createdByUserId: req.authUser?.id || null,
        updatedAt: now,
      };
      db.deliveryWaiting.unshift(waiting);
    }
    if (!waiting && document) waiting = syncDeferredDeliveryWaiting(db, document, actor);
    if (!waiting) return send(res, 409, { error: "Fatura teslimat bekleyenlere aktarılamadı." });
    const waitingSummaryItems = deliveryWaitingSummary(waiting).items;
    const selectedWaitingItems = createFromOrder ? waitingSummaryItems : waitingSummaryItems.filter((item) => String(item.sourceGroupId || "invoice") === waitingGroupId);
    if (waitingId && !(order.items || []).some((orderItem) => selectedWaitingItems.some((item) => Number(item.productId) === Number(orderItem.productId) || (item.productCode && String(item.productCode).toLocaleLowerCase("tr") === String(orderItem.productCode || "").toLocaleLowerCase("tr"))))) {
      return send(res, 409, { error: "Hazır siparişteki ürünler seçilen fatura grubuyla eşleşmiyor." });
    }
    const documentPolicy = String(body.documentPolicy || "per_release");
    if (documentPolicy === "existing_external") {
      const sourceGroupId = String(selectedWaitingItems[0]?.sourceGroupId || (createFromOrder ? `order:${order.id}` : "invoice"));
      const sourceLabel = String(selectedWaitingItems[0]?.sourceGroupLabel || (document?.documentNumber || document?.invoiceNumber || document?.number || order.number));
      waiting.externalDocuments ??= {};
      waiting.externalDocuments[sourceGroupId] = {
        sourceLabel,
        hasApprovalForm: body.externalApprovalFormPresent !== false,
        hasDespatch: body.externalDespatchPresent === true,
        approvalFormNumber: String(body.externalApprovalFormNumber || "").trim(),
        despatchNumber: String(body.externalDespatchNumber || "").trim(),
        markedAt: now,
        markedBy: actor,
        markedByUserId: req.authUser?.id || null,
      };
    }
    waiting.sourceOrderIds = [...new Set([...(waiting.sourceOrderIds || []), order.id])];
    waiting.sourceOrderNumbers = [...new Set([...(waiting.sourceOrderNumbers || []), order.number])];
    waiting.updatedAt = now;
    waiting.updatedBy = actor;
    order.archivedAt = now;
    order.archivedBy = actor;
    order.archiveReason = `Teslimat daha sonraya alındı · ${reason}`;
    order.deferredDeliveryWaitingId = waiting.id;
    if (document) order.deferredDeliveryDocumentId = document.id;
    order.updatedAt = now;
    order.audit ??= [];
    const selectedReference = document ? (document.documentNumber || document.invoiceNumber || document.number || document.id) : (selectedWaitingItems[0]?.sourceGroupLabel || waiting.number);
    order.audit.push({ id: randomUUID(), action: "orderDeliveryDeferred", newValue: `${waiting.number} · ${selectedReference}`, reason, by: actor, userId: req.authUser?.id, at: now });
    orderEditorPresence.delete(String(id));
    if (!order.isTest) await notifyUsers(db, order, orderActivityRecipients(db, order), "order_delivery_deferred", "Teslimat daha sonraya alındı", `${actor} tarafından · ${order.number} · ${order.customerName} · Sebep: ${reason}`, req.authUser);
    await writeDb(db);
    return send(res, 200, { data: { order: orderWithPresence(order, req.authUser), waiting: deliveryWaitingSummary(waiting) } });
  }

  if (req.method === "POST" && id && parts[2] === "unarchive") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.archivedAt) return send(res, 409, { error: "Sipariş arşivde değil." });
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const isCreator = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.edit") && !hasPermission(req.authUser, "orders.delete") && !isCreator) {
      return send(res, 403, { error: "Bu siparişi aktife alma yetkiniz yok." });
    }
    const now = new Date().toISOString();
    const restoredBy = req.authUser?.name ?? "Kullanıcı";
    const previousReason = String(order.archiveReason || "");
    delete order.archivedAt;
    delete order.archivedBy;
    delete order.archiveReason;
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "orderUnarchived", ...(previousReason ? { oldValue: previousReason } : {}), by: restoredBy, userId: req.authUser?.id, at: now });
    if (!order.isTest) await notifyUsers(
      db,
      order,
      orderActivityRecipients(db, order),
      "order_unarchived",
      "Sipariş aktife alındı",
      `${restoredBy} tarafından aktife alındı · ${order.number} · ${order.customerName}`,
      req.authUser,
    );
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "activity") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const body = await parseBody(req);
    const type = String(body.type || "");
    const activity = {
      order_editing_started: { permission: "orders.edit", title: "Sipariş düzenlenmeye başladı" },
      approval_form_preparing_started: { permission: "order_forms.edit", title: "Sipariş formu hazırlanmaya başladı" },
      approval_form_editing_started: { permission: "order_forms.edit", title: "Sipariş formu düzenlenmeye başladı" },
    }[type];
    if (!activity) return send(res, 400, { error: "Bildirim işlemi geçersiz." });
    if (workflowRole !== "owner" && !hasPermission(req.authUser, activity.permission) && !canManageAssignedExportForm(req.authUser, order)) {
      return send(res, 403, { error: "Bu işlemi başlatma yetkiniz yok." });
    }
    if (!order.isTest) await notifyUsers(db, order, orderActivityRecipients(db, order), type, activity.title, `${req.authUser?.name || "Bir kullanıcı"} tarafından · ${order.approvalForm?.number || order.number} · ${order.customerName}`, req.authUser);
    await writeDb(db);
    return send(res, 201, { data: { sent: true } });
  }

  if (req.method === "POST" && id && parts[2] === "attachments") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const body = await parseBody(req, 8_000_000);
    const kind = String(body.kind || "");
    const mayUpload = workflowRole === "owner" || hasPermission(req.authUser, "documents.create") || (kind === "deliveryProof" && canDeliver);
    if (!mayUpload) return send(res, 403, { error: "Sənəd yükləmək üçün icazəniz yoxdur." });
    const mimeType = String(body.mimeType || "").toLowerCase();
    const allowedKinds = new Set(["orderForm", "despatch", "deliveryProof"]);
    const extensions = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    if (!allowedKinds.has(kind) || !extensions[mimeType]) return send(res, 400, { error: "Yalnız PDF, JPG, PNG və WEBP yüklənə bilər." });
    const match = String(body.data || "").match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match || match[1].toLowerCase() !== mimeType) return send(res, 400, { error: "Fayl məlumatı düzgün deyil." });
    const file = Buffer.from(match[2], "base64");
    if (!file.length || file.length > 5_000_000) return send(res, 413, { error: "Fayl ən çox 5 MB ola bilər." });
    const attachmentId = randomUUID();
    const storageName = `${order.id}-${attachmentId}.${extensions[mimeType]}`;
    await mkdir(ORDER_UPLOAD_DIR, { recursive: true });
    await writeFile(join(ORDER_UPLOAD_DIR, storageName), file);
    const now = new Date().toISOString();
    const attachment = {
      id: attachmentId,
      kind,
      name: String(body.name || `${kind}.${extensions[mimeType]}`).replace(/[\r\n]/g, " ").slice(0, 180),
      mimeType,
      size: file.length,
      storageName,
      url: `/api/orders/attachments/${attachmentId}`,
      uploadedAt: now,
      uploadedBy: req.authUser?.name ?? "Əməkdaş",
      uploadedByUserId: req.authUser?.id,
    };
    order.attachments ??= [];
    order.attachments.push(attachment);
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "attachmentUploaded", newValue: `${kind}: ${attachment.name}`, by: attachment.uploadedBy, userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 201, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "presence") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const body = await parseBody(req);
    touchOrderEditor(`approval-form:${id}`, req.authUser, body.active !== false);
    return send(res, 200, { data: { active: true } });
  }

  if (req.method === "DELETE" && id && parts[2] === "approval-form" && parts[3] === "revisions" && parts[4]) {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm) return send(res, 409, { error: "Sipariş formu bulunamadı." });
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "order_forms.delete_revision")) {
      return send(res, 403, { error: "Eski sipariş formu sürümünü silme yetkiniz yok." });
    }
    const revisionId = String(parts[4]);
    const revisions = approvalFormRevisionList(order.approvalForm);
    const revision = revisions.find((item) => String(item.id) === revisionId);
    const syntheticCurrentMatch = !revision && revisionId.match(/^current-(domestic|proforma|commercial_invoice|packing_list)-(.+)$/);
    if (!revision && !syntheticCurrentMatch) return notFound(res);
    const docType = revision ? String(revision.documentType || "domestic") : syntheticCurrentMatch[1];
    const currentDoc = (order.approvalForm.documentType || "domestic") === docType
      ? order.approvalForm
      : order.approvalForm.exportDocuments?.[docType];
    const currentCreatedAt = currentDoc
      ? (currentDoc.updatedAt || currentDoc.approvedAt || currentDoc.rejectedAt || currentDoc.preparedAt || currentDoc.date)
      : "";
    const isDeletingCurrent = Boolean(syntheticCurrentMatch) || Boolean(
      currentDoc
      && revision
      && revision.status === currentDoc.status
      && revision.createdAt === currentCreatedAt,
    );
    const remainingRevisions = revision
      ? revisions.filter((item) => String(item.id) !== revisionId)
      : revisions;
    if (isDeletingCurrent) {
      const previousRevision = [...remainingRevisions]
        .reverse()
        .find((item) => String(item.documentType || "domestic") === docType && !item.sourceOrderId && item.form);
      if (!previousRevision?.form) {
        return send(res, 409, { error: "Geri yüklenecek önceki bir sürüm bulunamadığı için güncel sürüm silinemez." });
      }
      const restoredDoc = structuredClone(previousRevision.form);
      delete restoredDoc.revisions;
      delete restoredDoc.exportDocuments;
      if (docType === "domestic" && !order.approvalForm.exportDocuments) {
        order.approvalForm = { ...restoredDoc, revisions: remainingRevisions };
      } else {
        const nextExportDocs = order.approvalForm.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
          ? { ...order.approvalForm.exportDocuments }
          : {};
        if (docType !== "domestic") nextExportDocs[docType] = restoredDoc;
        if ((order.approvalForm.documentType || "domestic") === docType) {
          order.approvalForm = {
            ...restoredDoc,
            ...(Object.keys(nextExportDocs).length ? { exportDocuments: nextExportDocs } : {}),
            revisions: remainingRevisions,
          };
        } else {
          order.approvalForm.exportDocuments = nextExportDocs;
          order.approvalForm.revisions = remainingRevisions;
        }
      }
    } else {
      order.approvalForm.revisions = remainingRevisions;
    }
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "AriX";
    order.audit ??= [];
    order.audit.push({
      id: randomUUID(),
      action: "approvalFormRevisionDeleted",
      oldValue: `${docType}: ${revision?.form?.number || currentDoc?.number || "-"}`,
      ...(isDeletingCurrent ? { newValue: "Önceki sürüm geri yüklendi" } : {}),
      by: actor,
      userId: req.authUser?.id,
      at: now,
    });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "reject") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm) return send(res, 409, { error: "Reddedilecek sipariş formu bulunamadı." });
    let approvalRevisions = approvalFormRevisionList(order.approvalForm);
    const body = await parseBody(req);
    const documentType = ["proforma", "commercial_invoice", "packing_list"].includes(String(body.documentType))
      ? String(body.documentType)
      : String(order.approvalForm.documentType || "domestic");
    const exportDocuments = order.approvalForm.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
      ? { ...order.approvalForm.exportDocuments }
      : {};
    const targetForm = exportDocuments[documentType]
      || (order.approvalForm.documentType === documentType ? order.approvalForm : null);
    if (!targetForm) return send(res, 409, { error: "Reddedilecek belge bulunamadı." });
    approvalRevisions = appendApprovalFormRevision(approvalRevisions, targetForm, {
      at: targetForm.updatedAt || targetForm.approvedAt || targetForm.preparedAt,
      by: targetForm.updatedBy || targetForm.approvedBy || targetForm.preparedBy,
      reason: targetForm.approvalNote || "",
    });
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const assignedUserId = String(targetForm.salesRepresentativeUserId || "");
    const assignedName = normalizeSalesRepresentativeName(targetForm.salesRepresentative || "");
    const ownsOrder = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
    const isAssignedRepresentative = assignedUserId === actorId || Boolean(assignedName && actorName && assignedName === actorName);
    const canRejectOwnOrder = hasPermission(req.authUser, "orders.approve") && (ownsOrder || isAssignedRepresentative);
    const canManageExportForm = canManageAssignedExportForm(req.authUser, order, targetForm);
    const isApprovedForm = targetForm.status === "approved";
    const canRejectApproved = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.reject_approved") || canManageExportForm;
    const canRejectPending = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.approve") || canRejectOwnOrder || canManageExportForm;
    if (isApprovedForm ? !canRejectApproved : !canRejectPending) {
      return send(res, 403, { error: isApprovedForm ? "Onaylanmış sipariş formunu reddetme yetkiniz yok." : "Sipariş formunu reddetme yetkiniz yok." });
    }
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (!reason) return send(res, 400, { error: "Ret sebebi zorunludur." });
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Onaylayan";
    order.approvalForm = { ...targetForm, status: "rejected", rejectedAt: now, rejectedBy: actor, rejectionReason: reason, updatedAt: now, updatedBy: actor };
    delete order.approvalForm.approvedAt;
    delete order.approvalForm.approvedBy;
    // The rejected PDF is a distinct historical document. Never overwrite the
    // previously approved/draft archive path inherited from the target form.
    delete order.approvalForm.archive;
    if (documentType !== "domestic") {
      const { exportDocuments: _ignoredExportDocuments, ...documentSnapshot } = order.approvalForm;
      delete documentSnapshot.revisions;
      exportDocuments[documentType] = documentSnapshot;
      order.approvalForm.exportDocuments = exportDocuments;
    }
    order.approvalForm.revisions = appendApprovalFormRevision(approvalRevisions, order.approvalForm, { at: now, by: actor, reason });
    if (documentType === "proforma" && order.exportPackingRequired) {
      order.exportPackingRequired = false;
      delete order.exportPackingStatus;
      const allPrepared = (order.items || []).length > 0 && (order.items || []).every((item) => Number(item.preparedQuantity) > 0);
      if (order.status === "preparing" && allPrepared) {
        order.status = "ready";
        order.readyAt ||= now;
      }
      order.history ??= [];
      order.history.push({ status: order.status || "preparing", at: now, by: actor, reason: `Proforma reddedildiği için palet hazırlama modundan çıkıldı: ${reason}` });
    }
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "approvalFormRejected", newValue: reason, by: actor, userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    if (!order.isTest) {
      const preparerName = order.approvalForm.preparedBy || order.createdBy;
      const preparer = db.authUsers.find((user) => normalizeSalesRepresentativeName(user.name) === normalizeSalesRepresentativeName(preparerName));
      const recipients = [...new Map([...orderActivityRecipients(db, order), ...(preparer ? [preparer] : [])].map((user) => [String(user.id), user])).values()];
      await notifyUsers(db, order, recipients, "approval_rejected", "Sipariş formu reddedildi", `${actor} tarafından · ${order.approvalForm.number} · Sebep: ${reason}`, req.authUser);
    }
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "withdraw") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm) return send(res, 409, { error: "Sipariş formu bulunamadı." });
    const body = await parseBody(req);
    const documentType = ["proforma", "commercial_invoice", "packing_list"].includes(String(body.documentType))
      ? String(body.documentType)
      : String(order.approvalForm.documentType || "domestic");
    const exportDocuments = order.approvalForm.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
      ? { ...order.approvalForm.exportDocuments }
      : {};
    const targetForm = (String(order.approvalForm.documentType || "domestic") === documentType ? order.approvalForm : exportDocuments[documentType]);
    if (!targetForm) return send(res, 409, { error: "Belge bulunamadı." });
    if (targetForm.status === "approved") {
      return send(res, 400, { error: "Onaylanmış form geri çekilemez. Bunun yerine Reddet / İptal işlemini kullanın." });
    }
    if (!canWithdrawApproval(targetForm, req.authUser, workflowRole === "owner")) {
      return send(res, 403, { error: "Onay talebini yalnız formu hazırlayan kişi veya şirket sahibi geri çekebilir." });
    }
    const actor = req.authUser?.name || "Hazırlayan";
    const now = new Date().toISOString();
    targetForm.submittedForApproval = false;
    delete targetForm.submittedAt;
    delete targetForm.submittedBy;
    targetForm.updatedAt = now;
    targetForm.updatedBy = actor;
    if (documentType !== "domestic") {
      const { exportDocuments: _variants, revisions: _revisions, ...snapshot } = targetForm;
      exportDocuments[documentType] = snapshot;
      order.approvalForm.exportDocuments = exportDocuments;
    } else {
      order.approvalForm = targetForm;
    }
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "approvalFormWithdrawn", newValue: targetForm.number, by: actor, userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    if (!order.isTest) {
      const assignedUser = db.authUsers.find((user) => String(user.id) === targetForm.salesRepresentativeUserId) || db.authUsers.find((user) => normalizeSalesRepresentativeName(user.name) === targetForm.salesRepresentative);
      await addOrderNotification(db, { order, recipient: assignedUser, actor: req.authUser, type: "approval_withdrawn", title: "Sipariş formu geri çekildi", message: `${actor} formu düzenlemek üzere onay talebini geri çekti · ${targetForm.number} · ${order.customerName}` });
    }
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PUT" && id && parts[2] === "approval-form") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if ((order.mergedIntoOrderId && !order.keepSeparateFormOnMerge) || order.mergeUndoneAt) return send(res, 409, { error: "Bu form birleştirme geçmişine aittir. Güncel siparişten yeni form oluşturun." });
    if (order.isLoanReturn) return send(res, 409, { error: "Borç iadesi için sipariş onay formu oluşturulmaz." });
    if (order.inheritedApprovalForm) return send(res, 409, { error: `${order.inheritedApprovalForm.orderNumber} siparişinin toplam formu (${order.inheritedApprovalForm.formNumber}) bu teslimat için kullanılıyor; tekrar form oluşturulmaz.` });
    const body = await parseBody(req);
    let documentType = ["proforma", "commercial_invoice", "packing_list"].includes(String(body.documentType)) ? String(body.documentType) : "domestic";
    if (order.isExport && documentType === "domestic") documentType = "proforma";
    const approvalRoot = order.approvalForm || null;
    let approvalRevisions = approvalFormRevisionList(approvalRoot);
    const approvalDocuments = approvalRoot?.exportDocuments && typeof approvalRoot.exportDocuments === "object"
      ? { ...approvalRoot.exportDocuments }
      : {};
    const previousForm = approvalDocuments[documentType]
      || (approvalRoot?.documentType === documentType ? approvalRoot : null);
    if (body.status === "approved" && previousForm && workflowRole !== "owner" && !hasPermission(req.authUser, "order_forms.edit") && (hasPermission(req.authUser, "order_forms.approve") || hasPermission(req.authUser, "orders.approve"))) {
      const { approvalNote, expectedUpdatedAt } = body;
      for (const key of Object.keys(body)) delete body[key];
      Object.assign(body, structuredClone(previousForm), { documentType, status: "approved", approvalNote, expectedUpdatedAt });
    }
    if (documentType !== "domestic" && previousForm && body.expectedUpdatedAt !== previousForm.updatedAt) {
      return send(res, 409, { error: "Belge değişmiş veya eski bir ekran açık. Belgeyi kapatıp tekrar açın; mevcut kayıt değiştirilmedi." });
    }
    if (previousForm) approvalRevisions = appendApprovalFormRevision(approvalRevisions, previousForm, {
      at: previousForm.updatedAt || previousForm.rejectedAt || previousForm.approvedAt || previousForm.preparedAt,
      by: previousForm.updatedBy || previousForm.rejectedBy || previousForm.approvedBy || previousForm.preparedBy,
      reason: previousForm.rejectionReason || previousForm.approvalNote || "",
    });
    const canReviseExistingExportDocument = documentType !== "domestic" && Boolean(previousForm);
    const canPrepareExportPacking = body.status !== "approved" && order.exportPackingRequired && documentType === "packing_list" && (workflowRole === "owner" || workflowRole === "warehouse" || hasPermission(req.authUser, "orders.prepare"));
    const canApproveExistingForm = body.status === "approved" && Boolean(previousForm) && hasPermission(req.authUser, "order_forms.approve");
    const canAttemptOwnApproval = body.status === "approved" && Boolean(previousForm) && hasPermission(req.authUser, "orders.approve");
    if (!canSell && !canPrepareExportPacking && !canApproveExistingForm && !canAttemptOwnApproval && !(workflowRole === "sales" && previousForm?.status === "rejected")) return send(res, 403, { error: "Sifariş təsdiq formasını yalnız satış əməkdaşı hazırlaya bilər." });
    if (!["ready", "delivered"].includes(order.status) && !(order.status === "fulfilled" && order.keepSeparateFormOnMerge) && !order.isTest && !canReviseExistingExportDocument && !(order.exportPackingRequired && ["commercial_invoice", "packing_list"].includes(documentType))) {
      return send(res, 409, { error: "Təsdiq formu yalnız hazır sifariş üçün yaradıla bilər." });
    }
    const actor = req.authUser?.name ?? "Satış";
    const actorId = String(req.authUser?.id || "");
    const actorName = normalizeSalesRepresentativeName(actor);
    const assignedUserId = String(body.salesRepresentativeUserId || previousForm?.salesRepresentativeUserId || approvalRoot?.salesRepresentativeUserId || "").trim();
    const assignedName = normalizeSalesRepresentativeName(body.salesRepresentative || previousForm?.salesRepresentative || approvalRoot?.salesRepresentative || "");
    const ownsOrder = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
    const isAssignedRepresentative = assignedUserId === actorId || Boolean(assignedName && actorName && assignedName === actorName);
    const canManageExportForm = canManageAssignedExportForm(req.authUser, order, { documentType, salesRepresentativeUserId: assignedUserId, salesRepresentative: assignedName });
    const approvalNote = String(body.approvalNote || "").trim().slice(0, 500);
    const requiresProxyApprovalNote = body.status === "approved" && Boolean(assignedName) && !isAssignedRepresentative;
    if (requiresProxyApprovalNote && !approvalNote) return send(res, 400, { error: "Başka satış temsilcisi adına onay için not zorunludur." });
    const canApproveOwnOrder = body.status === "approved" && hasPermission(req.authUser, "orders.approve") && (ownsOrder || isAssignedRepresentative);
    const canEditRejectedOwn = previousForm?.status === "rejected" && workflowRole === "sales" && (ownsOrder || isAssignedRepresentative);
    if (workflowRole !== "owner" && !canPrepareExportPacking && !canApproveOwnOrder && !canEditRejectedOwn && !canManageExportForm && !hasPermission(req.authUser, body.status === "approved" ? "order_forms.approve" : "order_forms.edit")) {
      return send(res, 403, { error: body.status === "approved" ? "Sifariş formasını təsdiqləmək icazəniz yoxdur." : "Sifariş formasını dəyişmək icazəniz yoxdur." });
    }
    if (body.status === "approved" && workflowRole !== "owner") {
      if (!isAssignedRepresentative && !canApproveOwnOrder && !canManageExportForm && !canApproveExistingForm) return send(res, 403, { error: "Bu formanı yalnız siparişi oluşturan, təyin edilmiş satış nümayəndəsi və ya şirkət sahibi təsdiqləyə bilər." });
    }
    const sourceItems = Array.isArray(order.items) ? order.items : [];
    const lines = Array.isArray(body.lines) ? body.lines : [];
    const isExportDocument = documentType !== "domestic";
    const sourceIndexes = matchOrderFormItems(lines, sourceItems);
    const domesticSources = documentType === "domestic" ? sourceIndexes.map((index) => sourceItems[index]) : [];
    const matchedOrderItemCount = new Set(sourceIndexes.filter((index) => index >= 0)).size;
    const hasUnmatchedNonManualLine = lines.some((line, index) => sourceIndexes[index] < 0 && line?.manual !== true);
    if (matchedOrderItemCount !== sourceItems.length || hasUnmatchedNonManualLine) {
      return send(res, 400, { error: "Formdakı məhsul sayı sifarişlə uyğun gəlmir." });
    }
    const exportUnits = new Set(["M2", "M", "ROLL", "BOX", "PCS", "KG", "SET", "PALLET", "BAG", "CRATE", "BUNDLE", "BUCKET", "LT", "ML", "GR"]);
    const supportedCurrencies = new Set(["TRY", "USD", "EUR"]);
    const requestedCurrency = supportedCurrencies.has(String(body.currency)) ? String(body.currency) : "USD";
    const invalidLine = lines.some((line) => {
      const values = [Number(line.unitPrice), Number(line.discountRate), Number(line.vatRate), Number(line.width || 1.42)];
      const unit = exportUnits.has(String(line.unit)) ? String(line.unit) : "M2";
      const hasCurrencyOverride = String(line.currency || "").trim() !== "";
      const lineCurrency = hasCurrencyOverride && supportedCurrencies.has(String(line.currency)) ? String(line.currency) : requestedCurrency;
      const lineExchangeRate = lineCurrency === "TRY" ? 1 : Number(hasCurrencyOverride ? line.exchangeRate : body.exchangeRate);
      return !values.every(Number.isFinite) || values[0] < 0 || values[1] < 0 || values[1] > 100 || values[2] < 0 || values[2] > 100
        || (hasCurrencyOverride && !supportedCurrencies.has(String(line.currency))) || !Number.isFinite(lineExchangeRate) || lineExchangeRate <= 0
        || (unit === "M2" && values[3] <= 0) || (line.manual === true && (!String(line.productName || "").trim() || !(Number(line.quantity) > 0)));
    });
    if (invalidLine) return send(res, 400, { error: "Qiymət, endirim və KDV dəyərləri düzgün deyil." });
    const normalizedLines = lines.map((line, index) => {
      const source = isExportDocument ? sourceItems[sourceIndexes[index]] : domesticSources[index];
      const isCustomOrderSource = Boolean(source && isCustomUnitOrderItem(source));
      const manual = !source || line.manual === true || isCustomOrderSource;
      const unit = exportUnits.has(String(line.unit || source?.unit || "")) ? String(line.unit || source?.unit) : "M2";
      const innerQuantity = Math.max(0, Number(line.innerQuantity ?? line.unitsPerBox ?? source?.innerQuantity) || 0);
      const rawInnerUnit = String(line.innerUnit || source?.innerUnit || "").trim().toUpperCase();
      const innerUnit = exportUnits.has(rawInnerUnit)
        ? rawInnerUnit
        : (innerQuantity > 0 ? (unit === "BOX" ? "PCS" : (unit === "BUCKET" ? "KG" : undefined)) : undefined);
      const priceBasis = innerQuantity > 0 && (line.priceBasis === "CONTENT" || line.priceBasis === "PCS") ? "CONTENT" : (innerQuantity > 0 ? "PACKAGE" : undefined);
      const hasCurrencyOverride = String(line.currency || "").trim() !== "";
      const lineCurrency = hasCurrencyOverride && supportedCurrencies.has(String(line.currency)) ? String(line.currency) : undefined;
      const lineExchangeRate = lineCurrency === "TRY" ? 1 : Number(line.exchangeRate);
      return { ...(isCustomOrderSource ? { sourceItemRef: { index: sourceIndexes[index], code: source.productCode || "", name: source.productName || "" } } : {}), productId: (!source || isCustomOrderSource) ? null : (source.productId ?? null), productCode: String(isCustomOrderSource ? (line.productCode || "") : source ? (source.productCode || line.productCode || "") : (line.productCode || "")).trim().slice(0, 80), productName: String(isCustomOrderSource ? (line.productName || "") : source ? (source.productName || line.productName || "") : (line.productName || "")).trim().slice(0, 240), quantity: !source ? Number(line.quantity) : (Number(source.preparedQuantity ?? source.quantity ?? (isCustomOrderSource ? line.quantity : 0)) || 0), rollCount: Math.max(0, Math.trunc(Number(line.rollCount) || 0)) > 0 ? Math.max(0, Math.trunc(Number(line.rollCount) || 0)) : ((!source || isCustomOrderSource) ? (unit === "ROLL" ? (Number(source?.preparedQuantity ?? source?.quantity ?? line.quantity) || 0) : 0) : (Number(source.preparedRollCount) > 0 ? Number(source.preparedRollCount) : (Number(source.orderedRollCount) || 0))), width: Number(line.width || 1.42), unitPrice: Number(line.unitPrice), ...(lineCurrency ? { currency: lineCurrency, exchangeRate: lineExchangeRate, exchangeRateDate: /^\d{4}-\d{2}-\d{2}$/.test(String(line.exchangeRateDate || "")) ? String(line.exchangeRateDate) : undefined } : {}), discountRate: Number(line.discountRate), vatRate: Number(line.vatRate) || 0, unit, unitsPerBox: unit === "BOX" && innerQuantity > 0 ? innerQuantity : undefined, innerQuantity: innerQuantity > 0 ? innerQuantity : undefined, innerUnit, priceBasis, manual, packageCount: Math.max(0, Math.trunc(Number(line.packageCount) || 0)), netWeight: Math.max(0, Number(line.netWeight) || 0), grossWeight: Math.max(0, Number(line.grossWeight) || 0), hsCode: String(line.hsCode || ((!isCustomOrderSource && source) ? "392043100000" : "")).trim().slice(0, 40), countryOfOrigin: String(line.countryOfOrigin || body.countryOfOrigin || "").trim().slice(0, 160) };
    });
    const exchangeRate = isExportDocument ? 1 : Number(body.exchangeRate);
    const extraCharge = Number(body.extraCharge);
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0 || !Number.isFinite(extraCharge) || extraCharge < 0) return send(res, 400, { error: "Məzənnə və əlavə xərc düzgün deyil." });
    const now = new Date().toISOString();
    const overallDiscountRate = Math.min(100, Math.max(0, Number(body.overallDiscountRate) || 0));
    const previousArchive = previousForm?.archive;
    const currency = isExportDocument && requestedCurrency === "TRY" ? "USD" : requestedCurrency;
    const priceSource = body.priceSource === "ANTREPO_TRANSIT" ? "ANTREPO_TRANSIT" : "DEPO";
    const priceFactor = Number(body.priceFactor) === 0.5 ? 0.5 : 1;
    const isSubmittedForApproval = body.submitForApproval === true;
    const preservedFormDate = isSubmittedForApproval ? now.slice(0, 10) : (previousForm?.date || body.date || now.slice(0, 10));
    const nextDocumentNumber = isExportDocument
      ? exportApprovalDocumentNumber(documentType, order.number)
      : String(body.number || documentNumberFromSource("SOF", order.number)).trim().slice(0, 60);
    const nextForm = { exchangeRateDate: documentType === "domestic" && /^\d{4}-\d{2}-\d{2}$/.test(String(body.exchangeRateDate || "")) ? body.exchangeRateDate : undefined, number: nextDocumentNumber, documentType, proformaNumber: String(body.proformaNumber || documentNumberFromSource("PRF", order.number)).trim().slice(0, 60), invoiceNumber: String(body.invoiceNumber || "").trim().slice(0, 80), date: String(preservedFormDate).slice(0, 10), revisionDate: String(body.revisionDate || body.date || now.slice(0, 16)).slice(0, 16), salesRepresentative: normalizeSalesRepresentativeName(body.salesRepresentative).slice(0, 160), salesRepresentativeUserId: String(body.salesRepresentativeUserId || "").trim().slice(0, 160), currency, exchangeRate, priceSource, priceFactor, vatIncluded: body.vatIncluded === true, lines: normalizedLines, overallDiscountRate, extraCharge, extraChargeLabel: String(body.extraChargeLabel || "Əlavə xərc").trim().slice(0, 100), paymentTerms: String(body.paymentTerms || "").trim().slice(0, 1000), deliveryTerms: String(body.deliveryTerms || "").trim().slice(0, 1000), note: String(body.note || "").trim().slice(0, 2000), customerName: String(body.customerName || order.customerName).trim().slice(0, 200), customerContact: String(body.customerContact || "").trim().slice(0, 160), customerAddress: String(body.customerAddress || "").trim().slice(0, 500), customerPhone: String(body.customerPhone || "").trim().slice(0, 80), customerEmail: String(body.customerEmail || "").trim().slice(0, 200), customerTaxOffice: String(body.customerTaxOffice || "").trim().slice(0, 120), customerTaxNumber: String(body.customerTaxNumber || "").trim().slice(0, 40), packageType: String(body.packageType || "").trim().slice(0, 160), productDescription: String(body.productDescription || "").trim().slice(0, 300), incoterm: String(body.incoterm || "").trim().slice(0, 200), shipmentPort: String(body.shipmentPort || "").trim().slice(0, 160), destination: String(body.destination || "").trim().slice(0, 300), countryOfOrigin: String(body.countryOfOrigin || "").trim().slice(0, 160), bankName: String(body.bankName || "").trim().slice(0, 200), swiftCode: String(body.swiftCode || "").trim().slice(0, 40), iban: String(body.iban || "").trim().slice(0, 80), buyerOrderNumber: String(body.buyerOrderNumber || "").trim().slice(0, 100), transportMode: String(body.transportMode || "ROAD").trim().slice(0, 40), vehicleContainerNumber: String(body.vehicleContainerNumber || "").trim().slice(0, 100), transportDocumentNumber: String(body.transportDocumentNumber || "").trim().slice(0, 100), loadingPlace: String(body.loadingPlace || "Istanbul / Türkiye").trim().slice(0, 160), marksAndNumbers: String(body.marksAndNumbers || "").trim().slice(0, 500), freightAmount: Math.max(0, Number(body.freightAmount) || 0), insuranceAmount: Math.max(0, Number(body.insuranceAmount) || 0), exporterDeclaration: String(body.exporterDeclaration || "").trim().slice(0, 1000), preparedAt: previousForm?.preparedAt || previousForm?.updatedAt || now, preparedBy: previousForm?.preparedBy || previousForm?.updatedBy || actor, preparedByUserId: previousForm ? previousForm.preparedByUserId : actorId, status: body.status === "approved" ? "approved" : "draft", submittedForApproval: isSubmittedForApproval ? true : (body.status === "approved" ? false : (body.submitForApproval === false ? false : Boolean(previousForm?.submittedForApproval))), submittedAt: isSubmittedForApproval ? now : previousForm?.submittedAt, submittedBy: isSubmittedForApproval ? actor : previousForm?.submittedBy, ...(body.status === "approved" ? { approvedAt: now, approvedBy: actor } : {}), updatedAt: now, updatedBy: actor, ...(previousArchive ? { archive: previousArchive } : {}) };
    delete nextForm.priceFactor;
    if (["commercial_invoice", "packing_list"].includes(documentType)) {
      nextForm.shipmentDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.shipmentDate || "")) ? String(body.shipmentDate) : nextForm.date;
      if (body.status === "approved" && !nextForm.invoiceNumber) return send(res, 400, { error: "Commercial Invoice ve Packing List için fatura numarası zorunludur." });
    }
    if (documentType === "packing_list") {
      const totalRolls = normalizedLines.reduce((sum, line) => sum + Math.max(0, Math.trunc(Number(line.rollCount) || 0)), 0);
      const palletCount = totalRolls > 0 ? Math.ceil(totalRolls / 16) : (normalizedLines.some((line) => line.manual) ? 1 : 0);
      const base = palletCount > 0 ? Math.floor(totalRolls / palletCount) : 0;
      const remainder = palletCount > 0 ? totalRolls % palletCount : 0;
      const automaticDistribution = Array.from({ length: palletCount }, (_, index) => base + (index < remainder ? 1 : 0));
      const submittedDistribution = Array.isArray(body.palletDistribution)
        ? body.palletDistribution.map((value) => Math.max(0, Math.trunc(Number(value) || 0)))
        : [];
      const palletDistribution = submittedDistribution.length ? submittedDistribution : automaticDistribution;
      const plannedRolls = palletDistribution.reduce((sum, value) => sum + value, 0);
      const allowSeventeenRollPallet = body.allowSeventeenRollPallet === true;
      if (body.status === "approved" && totalRolls > 0 && plannedRolls !== totalRolls) return send(res, 400, { error: `Palet planı ${plannedRolls} rulo, məhsullar isə ${totalRolls} rulo ehtiva edir.` });
      const palletDetails = Array.isArray(body.palletDetails) ? body.palletDetails.slice(0, palletDistribution.length).map((detail) => ({
        grossWeight: Math.max(0, Number(detail?.grossWeight) || 0),
        tareWeight: Math.max(0, Number(detail?.tareWeight) || 0),
        lengthCm: Math.max(0, Number(detail?.lengthCm) || 120),
        widthCm: Math.max(0, Number(detail?.widthCm) || 80),
        heightCm: Math.max(0, Number(detail?.heightCm) || 100),
      })) : [];
      const invalidPalletIndex = body.status === "approved" ? (palletDetails.length !== palletDistribution.length ? 0 : palletDetails.findIndex((detail) => detail.grossWeight <= 0 || detail.tareWeight > 60 || (detail.grossWeight > 0 && detail.tareWeight >= detail.grossWeight))) : -1;
      if (invalidPalletIndex >= 0) {
        const detail = palletDetails[invalidPalletIndex];
        if (!detail || detail.grossWeight <= 0) {
          return send(res, 400, { error: `Palet ${invalidPalletIndex + 1} üçün brüt çəki daxil edilməlidir.` });
        }
        if (detail.tareWeight > 60) {
          return send(res, 400, { error: `Palet ${invalidPalletIndex + 1} üçün dara çəkisi ən çox 60 kq ola bilər.` });
        }
        if (detail.tareWeight >= detail.grossWeight) {
          return send(res, 400, { error: `Palet ${invalidPalletIndex + 1} üçün dara çəkisi brüt çəkidən az olmalıdır.` });
        }
        return send(res, 400, { error: `Palet ${invalidPalletIndex + 1} məlumatları tam daxil edilməlidir.` });
      }
      nextForm.palletDistribution = palletDistribution;
      const palletAllocations = Array.isArray(body.palletAllocations) ? body.palletAllocations.slice(0, palletDistribution.length).map((entries) => Array.isArray(entries) ? entries.map((entry) => ({
        lineIndex: Math.trunc(Number(entry?.lineIndex)),
        rolls: Math.max(0, Math.trunc(Number(entry?.rolls) || 0)),
        quantity: Math.max(0, Number(entry?.quantity) || 0),
        ...(entry?.netWeight != null && !Number.isNaN(Number(entry?.netWeight)) && Number(entry?.netWeight) > 0 ? { netWeight: Number(entry?.netWeight) } : {}),
      })).filter((entry) => entry.lineIndex >= 0 && entry.lineIndex < normalizedLines.length && (entry.rolls > 0 || entry.quantity > 0)) : []) : [];
      if (palletAllocations.length) {
        if (body.status === "approved") {
          const allocatedByLine = normalizedLines.map((_, lineIndex) => palletAllocations.reduce((sum, entries) => sum + entries.filter((entry) => entry.lineIndex === lineIndex).reduce((lineSum, entry) => lineSum + entry.rolls, 0), 0));
          const invalidAllocation = normalizedLines.some((line, lineIndex) => allocatedByLine[lineIndex] !== Math.max(0, Math.trunc(Number(line.rollCount) || 0)));
          if (invalidAllocation) return send(res, 400, { error: "Paletlerdeki ürün rulo dağılımı siparişle uyuşmuyor." });
          const quantityMismatch = normalizedLines.some((line, lineIndex) => {
            const isRollUnit = String(line.unit) === "ROLL" || String(line.unit).toLowerCase() === "rulo";
            if (isRollUnit) return false;
            return Math.abs(palletAllocations.reduce((sum, entries) => sum + entries.filter((entry) => entry.lineIndex === lineIndex).reduce((lineSum, entry) => lineSum + entry.quantity, 0), 0) - Number(line.quantity || 0)) > 0.05;
          });
          if (quantityMismatch) return send(res, 400, { error: "Paletlerdeki ürün metre toplamı sipariş miktarıyla uyuşmuyor." });
        }
        normalizedLines.forEach((line, lineIndex) => {
          const isRollUnit = String(line.unit) === "ROLL" || String(line.unit).toLowerCase() === "rulo";
          if (isRollUnit) {
            const allocated = palletAllocations.reduce((sum, entries) => sum + entries.filter((entry) => entry.lineIndex === lineIndex).reduce((lineSum, entry) => lineSum + entry.quantity, 0), 0);
            if (allocated > 0) line.quantity = Number(allocated.toFixed(2));
          }
        });
        nextForm.palletAllocations = palletAllocations;
      }
      nextForm.allowSeventeenRollPallet = allowSeventeenRollPallet;
      nextForm.palletDetails = palletDetails;
    }
    // A credit is used only for the first persisted version of a document
    // type. Rejections, edits, re-submissions, previews, PDFs and printing
    // all operate on that same document and never consume another credit.
    // Test orders intentionally remain outside of commercial usage.
    if (!previousForm && !order.isTest) {
      const creditMonth = orderDocumentCreditMonth();
      const creditMeterKey = orderDocumentCreditMeterKey(db, req.authUser, creditMonth);
      const creditReservation = stateStore.reserveMeteredOnce(
        creditMeterKey,
        `${orderDocumentCreditCompanyKey(db, req.authUser)}:${order.id}:${documentType}`,
      );
      const billable = Math.max(0, creditReservation.count - ORDER_DOCUMENT_CREDITS.freePerMonth);
      nextForm.creditCharge = {
        month: creditMonth,
        index: creditReservation.count,
        free: creditReservation.count <= ORDER_DOCUMENT_CREDITS.freePerMonth,
        unitPriceTry: creditReservation.count > ORDER_DOCUMENT_CREDITS.freePerMonth ? ORDER_DOCUMENT_CREDITS.unitPriceTry : 0,
        amountTry: billable > 0 ? ORDER_DOCUMENT_CREDITS.unitPriceTry : 0,
        countedAt: now,
      };
    }
    if (previousForm?.documentType !== documentType) delete nextForm.archive;
    const approvalContent = (form) => {
      if (!form) return "";
      const content = { ...form };
      delete content.status;
      delete content.approvedAt;
      delete content.approvedBy;
      delete content.updatedAt;
      delete content.updatedBy;
      delete content.preparedAt;
      delete content.preparedBy;
      delete content.approvalNote;
      delete content.archive;
      delete content.revisions;
      delete content.exportDocuments;
      return JSON.stringify(content);
    };
    if (previousForm && approvalContent(previousForm) !== approvalContent(nextForm)) {
      delete nextForm.archive;
    }
    nextForm.approvalNote = body.status === "approved"
      ? (requiresProxyApprovalNote ? approvalNote : "")
      : String(previousForm?.approvalNote || "").slice(0, 500);
    if (body.status === "approved" && previousForm?.status === "approved" && approvalContent(previousForm) === approvalContent(nextForm)) {
      return send(res, 409, { error: "Bu sipariş formu zaten onaylandı. Yeniden onaylamak için önce formda bir değişiklik yapın." });
    }
    if (isExportDocument) {
      const { exportDocuments: _ignoredExportDocuments, ...documentSnapshot } = nextForm;
      delete documentSnapshot.revisions;
      approvalDocuments[documentType] = documentSnapshot;
      if ((documentType === "commercial_invoice" || documentType === "packing_list") && body.syncShipmentBuyer === true) {
        const siblingType = documentType === "commercial_invoice" ? "packing_list" : "commercial_invoice";
        const siblingDoc = approvalDocuments[siblingType];
        if (siblingDoc && typeof siblingDoc === "object") {
          const buyerChanged =
            String(siblingDoc.customerName || "") !== nextForm.customerName
            || String(siblingDoc.customerContact || "") !== nextForm.customerContact
            || String(siblingDoc.customerAddress || "") !== nextForm.customerAddress
            || String(siblingDoc.customerPhone || "") !== nextForm.customerPhone
            || String(siblingDoc.customerEmail || "") !== nextForm.customerEmail
            || String(siblingDoc.customerTaxOffice || "") !== nextForm.customerTaxOffice
            || String(siblingDoc.customerTaxNumber || "") !== nextForm.customerTaxNumber;
          approvalDocuments[siblingType] = {
            ...siblingDoc,
            customerName: nextForm.customerName,
            customerContact: nextForm.customerContact,
            customerAddress: nextForm.customerAddress,
            customerPhone: nextForm.customerPhone,
            customerEmail: nextForm.customerEmail,
            customerTaxOffice: nextForm.customerTaxOffice,
            customerTaxNumber: nextForm.customerTaxNumber,
            ...(buyerChanged ? { updatedAt: now, updatedBy: actor } : {}),
          };
          if (buyerChanged) delete approvalDocuments[siblingType].archive;
        }
      }
      order.approvalForm = { ...nextForm, exportDocuments: approvalDocuments };
    } else {
      order.approvalForm = nextForm;
    }
    order.approvalForm.revisions = appendApprovalFormRevision(approvalRevisions, order.approvalForm, {
      at: now,
      by: actor,
      reason: order.approvalForm.status === "approved" ? order.approvalForm.approvalNote : "",
    });
    if (order.approvalForm.status === "approved" && documentType === "proforma") {
      order.exportPackingRequired = true;
      order.exportPackingStatus = "pending";
      if (order.status !== "preparing") {
        order.status = "preparing";
        order.history ??= [];
        order.history.push({ status: "preparing", at: now, by: actor, reason: "Proforma onaylandı; Packing List için palet hazırlama görevi açıldı." });
      }
    } else if (documentType === "packing_list") {
      if (body.status === "approved") {
        order.exportPackingRequired = false;
        order.exportPackingStatus = "ready";
        if (order.status !== "ready") {
          order.status = "ready";
          order.readyAt = now;
          order.preparedBy = actor;
          order.history ??= [];
          order.history.push({ status: "ready", at: now, by: actor, reason: "Packing List ve palet hazırlığı tamamlandı." });
        }
      } else {
        order.exportPackingRequired = true;
        order.exportPackingStatus = "pending";
        if (order.status !== "preparing") {
          order.status = "preparing";
          order.history ??= [];
          order.history.push({ status: "preparing", at: now, by: actor, reason: "Packing List taslağı kaydedildi." });
        }
      }
    }
    const pushNotification = async ({ recipientUserId = "", recipientName = "", type, title, message }) => {
      const recipient = db.authUsers.find((user) => String(user.id) === String(recipientUserId)) || db.authUsers.find((user) => normalizeSalesRepresentativeName(user.name) === normalizeSalesRepresentativeName(recipientName));
      await addOrderNotification(db, { order, recipient, type, title, message, actor: req.authUser });
    };
    if (!order.isTest && order.approvalForm.status === "draft" && isSubmittedForApproval) {
      const assignedUser = db.authUsers.find((user) => String(user.id) === order.approvalForm.salesRepresentativeUserId) || db.authUsers.find((user) => normalizeSalesRepresentativeName(user.name) === order.approvalForm.salesRepresentative);
      const formEventType = "approval_requested";
      const formEventTitle = "Sipariş formu onaya gönderildi";
      await notifyUsers(db, order, orderActivityRecipients(db, order), formEventType, formEventTitle, `${actor} tarafından onaya gönderildi · ${order.approvalForm.number} · ${order.approvalForm.customerName}`, req.authUser);
      await pushNotification({ recipientUserId: assignedUser?.id || order.approvalForm.salesRepresentativeUserId, recipientName: assignedUser?.name || order.approvalForm.salesRepresentative, type: "approval_requested", title: "Sipariş formu onay bekliyor", message: `${actor} tarafından onaya gönderildi · ${order.approvalForm.number} · ${order.approvalForm.customerName}` });
      for (const ownerUser of db.authUsers.filter((user) => orderWorkflowRole(user) === "owner")) await pushNotification({ recipientUserId: ownerUser.id, recipientName: ownerUser.name, type: "approval_requested", title: "Sipariş formu onay bekliyor", message: `${actor} tarafından onaya gönderildi · ${order.approvalForm.number} · ${order.approvalForm.customerName}` });
    } else if (!order.isTest && order.approvalForm.status === "approved") {
      const preparerName = previousForm?.updatedBy || order.createdBy;
      const preparer = db.authUsers.find((user) => normalizeSalesRepresentativeName(user.name) === normalizeSalesRepresentativeName(preparerName));
      await pushNotification({ recipientUserId: preparer?.id || "", recipientName: preparer?.name || preparerName, type: "approval_completed", title: "Sipariş formu onaylandı", message: `${actor} tarafından onaylandı · ${order.approvalForm.number}${order.approvalForm.approvalNote ? ` · ${order.approvalForm.approvalNote}` : ""}` });
      if (documentType === "proforma") {
        await notifyUsers(db, order, db.authUsers.filter((user) => orderWorkflowRole(user) === "warehouse" || hasPermission(user, "orders.prepare")), "export_packing_requested", "Palet hazırlama bekliyor", `${actor} tarafından Proforma onaylandı · ${order.number} · ${order.customerName}`, req.authUser);
      }
    }
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: order.approvalForm.status === "approved" ? "approvalFormApproved" : (isSubmittedForApproval ? "approvalFormSubmitted" : "approvalFormDraftSaved"), newValue: order.approvalForm.number, ...(order.approvalForm.approvalNote ? { reason: order.approvalForm.approvalNote } : {}), by: actor, userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "archive") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.isLoanReturn) return send(res, 409, { error: "Borç iadesi için sipariş onay formu arşivlenmez." });
    if (!order.approvalForm) return send(res, 409, { error: "Arxivlənəcək sifariş forması tapılmadı." });
    const archiveIsApproved = order.approvalForm.status === "approved";
    const archiveActorId = String(req.authUser?.id || "");
    const archiveActorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
    const archiveOwnsOrder = String(order.createdByUserId || "") === archiveActorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === archiveActorName);
    const archiveAssignedId = String(order.approvalForm.salesRepresentativeUserId || "");
    const archiveAssignedName = normalizeSalesRepresentativeName(order.approvalForm.salesRepresentative || "");
    const archiveIsAssignedRepresentative = archiveAssignedId === archiveActorId || Boolean(archiveAssignedName && archiveAssignedName === archiveActorName);
    const mayArchiveOwnApproval = archiveIsApproved && hasPermission(req.authUser, "orders.approve") && (archiveOwnsOrder || archiveIsAssignedRepresentative);
    const mayPreparePackingArchive = !archiveIsApproved && order.exportPackingRequired && order.approvalForm.documentType === "packing_list" && (workflowRole === "warehouse" || hasPermission(req.authUser, "orders.prepare"));
    const mayArchive = workflowRole === "owner" || mayArchiveOwnApproval || mayPreparePackingArchive || canManageAssignedExportForm(req.authUser, order) || hasPermission(req.authUser, archiveIsApproved ? "order_forms.approve" : "order_forms.edit");
    if (!mayArchive) return send(res, 403, { error: "Sifariş təsdiq formasını arxivləmək üçün icazəniz yoxdur." });

    const archivedCustomerName = String(order.approvalForm.customerName || order.customerName).trim();
    const isExport = isExportApprovalDocument(order.approvalForm);
    const customer = isExport
      ? (findOrderCustomerByName(db.orderCustomers, order.customerName) || findOrderCustomerByName(db.orderCustomers, archivedCustomerName))
      : findOrderCustomerByName(db.orderCustomers, archivedCustomerName);
    const salesRepresentative = order.isTest
      ? "TEST"
      : (salesRepresentativeArchiveFolder(customer?.salesRepresentative || order.approvalForm?.salesRepresentative) || "GENEL");
    const customerFolderName = order.isTest
      ? safeWindowsPathSegment(archivedCustomerName)
      : safeWindowsPathSegment(isExport ? exportCustomerFolder(customer?.name || order.customerName || archivedCustomerName) : (customer?.folderName || customer?.name || archivedCustomerName));
    if ((!isExport && !salesRepresentative) || !customerFolderName) return send(res, 409, { error: "Müşterinin arşiv klasörü bilgileri tamamlanmalıdır." });

    const body = await parseBody(req, 8_000_000);
    if (!isExport && body.expectedUpdatedAt && String(body.expectedUpdatedAt) !== String(order.approvalForm.updatedAt || "")) {
      return send(res, 409, { error: "Form başka bir kullanıcı tarafından değiştirildi. Güncel formu açıp tekrar deneyin." });
    }
    let pdf, pdfFingerprint;
    try {
      if (isExport) {
        const document = selectExportDocument(order, body);
        if (document !== order.approvalForm) return send(res, 409, { error: "Başka bir belge açılmış. Kaydettiğiniz belgeyi tekrar açın." });
        ({ pdf, fingerprint: pdfFingerprint } = await authoritativeExportPdf(order, document, db));
      } else {
        pdf = await renderOrderApprovalPdf(body.html);
      }
    } catch (error) {
      return send(res, error.statusCode || 503, { error: `PDF yazdırıla bilmədi: ${error.message}` });
    }
    if (pdf.length > 10_000_000) return send(res, 413, { error: "PDF 10 MB-dan kiçik olmalıdır." });
    void saveCurrentOrderPdfCache(order, pdf);

    const now = new Date();
    const { year, month, display } = orderArchiveDateParts(now);
    const isShipmentDocument = ["commercial_invoice", "packing_list"].includes(order.approvalForm.documentType);
    const shipmentDate = /^\d{4}-\d{2}-\d{2}$/.test(String(order.approvalForm.shipmentDate || ""))
      ? new Date(`${order.approvalForm.shipmentDate}T12:00:00`)
      : now;
    const shipmentDateParts = orderArchiveDateParts(shipmentDate);
    const formNumber = safeWindowsPathSegment(
      isExport
        ? order.approvalForm.proformaNumber
        : order.approvalForm.number,
    );
    const customerName = safeWindowsPathSegment(archivedCustomerName);
    if (!formNumber || !customerName) return send(res, 400, { error: "Form nömrəsi və müştəri adı fayl adı üçün uyğun deyil." });
    const archiveBase = isExport ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT;
    const archiveRoot = resolve(archiveBase);
    const storedArchivePath = String(order.approvalForm.archive?.path || "").trim();
    const resolvedStoredArchivePath = storedArchivePath ? resolve(storedArchivePath) : "";
    const existingArchivePath = resolvedStoredArchivePath && pathIsWithin(archiveRoot, resolvedStoredArchivePath) ? storedArchivePath : "";
    const sourceFolder = order.approvalForm.priceSource === "ANTREPO_TRANSIT" ? "ANTREPO" : "DEPO";
    const exportDocumentFolder = order.approvalForm.documentType === "commercial_invoice" ? "COMMERCIAL INVOICE" : order.approvalForm.documentType === "packing_list" ? "PACKING LIST" : "PROFORMA";
    const countryFolder = safeWindowsPathSegment(customer?.country || "ÜLKE BELİRTİLMEDİ");
    const baseArchiveDirectory = existingArchivePath
      ? dirname(existingArchivePath)
      : isExport
        ? isShipmentDocument
          ? join(EXPORT_ARCHIVE_ROOT, countryFolder, customerFolderName, "SEVKİYAT", shipmentDateParts.display)
          : join(EXPORT_ARCHIVE_ROOT, countryFolder, customerFolderName, exportDocumentFolder, year, sourceFolder, month)
        : join(ORDER_ARCHIVE_ROOT, salesRepresentative, customerFolderName, year, month);
    const archiveDirectory = !existingArchivePath && order.approvalForm.status === "rejected"
      ? join(baseArchiveDirectory, "REDDEDİLENLER")
      : baseArchiveDirectory;
    const rejectedSuffix = order.approvalForm.status === "rejected"
      ? ` - REDDEDİLDİ - ${now.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).replaceAll(":", ".")}`
      : "";
    const filename = existingArchivePath
      ? String(order.approvalForm.archive?.filename || existingArchivePath.split(/[\\/]/).pop())
      : isExport
        ? `${customerName} - ${exportDocumentFolder} - ${isShipmentDocument ? shipmentDateParts.display : display}${isShipmentDocument ? ` - ${safeWindowsPathSegment(order.approvalForm.invoiceNumber)}` : ` - ${sourceFolder}`}${rejectedSuffix}.pdf`
        : `${formNumber} - ${customerName} - ${display} - Sipariş Formu${rejectedSuffix}.pdf`;
    const destination = existingArchivePath || join(archiveDirectory, filename);
    const temporary = join(archiveDirectory, `.${randomUUID()}.tmp`);
    const backup = join(archiveDirectory, `.${randomUUID()}.bak`);
    let replacingOwnArchive = false;

    try {
      await mkdir(archiveDirectory, { recursive: true });
      await readFile(destination);
      replacingOwnArchive = isExport || order.approvalForm.archive?.path === destination || filename.startsWith(`${formNumber} - `);
      if (!replacingOwnArchive) return send(res, 409, { error: `Bu PDF zaten arşivde mevcut: ${filename}` });
    } catch (error) {
      if (error?.code && error.code !== "ENOENT") {
        return send(res, 503, { error: `Arşiv klasörüne erişilemedi: ${error.message}` });
      }
    }

    try {
      await writeFile(temporary, pdf, { flag: "wx" });
      if (replacingOwnArchive) await rename(destination, backup);
      await rename(temporary, destination);
      if (replacingOwnArchive) await unlink(backup).catch(() => {});
    } catch (error) {
      await unlink(temporary).catch(() => {});
      if (replacingOwnArchive) {
        await rename(backup, destination).catch(() => {});
      }
      return send(res, 503, { error: `PDF arşive kaydedilemedi: ${error.message}` });
    }

    const archivedAt = now.toISOString();
    const relativePath = relative(resolve(archiveBase), resolve(destination)).split(/[\\/]+/).filter(Boolean).join("/");
    const windowsRoot = isExport ? "\\\\ERSARIF\\SharedFolder\\ErsaShare\\IHRACAT" : "\\\\ERSARIF\\SharedFolder\\ErsaShare\\YURT İÇİ";
    const windowsPath = `${windowsRoot}\\${relativePath.replaceAll("/", "\\")}`;
    order.approvalForm.archive = { ...(pdfFingerprint ? { pdfFingerprint, sourceUpdatedAt: order.approvalForm.updatedAt } : {}), path: destination, windowsPath, relativePath, filename, archivedAt, archivedBy: req.authUser?.name ?? "Satış", status: order.approvalForm.status };
    if (isExport) {
      const documentType = order.approvalForm.documentType;
      const exportDocuments = order.approvalForm.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
        ? { ...order.approvalForm.exportDocuments }
        : {};
      const { exportDocuments: _ignoredExportDocuments, ...documentSnapshot } = order.approvalForm;
      delete documentSnapshot.revisions;
      exportDocuments[documentType] = documentSnapshot;
      order.approvalForm.exportDocuments = exportDocuments;
    }
    updateLatestApprovalRevisionArchive(order.approvalForm);
    if (!order.isTest && archiveIsApproved) await notifyUsers(
      db,
      order,
      orderActivityRecipients(db, order),
      "approval_completed",
      "Sipariş formu onaylandı",
      `${req.authUser?.name || "Satış"} tarafından onaylandı · ${order.approvalForm.number}`,
      req.authUser,
    );
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: archiveIsApproved ? "approvalFormArchived" : order.approvalForm.status === "rejected" ? "approvalFormRejectedArchived" : "approvalFormDraftArchived", newValue: destination, by: req.authUser?.name ?? "Satış", userId: req.authUser?.id, at: archivedAt });
    order.updatedAt = archivedAt;
    await writeDb(db);
    return send(res, 201, { data: { path: windowsPath, filename, order: orderWithPresence(order, req.authUser) } });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "open-archive") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const archivePath = String(order.approvalForm?.archive?.path || "").trim();
    if (!archivePath) return send(res, 409, { error: "Açılacaq arxiv faylı tapılmadı." });
    const archiveRoot = resolve(isExportApprovalDocument(order.approvalForm) ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT);
    const resolvedArchivePath = resolve(archivePath);
    if (!pathIsWithin(archiveRoot, resolvedArchivePath)) {
      return send(res, 403, { error: "Arxiv yolu icazə verilən qovluğun xaricindədir." });
    }
    if (process.platform !== "win32") return send(res, 501, { error: "Qovluq açma yalnız Windows kompüterdə dəstəklənir." });
    try {
      const child = execFile("explorer.exe", ["/select,", resolvedArchivePath], { windowsHide: false });
      child.unref();
      return send(res, 200, { data: { path: archivePath } });
    } catch (error) {
      return send(res, 503, { error: `Arxiv qovluğu açıla bilmədi: ${error.message}` });
    }
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "backup-proforma") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm || order.isLoanReturn) return send(res, 404, { error: "Sipariş formu bulunamadı." });
    const proforma = order.approvalForm.exportDocuments?.proforma
      || (order.approvalForm.documentType === "proforma" ? order.approvalForm : null);
    if (!proforma) return send(res, 404, { error: "Proforma belgesi bulunamadı." });
    const canManageExportForm = canManageAssignedExportForm(req.authUser, order, proforma);
    const canEdit = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.edit") || canSell || canManageExportForm;
    if (!canEdit) return send(res, 403, { error: "Yedek Proforma oluşturma yetkiniz yok." });
    const body = await parseBody(req, 2_000_000);
    const backupLines = Array.isArray(body.backupLines) ? body.backupLines : [];
    const manualLines = Array.isArray(body.manualLines) ? body.manualLines : [];
    const manualUnits = new Set(["M", "ROLL", "BOX", "BUCKET", "PCS", "KG", "LT", "ML", "GR", "SET", "PALLET", "BAG", "CRATE", "BUNDLE"]);
    if (manualLines.length > 100 || manualLines.some((line) => {
      const quantity = Number(line?.quantity);
      const price = Number(line?.unitPrice);
      const innerQuantity = Number(line?.innerQuantity || 0);
      return !String(line?.productName || "").trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price < 0 || !manualUnits.has(line?.unit) || !Number.isFinite(innerQuantity) || innerQuantity < 0 || (innerQuantity > 0 && !manualUnits.has(line?.innerUnit));
    })) return send(res, 400, { error: "Manuel ürün adı, miktarı, fiyatı veya birimi geçersiz." });
    const normalizedManualLines = manualLines.map((line) => {
      const innerQuantity = Number(line.innerQuantity) || 0;
      return {
        productId: null, productCode: String(line.productCode || "").trim().slice(0, 80), productName: String(line.productName).trim().slice(0, 240),
        quantity: Number(line.quantity), rollCount: line.unit === "ROLL" ? Number(line.quantity) : 0, width: 1,
        unitPrice: Number(line.unitPrice), discountRate: 0, vatRate: 0, unit: line.unit, manual: true, backupManual: true,
        ...(innerQuantity > 0 ? { innerQuantity, innerUnit: line.innerUnit, priceBasis: line.priceBasis === "CONTENT" ? "CONTENT" : "PACKAGE", ...(line.unit === "BOX" ? { unitsPerBox: innerQuantity } : {}) } : {}),
        hsCode: String(line.hsCode || "").trim().slice(0, 40),
      };
    });
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Satış";
    const { exportDocuments: _ed, revisions: _rev, archive: _arch, ...baseSnapshot } = structuredClone(proforma);
    const backupSnapshot = {
      ...baseSnapshot,
      documentType: "proforma",
      status: "draft",
      updatedAt: now,
      updatedBy: actor,
      lines: [...(baseSnapshot.lines || []).map((line, index) => {
        const override = backupLines[index];
        const nextPrice = Number(override?.unitPrice);
        return Number.isFinite(nextPrice) && nextPrice >= 0 ? { ...line, unitPrice: nextPrice } : line;
      }), ...normalizedManualLines],
    };
    const revisionId = randomUUID();
    order.approvalForm.revisions ??= [];
    order.approvalForm.revisions.unshift({
      id: revisionId,
      documentType: "proforma",
      status: "draft",
      isBackup: true,
      createdAt: now,
      createdBy: actor,
      reason: "Yedek Proforma",
      form: backupSnapshot,
    });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 201, { data: { order: orderWithPresence(order, req.authUser), revisionId, updatedAt: now } });
  }

  if (req.method === "POST" && id && parts[2] === "approval-form" && parts[3] === "preview-pdf") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm || order.isLoanReturn) return send(res, 404, { error: "Sipariş formu bulunamadı." });
    const canViewAll = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.view_all");
    if (!canViewAll) {
      const actorId = String(req.authUser?.id || "");
      const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
      const assignedId = String(order.approvalForm.salesRepresentativeUserId || "");
      const assignedName = normalizeSalesRepresentativeName(order.approvalForm.salesRepresentative || "");
      const ownsOrder = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
      const mayView = assignedId ? assignedId === actorId : Boolean(assignedName && assignedName === actorName) || ownsOrder;
      if (!mayView) return send(res, 403, { error: "Bu sipariş formunu görme yetkiniz yok." });
    }
    const body = await parseBody(req, 8_000_000);
    let pdf;
    try {
      if (isExportApprovalDocument(order.approvalForm)) {
        const revisionMatch = body.revisionId
          ? (order.approvalForm.revisions || []).find((rev) => String(rev.id) === String(body.revisionId)
              && rev.form?.documentType === (body.documentType || "proforma"))
          : body.expectedUpdatedAt
            ? (order.approvalForm.revisions || []).find((rev) => rev.form?.documentType === (body.documentType || "proforma") && rev.form?.updatedAt === body.expectedUpdatedAt)
            : null;
        if (body.revisionId && !revisionMatch) {
          return send(res, 409, { error: "İstenen belge sürümü bulunamadı. Sürümler penceresini yenileyip tekrar açın." });
        }
        const selectedDoc = revisionMatch?.form || selectExportDocument(order, body);
        let targetDoc = selectedDoc;
        if (Array.isArray(body.backupLines) && selectedDoc?.documentType === "proforma") {
          targetDoc = structuredClone(selectedDoc);
          targetDoc.lines = (targetDoc.lines || []).map((line, index) => {
            const override = body.backupLines[index];
            const nextPrice = Number(override?.unitPrice);
            return Number.isFinite(nextPrice) && nextPrice >= 0 ? { ...line, unitPrice: nextPrice } : line;
          });
          targetDoc.updatedAt = `${targetDoc.updatedAt || ""}-backup-${Date.now()}`;
        }
        ({ pdf } = await authoritativeExportPdf(order, targetDoc, db));
      } else {
        pdf = await renderOrderApprovalPdf(body.html);
        if (!body.historical) void saveCurrentOrderPdfCache(order, pdf);
      }
    } catch (error) {
      return send(res, error.statusCode || 503, { error: `PDF oluşturulamadı: ${error.message}` });
    }
    res.writeHead(200, {
      "content-type": "application/pdf",
      "content-length": pdf.length,
      "cache-control": "no-store",
    });
    return res.end(pdf);
  }

  if (req.method === "GET" && id && parts[2] === "approval-form" && parts[3] === "pdf") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.approvalForm) return send(res, 404, { error: "Sipariş formu bulunamadı." });
    const canViewAll = workflowRole === "owner" || hasPermission(req.authUser, "order_forms.view_all");
    if (!canViewAll) {
      const actorId = String(req.authUser?.id || "");
      const actorName = normalizeSalesRepresentativeName(req.authUser?.name || "");
      const assignedId = String(order.approvalForm.salesRepresentativeUserId || "");
      const assignedName = normalizeSalesRepresentativeName(order.approvalForm.salesRepresentative || "");
      const ownsOrder = String(order.createdByUserId || "") === actorId || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === actorName);
      const mayView = assignedId ? assignedId === actorId : Boolean(assignedName && assignedName === actorName) || ownsOrder;
      if (!mayView) return send(res, 403, { error: "Bu sipariş formunun PDF dosyasını görme yetkiniz yok." });
    }
    if (isExportApprovalDocument(order.approvalForm)) {
      try {
        const document = selectExportDocument(order, {
          documentType: url.searchParams.get("documentType"),
          expectedUpdatedAt: url.searchParams.get("expectedUpdatedAt"),
        });
        const { pdf, fingerprint } = await authoritativeExportPdf(order, document, db);
        const filename = `${document.number}.pdf`;
        res.writeHead(200, { "content-type": "application/pdf", "content-length": pdf.length,
          "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(filename)}`,
          "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-arix-document-version": fingerprint });
        return res.end(pdf);
      } catch (error) { return send(res, error.statusCode || 503, { error: error.message }); }
    }
    const archivePath = String(order.approvalForm.archive?.path || "").trim();
    const archiveRoot = resolve(isExportApprovalDocument(order.approvalForm) ? EXPORT_ARCHIVE_ROOT : ORDER_ARCHIVE_ROOT);
    const resolvedArchivePath = archivePath ? resolve(archivePath) : "";
    if (resolvedArchivePath && !pathIsWithin(archiveRoot, resolvedArchivePath)) {
      return send(res, 403, { error: "Arşiv yolu izin verilen klasörün dışında." });
    }
    const filename = String(order.approvalForm.archive?.filename || `${order.approvalForm.number}.pdf`).replace(/[\r\n"]/g, " ");
    for (const candidatePath of [resolvedArchivePath, currentOrderPdfCachePath(order)].filter(Boolean)) {
      try {
        const pdf = await readFile(candidatePath);
        if (pdf.length > 5 && pdf.subarray(0, 5).toString("ascii") === "%PDF-") {
          res.writeHead(200, {
            "content-type": "application/pdf",
            "content-length": pdf.length,
            "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(filename)}`,
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          });
          return res.end(pdf);
        }
      } catch (error) {
        if (error?.code && error.code !== "ENOENT") {
          return send(res, 503, { error: `Arşiv PDF dosyası açılamadı: ${error.message}` });
        }
      }
    }
    return send(res, 404, { error: "Bu form için arşivlenmiş PDF bulunamadı." });
  }

  if (req.method === "POST" && id && parts[2] === "delivery-photo") {
    if (!canDeliver) return send(res, 403, { error: "Təhvil şəkli yükləmək üçün icazəniz yoxdur." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!["ready", "delivered"].includes(order.status)) return send(res, 409, { error: "Təhvil şəkli yalnız hazır və ya təhvil verilmiş sifarişə yüklənə bilər." });
    const body = await parseBody(req, 1_500_000);
    const match = String(body.data || "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return send(res, 400, { error: "Təhvil şəkli düzgün deyil." });
    const file = Buffer.from(match[2], "base64");
    if (!file.length || file.length > 700_000) return send(res, 413, { error: "Sıxılmış təhvil şəkli ən çox 700 KB ola bilər." });
    const extension = match[1] === "image/png" ? "png" : match[1] === "image/webp" ? "webp" : "jpg";
    const storageName = `${order.id}-delivery-${randomUUID()}.${extension}`;
    await mkdir(ORDER_UPLOAD_DIR, { recursive: true });
    await writeFile(join(ORDER_UPLOAD_DIR, storageName), file);
    const replacingExisting = Boolean(order.deliveryPhotoStorageName || order.deliveryPhoto);
    if (order.deliveryPhotoStorageName) await unlink(join(ORDER_UPLOAD_DIR, order.deliveryPhotoStorageName)).catch(() => {});
    const now = new Date().toISOString();
    order.deliveryPhoto = `/api/orders/delivery-photos/${order.id}`;
    order.deliveryPhotoStorageName = storageName;
    order.deliveryPhotoMimeType = match[1];
    order.deliveryPhotoUploadedAt = now;
    order.deliveryPhotoUploadedBy = req.authUser?.name ?? "Əməkdaş";
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: replacingExisting ? "deliveryPhotoReplaced" : "deliveryPhotoUploaded", by: order.deliveryPhotoUploadedBy, userId: req.authUser?.id, at: now });
    await writeDb(db);
    return send(res, 201, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "DELETE" && id && parts[2] === "delivery-photo") {
    if (!canDeliver) return send(res, 403, { error: "Teslim fotoğrafını silme yetkiniz yok." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!order.deliveryPhoto) return notFound(res);
    const body = await parseBody(req);
    const reason = String(body.reason || "").trim().slice(0, 300);
    if (!reason) return send(res, 400, { error: "Teslim fotoğrafını silme nedeni zorunludur." });
    if (order.deliveryPhotoStorageName) await unlink(join(ORDER_UPLOAD_DIR, order.deliveryPhotoStorageName)).catch(() => {});
    const now = new Date().toISOString();
    delete order.deliveryPhoto;
    delete order.deliveryPhotoStorageName;
    delete order.deliveryPhotoMimeType;
    delete order.deliveryPhotoUploadedAt;
    delete order.deliveryPhotoUploadedBy;
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "deliveryPhotoDeleted", oldValue: reason, by: req.authUser?.name ?? "Teslim eden", userId: req.authUser?.id, at: now });
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "DELETE" && id && parts[2] === "attachments" && parts[3]) {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const attachmentId = String(parts[3]);
    const attachment = (order.attachments || []).find((item) => String(item.id) === attachmentId);
    if (!attachment) return notFound(res);
    const mayDelete = workflowRole === "owner" || hasPermission(req.authUser, "documents.delete") || (attachment.kind === "deliveryProof" && canDeliver);
    if (!mayDelete) return send(res, 403, { error: "Bu dosyayı silme yetkiniz yok." });
    const body = await parseBody(req);
    const reason = String(body.reason || "").trim().slice(0, 300);
    if (attachment.kind === "deliveryProof" && !reason) return send(res, 400, { error: "Teslim kanıtını silme nedeni zorunludur." });
    const now = new Date().toISOString();
    attachment.deletedAt = now;
    attachment.deletedBy = req.authUser?.name ?? "Sahib";
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "attachmentDeleted", oldValue: `${attachment.kind}: ${attachment.name}${reason ? ` · ${reason}` : ""}`, by: attachment.deletedBy, userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PATCH" && id && parts[2] === "attachments" && parts[3]) {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "documents.delete")) return send(res, 403, { error: "Sənədi geri qaytarmaq icazəniz yoxdur." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const attachment = (order.attachments || []).find((item) => String(item.id) === String(parts[3]));
    if (!attachment) return notFound(res);
    const now = new Date().toISOString();
    delete attachment.deletedAt;
    delete attachment.deletedBy;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "attachmentRestored", newValue: `${attachment.kind}: ${attachment.name}`, by: req.authUser?.name ?? "Sahib", userId: req.authUser?.id, at: now });
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PATCH" && id && parts[2] === "prepared-correction") {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (!["ready", "delivered"].includes(order.status)) return send(res, 409, { error: "Doğrudan düzeltme yalnız hazır veya teslim edilmiş siparişlerde yapılabilir." });
    const activeForm = order.approvalForm?.exportDocuments?.proforma || order.approvalForm;
    const isFormUnapprovedOrRejected = !activeForm || activeForm.status === "rejected" || (activeForm.status === "draft" && !activeForm.submittedForApproval);
    const canCorrectReadyWhenFormEditable = order.status === "ready" && isFormUnapprovedOrRejected && (workflowRole === "owner" || hasPermission(req.authUser, "orders.edit") || hasPermission(req.authUser, "orders.prepare"));
    if (workflowRole !== "owner" && !canCorrectReadyWhenFormEditable) {
      return send(res, 403, { error: "Sipariş formu onaylıyken veya onay beklerken hazır ürün bilgisini yalnız şirket sahibi düzeltebilir. Önce sipariş formunu reddedin." });
    }
    const body = await parseBody(req);
    const correctionReason = String(body.reason || "").trim().slice(0, 300);
    if (!correctionReason) return send(res, 400, { error: "Düzenleme nedeni zorunludur." });
    const submittedItems = Array.isArray(body.items) ? body.items : [];
    if (submittedItems.length !== (order.items || []).length) return send(res, 400, { error: "Ürün satırları eksik veya fazla." });
    for (const [index, item] of (order.items || []).entries()) {
      const submitted = submittedItems[index] || {};
      const customItem = isCustomUnitOrderItem(item);
      if (!customItem && String(submitted.productId) !== String(item.productId)) return send(res, 400, { error: "Ürün sırası değiştirilemez." });
      if (!Number.isFinite(Number(submitted.preparedQuantity)) || Number(submitted.preparedQuantity) <= 0) return send(res, 400, { error: "Hazırlanan miktar sıfırdan büyük olmalıdır." });
      if (!customItem && (!Number.isInteger(Number(submitted.preparedRollCount)) || Number(submitted.preparedRollCount) <= 0)) return send(res, 400, { error: "Hazırlanan rulo sayısı en az 1 olmalıdır." });
    }
    const now = new Date().toISOString();
    const actor = req.authUser?.name ?? "Şirket sahibi";
    const changes = [];
    const nextItems = order.items.map((item, index) => {
      const submitted = submittedItems[index] || {};
      const customItem = isCustomUnitOrderItem(item);
      const preparedQuantity = Number(submitted.preparedQuantity);
      const preparedRollCount = customItem ? Math.max(0, Number(submitted.preparedRollCount) || 0) : Number(submitted.preparedRollCount);
      const normalized = {
        ...item,
        preparedQuantity,
        preparedRollCount,
        ...normalizeOrderCutAllowance({ ...item, ...submitted, preparedQuantity }),
      };
      const previousAllowance = Number(item.cutAllowanceMeters) || 0;
      const nextAllowance = Number(normalized.cutAllowanceMeters) || 0;
      if (Number(item.preparedQuantity) !== preparedQuantity) changes.push(`${item.productName}: ${Number(item.preparedQuantity) || 0} → ${preparedQuantity}`);
      if (!customItem && (Number(item.preparedRollCount) || 0) !== preparedRollCount) changes.push(`${item.productName}: ${Number(item.preparedRollCount) || 0} rulo → ${preparedRollCount} rulo`);
      if (!customItem && (previousAllowance !== nextAllowance || item.cutAllowanceApplied !== normalized.cutAllowanceApplied)) changes.push(`${item.productName}: kesim payı ${previousAllowance} mt → ${nextAllowance} mt`);
      return normalized;
    });
    const allowanceError = requiredCutAllowanceError(nextItems);
    if (allowanceError) return send(res, 400, { error: allowanceError });
    if (!changes.length) return send(res, 200, { data: orderWithPresence(order, req.authUser) });
    if (order.status === "delivered" && order.isLoanReturn) {
      const principalChanged = nextItems.some((item, index) =>
        Number(item.preparedQuantity) !== Number(order.items[index]?.preparedQuantity)
        || Number(item.preparedRollCount || 0) !== Number(order.items[index]?.preparedRollCount || 0));
      if (principalChanged) return send(res, 409, { error: "Teslim edilmiş borç iadesinde metre veya rulo doğrudan değiştirilemez; yalnız kesim payı düzeltilebilir." });
    }
    if (order.status === "delivered" && !order.isTest) {
      db.orderStockMovements ??= [];
      const usedMovementIds = new Set();
      nextItems.forEach((item, index) => {
        const previousItem = order.items[index] || {};
        const previousAllowance = normalizeOrderCutAllowance(previousItem);
        const nextAllowance = normalizeOrderCutAllowance(item);
        const movement = db.orderStockMovements.find((entry) => String(entry.id) === String(previousItem.stockMovementId || ""))
          || db.orderStockMovements.find((entry) => !usedMovementIds.has(entry.id) && String(entry.orderId) === String(order.id) && Number(entry.productId) === Number(item.productId));
        if (movement) usedMovementIds.add(movement.id);
        const previousStockQuantity = Number(movement?.stockQuantity ?? previousAllowance.stockConsumptionQuantity) || 0;
        const previousRollCount = Number(movement?.rollCount ?? previousItem.preparedRollCount) || 0;
        const stockDelta = Number((nextAllowance.stockConsumptionQuantity - previousStockQuantity).toFixed(3));
        const rollDelta = (Number(item.preparedRollCount) || 0) - previousRollCount;
        const product = db.orderCatalog.find((entry) => Number(entry.id) === Number(item.productId));
        if (product) {
          product.physicalQuantity = Number(((Number(product.physicalQuantity) || 0) - stockDelta).toFixed(3));
          product.rollCount = Math.max(0, (Number(product.rollCount) || 0) - rollDelta);
          product.stockUpdatedAt = now;
          product.stockUpdatedBy = actor;
        }
        if (movement) Object.assign(movement, {
          customerQuantity: Number(item.preparedQuantity) || 0,
          cutAllowanceQuantity: nextAllowance.cutAllowanceMeters,
          cutPieceCount: nextAllowance.cutPieceCount,
          cutAllowancePerPiece: nextAllowance.cutAllowancePerPiece,
          stockQuantity: nextAllowance.stockConsumptionQuantity,
          rollCount: Math.max(0, Number(item.preparedRollCount) || 0),
          correctedAt: now,
          correctedBy: actor,
          correctionReason,
        });
      });
    }
    order.items = nextItems;
    order.updatedAt = now;
    if (order.approvalForm && isFormUnapprovedOrRejected) {
      syncOrderApprovalFormOnItemsChange(db, order, {
        actor,
        userId: req.authUser?.id,
        now,
        reason: `Hazır ürün miktarı güncellendi: ${correctionReason}`,
        submitForApproval: false,
      });
    }
    order.audit ??= [];
    order.audit.push({
      id: randomUUID(), action: "preparedCorrection", oldValue: "", newValue: changes.join(" · "),
      reason: correctionReason,
      by: actor, userId: req.authUser?.id, at: now,
    });
    await notifyUsers(
      db,
      order,
      db.authUsers.filter((user) => user.active !== false),
      "order_ready_corrected",
      "Hazır ürün bilgisi düzeltildi",
      `${actor} tarafından düzeltildi · ${changes.join(" · ")} · Neden: ${correctionReason} · ${order.number} · ${order.customerName}`,
      req.authUser,
    );
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PATCH" && id && parts[2] === "draft") {
    if (!canPrepare) return send(res, 403, { error: "Hazırlama məlumatlarını yalnız anbar əməkdaşı dəyişə bilər." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.status !== "preparing") return send(res, 409, { error: "Metraj draftı yalnız hazırlanma mərhələsində dəyişdirilə bilər." });
    const body = await parseBody(req);
    if (Array.isArray(body.items)) {
      const draft = prepareDraftItems(order.items || [], body.items, isCustomUnitOrderItem, normalizeOrderCutAllowance);
      if (draft.error) return send(res, 400, { error: draft.error });
      const now = new Date().toISOString();
      const actor = req.authUser?.name ?? "Anbar";
      const previousItems = structuredClone(order.items);
      order.items = draft.items;
      order.draftUpdatedAt = now;
      order.draftUpdatedBy = actor;
      order.audit ??= [];
      order.audit.push({ id: randomUUID(), action: "draftSaved", oldValue: previousItems, newValue: structuredClone(draft.items), by: actor, userId: req.authUser?.id, at: now });
      await writeDb(db);
      return send(res, 200, { data: orderWithPresence(order, req.authUser) });
    }
    const changeReason = String(body.reason || "").trim().slice(0, 300);
    const itemIndex = Number(body.itemIndex);
    const item = order.items?.[itemIndex];
    if (!item || !Number.isInteger(itemIndex)) return send(res, 404, { error: "Məhsul sətri tapılmadı." });
    const content = preparationContentPatch(item, body, isCustomUnitOrderItem(item));
    if (content.error) return send(res, 400, { error: content.error });
    const contentProvided = body.innerUnit !== undefined || body.innerQuantity !== undefined;
    const quantityProvided = body.preparedQuantity !== undefined;
    const rollProvided = body.preparedRollCount !== undefined;
    const allowanceProvided = body.cutAllowanceApplied !== undefined || body.cutPieceCount !== undefined || body.cutAllowancePerPiece !== undefined;
    if (!quantityProvided && !rollProvided && !allowanceProvided && !contentProvided) return send(res, 400, { error: "Dəyişdiriləcək metraj, rulo və ya kesim payı göndərilməyib." });
    const preparedQuantity = quantityProvided ? Number(body.preparedQuantity) : (Number(item.preparedQuantity) || 0);
    const preparedRollCount = rollProvided ? Number(body.preparedRollCount) : (Number(item.preparedRollCount) || 0);
    if (quantityProvided && (!Number.isFinite(preparedQuantity) || preparedQuantity < 0)) return send(res, 400, { error: "Hazırlanan miktar negatif olamaz." });
    if (rollProvided && (!Number.isInteger(preparedRollCount) || preparedRollCount < 0)) return send(res, 400, { error: "Rulo sayı düzgün tam ədəd olmalıdır." });
    const previousValue = Number(item.preparedQuantity) || null;
    const previousRollCount = Number(item.preparedRollCount) || 0;
    const quantityChanged = quantityProvided && previousValue !== preparedQuantity;
    const rollChanged = rollProvided && previousRollCount !== preparedRollCount;
    const normalizedAllowance = allowanceProvided ? normalizeOrderCutAllowance({ ...item, ...body }) : null;
    const allowanceChanged = Boolean(normalizedAllowance) && (
      item.cutAllowanceApplied !== normalizedAllowance.cutAllowanceApplied ||
      Number(item.cutPieceCount || 0) !== Number(normalizedAllowance.cutPieceCount || 0) ||
      Number(item.cutAllowancePerPiece || 0) !== Number(normalizedAllowance.cutAllowancePerPiece || 0)
    );
    const now = new Date().toISOString();
    if (!quantityChanged && !rollChanged && !allowanceChanged && !content.changed) {
      touchOrderEditor(id, req.authUser, true);
      return send(res, 200, { data: orderWithPresence(order, req.authUser) });
    }
    const previousContent = { innerUnit: item.innerUnit, innerQuantity: item.innerQuantity };
    Object.assign(item, content.patch);
    if (quantityProvided) item.preparedQuantity = preparedQuantity;
    if (rollProvided) item.preparedRollCount = preparedRollCount;
    if (normalizedAllowance) Object.assign(item, normalizedAllowance);
    else if (quantityProvided) Object.assign(item, normalizeOrderCutAllowance(item));
    item.preparedBy = req.authUser?.name ?? "Anbar";
    item.preparedByUserId = req.authUser?.id;
    item.preparedAt = now;
    order.draftUpdatedAt = now;
    order.draftUpdatedBy = req.authUser?.name ?? "Anbar";
    order.audit ??= [];
    if (content.changed) order.audit.push({ id: randomUUID(), action: "preparedContent", itemIndex, productName: item.productName, oldValue: previousContent, newValue: content.patch, by: req.authUser?.name ?? "Anbar", userId: req.authUser?.id, at: now });
    if (quantityChanged) order.audit.push({
      id: randomUUID(), action: "preparedQuantity", itemIndex, productId: item.productId,
      productName: item.productName, oldValue: previousValue, newValue: preparedQuantity,
      reason: changeReason || "Hazırlanan metre miktarı güncellendi",
      by: req.authUser?.name ?? "Anbar", userId: req.authUser?.id, at: now,
    });
    if (rollChanged) order.audit.push({
      id: randomUUID(), action: "preparedRollCount", itemIndex, productId: item.productId,
      productName: item.productName, oldValue: previousRollCount, newValue: preparedRollCount,
      reason: changeReason || "Hazırlanan rulo sayısı güncellendi",
      by: req.authUser?.name ?? "Anbar", userId: req.authUser?.id, at: now,
    });
    if (allowanceChanged) order.audit.push({
      id: randomUUID(), action: "cutAllowance", itemIndex, productId: item.productId,
      productName: item.productName, newValue: item.cutAllowanceApplied ? item.cutAllowanceMeters : 0,
      reason: changeReason || "Kesim payı bilgisi güncellendi",
      by: req.authUser?.name ?? "Anbar", userId: req.authUser?.id, at: now,
    });
    touchOrderEditor(id, req.authUser, true);
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "POST" && id && parts[2] === "partial-ready") {
    if (!canPrepare) return send(res, 403, { error: "Hazır partiyanı yalnız anbar əməkdaşı yarada bilər." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.isDeferredDelivery) return send(res, 409, { error: "Bekleyen satış teslimatlarında hazırlanacak miktarı Teslimat Bekleyenler ekranından ayrı parti olarak aktarın." });
    if (order.status !== "preparing") return send(res, 409, { error: "Yalnız hazırlanmaqda olan sifarişdən hazır hissə yaradıla bilər." });
    const body = await parseBody(req);
    if (Array.isArray(body.items)) {
      if (body.items.length !== (order.items || []).length) return send(res, 400, { error: "Hazırlanan ürün satırları eksik veya fazla." });
      const submittedItems = [];
      for (const [index, item] of (order.items || []).entries()) {
        const submitted = body.items[index] || {};
        if (String(submitted.productId) !== String(item.productId)) return send(res, 400, { error: "Hazırlanan ürün sırası değiştirilemez." });
        const preparedQuantity = Number(submitted.preparedQuantity);
        const preparedRollCount = Math.max(0, Math.trunc(Number(submitted.preparedRollCount) || 0));
        if (!Number.isFinite(preparedQuantity) || preparedQuantity < 0) return send(res, 400, { error: "Hazırlanan metre geçerli olmalıdır." });
        const content = preparationContentPatch(item, submitted, isCustomUnitOrderItem(item));
        if (content.error) return send(res, 400, { error: content.error });
        const merged = {
          ...item,
          ...content.patch,
          preparedQuantity: preparedQuantity > 0 ? preparedQuantity : null,
          preparedRollCount,
          cutAllowanceApplied: submitted.cutAllowanceApplied === true,
          cutPieceCount: submitted.cutPieceCount,
          cutAllowancePerPiece: submitted.cutAllowancePerPiece,
        };
        submittedItems.push({ ...merged, ...normalizeOrderCutAllowance(merged) });
      }
      order.items = submittedItems;
    }
    const selected = (order.items || []).filter((item) => Number(item.preparedQuantity) > 0);
    if (!selected.length) return send(res, 400, { error: "Hazıra göndərmək üçün ən az bir faktiki metraj yazın." });
    const rollError = requiredPreparedRollError(selected);
    if (rollError) return send(res, 400, { error: rollError });
    const allowanceError = requiredCutAllowanceError(selected);
    if (allowanceError) return send(res, 400, { error: allowanceError });
    const now = new Date().toISOString();
    const actor = req.authUser?.name ?? "Anbar";
    const existingBatches = db.orderBoard.filter((item) => String(item.parentOrderId || "") === String(order.id)).length;
    if (!Array.isArray(order.partialOriginalItems) || !order.partialOriginalItems.length) {
      order.partialOriginalItems = structuredClone(order.items || []).map((item) => ({
        ...item,
        preparedQuantity: null,
        preparedRollCount: 0,
      }));
    }
    const partialReadyAudit = { id: randomUUID(), action: "partialReady", newValue: `${order.number}-H${existingBatches + 1}`, by: actor, userId: req.authUser?.id, at: now };
    const batch = {
      id: randomUUID(),
      number: `${order.number}-H${existingBatches + 1}`,
      parentOrderId: order.id,
      parentOrderNumber: order.number,
      customerName: order.customerName,
      note: order.note,
      businessDate: activeOrderDayKey(db),
      status: "ready",
      isTest: Boolean(order.isTest),
      isLoanReturn: Boolean(order.isLoanReturn),
      isExport: Boolean(order.isExport),
      items: selected.map((item) => ({
        ...item,
        quantity: Number(item.preparedQuantity),
        orderedRollCount: Math.max(0, Number(item.preparedRollCount) || 0),
        preparedQuantity: Number(item.preparedQuantity),
      })),
      originalItems: selected.map((item) => structuredClone(
        order.partialOriginalItems.find((original) => String(original.productId) === String(item.productId)) || item,
      )),
      ...(order.approvalForm ? { approvalForm: structuredClone(order.approvalForm) } : {}),
      createdBy: order.createdBy,
      createdByUserId: order.createdByUserId || null,
      preparedBy: actor,
      createdAt: order.createdAt || now,
      batchCreatedAt: now,
      updatedAt: now,
      readyAt: now,
      history: [...structuredClone(order.history || []), { status: "ready", at: now, by: actor }],
      audit: [...structuredClone(order.audit || []), partialReadyAudit, { id: randomUUID(), action: "partialReadyCreated", by: actor, userId: req.authUser?.id, at: now }],
    };
    order.items = (order.items || []).flatMap((item) => {
      const prepared = Number(item.preparedQuantity) || 0;
      if (prepared <= 0) return [item];
      const remaining = Number(item.quantity) - prepared;
      if (remaining <= 0.000001) return [];
      const remainingRollCount = Math.max(0, (Number(item.orderedRollCount) || 0) - (Number(item.preparedRollCount) || 0));
      const next = { ...item, quantity: remaining, orderedRollCount: remainingRollCount, preparedQuantity: null };
      delete next.preparedBy;
      delete next.preparedByUserId;
      delete next.preparedAt;
      delete next.preparedRollCount;
      return [next];
    });
    if (order.items.every((item) => !(Number(item.preparedQuantity) > 0) && !(Number(item.preparedRollCount) > 0))) {
      delete order.preparedBy;
    }
    if (!order.items.length) {
      order.status = "fulfilled";
      order.history ??= [];
      order.history.push({ status: "fulfilled", at: now, by: actor });
    }
    order.updatedAt = now;
    order.draftUpdatedAt = now;
    order.draftUpdatedBy = actor;
    order.audit ??= [];
    order.audit.push(partialReadyAudit);
    db.orderBoard.push(batch);
    await writeDb(db);
    return send(res, 200, { data: { order: orderWithPresence(order, req.authUser), batch: orderWithPresence(batch, req.authUser) } });
  }

  if (req.method === "POST" && id && parts[2] === "partial-delivery") {
    if (!canDeliver) return send(res, 403, { error: "Kısmi teslimat yapma yetkiniz yok." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.isDeferredDelivery) return send(res, 409, { error: "Bekleyen satış teslimatlarında gönderilecek miktarı Teslimat Bekleyenler ekranından ayrı parti olarak aktarın." });
    if (order.status !== "ready" || order.despatchReady !== true) return send(res, 409, { error: "Kısmi teslimat yalnız irsaliyesi hazır siparişte yapılabilir." });
    const body = await parseBody(req);
    const requested = Array.isArray(body.items) ? body.items : [];
    const selected = [];
    const remaining = [];
    for (const [index, item] of (order.items || []).entries()) {
      const request = requested.find((entry) => Number(entry.itemIndex) === index);
      const availableQuantity = Math.max(0, Number(item.preparedQuantity ?? item.quantity) || 0);
      const availableRolls = Math.max(0, Math.trunc(Number(item.preparedRollCount ?? item.orderedRollCount) || 0));
      const quantity = request ? Math.max(0, Number(request.quantity) || 0) : 0;
      const rollCount = request ? Math.max(0, Math.trunc(Number(request.rollCount) || 0)) : 0;
      if (quantity > availableQuantity + 0.000001 || rollCount > availableRolls) return send(res, 400, { error: `${item.productName}: teslim miktarı hazır miktarı aşamaz.` });
      if (quantity > 0 || rollCount > 0) selected.push({
        ...structuredClone(item), quantity: quantity > 0 ? quantity : null, orderedRollCount: rollCount > 0 ? rollCount : undefined,
        preparedQuantity: quantity > 0 ? quantity : null, preparedRollCount: rollCount > 0 ? rollCount : 0,
      });
      const quantityLeft = Number((availableQuantity - quantity).toFixed(3));
      const rollsLeft = Math.max(0, availableRolls - rollCount);
      if (quantityLeft > 0.000001 || rollsLeft > 0) remaining.push({
        ...item, quantity: quantityLeft > 0 ? quantityLeft : null, orderedRollCount: rollsLeft > 0 ? rollsLeft : undefined,
        preparedQuantity: quantityLeft > 0 ? quantityLeft : null, preparedRollCount: rollsLeft,
        cutAllowanceApplied: false, cutPieceCount: 0, cutAllowancePerPiece: 0, cutAllowanceMeters: 0,
        stockConsumptionQuantity: quantityLeft,
      });
    }
    if (!selected.length) return send(res, 400, { error: "Teslim edilecek en az bir ürün veya miktar seçin." });
    if (!remaining.length) return send(res, 400, { error: "Siparişin tamamı seçildi. Normal teslim işlemini kullanın." });
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Teslimat";
    const deliveryNumber = db.orderBoard.filter((item) => String(item.partialDeliverySourceId || "") === String(order.id)).length + 1;
    const auditEntry = { id: randomUUID(), action: "partialDeliveryCreated", newValue: `${order.number}-T${deliveryNumber}`, by: actor, userId: req.authUser?.id, at: now };
    const batch = {
      ...structuredClone(order), id: randomUUID(), number: `${order.number}-T${deliveryNumber}`,
      parentOrderId: order.parentOrderId || order.id, parentOrderNumber: order.parentOrderNumber || order.number,
      partialDeliverySourceId: order.id, isPartialDelivery: true, status: "ready", items: selected, createdAt: order.createdAt || now,
      batchCreatedAt: now, updatedAt: now, history: [...structuredClone(order.history || [])],
      audit: [...structuredClone(order.audit || []), auditEntry],
    };
    order.hasPartialDelivery = true;
    order.items = remaining;
    order.despatchReady = false;
    order.despatchNumber = "";
    order.withoutDespatch = false;
    delete order.despatchReadyAt;
    delete order.despatchReadyBy;
    order.attachments = (order.attachments || []).filter((attachment) => attachment.kind === "orderForm");
    delete order.deliveryPhoto;
    delete order.deliveryNote;
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push(auditEntry);
    db.orderBoard.push(batch);
    await writeDb(db);
    return send(res, 200, { data: { order: orderWithPresence(order, req.authUser), batch: orderWithPresence(batch, req.authUser) } });
  }

  if (req.method === "POST" && id && parts[2] === "split-ready") {
    const canSplitReady = workflowRole === "owner"
      || hasPermission(req.authUser, "orders.merge_ready")
      || hasPermission(req.authUser, "orders.edit")
      || hasPermission(req.authUser, "orders.create");
    if (!canSplitReady) return send(res, 403, { error: "Siparişi bölme yetkiniz yok." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.isDeferredDelivery) return send(res, 409, { error: "Bekleyen satış teslimatlarını Teslimat Bekleyenler ekranından ayırın." });
    if (order.status !== "ready" || order.lockedAt || order.archivedAt || order.mergedIntoOrderId) {
      return send(res, 409, { error: "Yalnız kilitsiz ve aktif Hazır aşamasındaki siparişler bölünebilir." });
    }
    const body = await parseBody(req);
    const requested = Array.isArray(body.items) ? body.items : [];
    const selected = [];
    const remaining = [];
    for (const [index, item] of (order.items || []).entries()) {
      const request = requested.find((entry) => Number(entry.itemIndex) === index);
      const availableQuantity = Math.max(0, Number(item.preparedQuantity ?? item.quantity) || 0);
      const availableRolls = Math.max(0, Math.trunc(Number(item.preparedRollCount ?? item.orderedRollCount) || 0));
      const quantity = request ? Math.max(0, Number(request.quantity) || 0) : 0;
      const rollCount = request ? Math.max(0, Math.trunc(Number(request.rollCount) || 0)) : 0;
      if (quantity > availableQuantity + 0.000001 || rollCount > availableRolls) {
        return send(res, 400, { error: `${item.productName}: ayrılan miktar mevcut miktarı aşamaz.` });
      }
      if (quantity > 0 || rollCount > 0) {
        selected.push({
          ...structuredClone(item),
          quantity: quantity > 0 ? quantity : null,
          orderedRollCount: rollCount > 0 ? rollCount : undefined,
          preparedQuantity: quantity > 0 ? quantity : null,
          preparedRollCount: rollCount > 0 ? rollCount : 0,
        });
      }
      const quantityLeft = Number((availableQuantity - quantity).toFixed(3));
      const rollsLeft = Math.max(0, availableRolls - rollCount);
      if (quantityLeft > 0.000001 || rollsLeft > 0) {
        remaining.push({
          ...structuredClone(item),
          quantity: quantityLeft > 0 ? quantityLeft : null,
          orderedRollCount: rollsLeft > 0 ? rollsLeft : undefined,
          preparedQuantity: quantityLeft > 0 ? quantityLeft : null,
          preparedRollCount: rollsLeft,
          cutAllowanceApplied: false,
          cutPieceCount: 0,
          cutAllowancePerPiece: 0,
          cutAllowanceMeters: 0,
          stockConsumptionQuantity: quantityLeft,
        });
      }
    }
    if (!selected.length) return send(res, 400, { error: "Yeni siparişe ayrılacak en az bir ürün veya miktar seçin." });
    if (!remaining.length) return send(res, 400, { error: "Siparişin tamamı seçildi. En az bir ürün veya miktar mevcut siparişte kalmalıdır." });
    const now = new Date().toISOString();
    const actor = req.authUser?.name || "Kullanıcı";
    const businessDate = activeOrderDayKey(db);
    const splitNumber = nextOrderNumber(db, businessDate);
    const splitAudit = { id: randomUUID(), action: "orderSplit", oldValue: order.number, newValue: splitNumber, by: actor, userId: req.authUser?.id, at: now };
    const splitOrder = {
      id: randomUUID(),
      number: splitNumber,
      customerName: order.customerName,
      note: order.note || "",
      businessDate,
      status: "ready",
      isTest: Boolean(order.isTest),
      isLoanReturn: Boolean(order.isLoanReturn),
      isExport: Boolean(order.isExport),
      splitFromOrderId: order.id,
      splitFromOrderNumber: order.number,
      items: selected,
      originalItems: structuredClone(selected),
      createdBy: order.createdBy,
      createdByUserId: order.createdByUserId || null,
      preparedBy: order.preparedBy || actor,
      createdAt: now,
      updatedAt: now,
      readyAt: order.readyAt || now,
      history: [{ status: "ready", at: now, by: actor, reason: `${order.number} siparişinden bölünerek oluşturuldu.` }],
      audit: [splitAudit],
    };
    order.items = remaining;
    order.originalItems = structuredClone(remaining);
    if (order.despatchReady) {
      order.despatchReady = false;
      order.despatchNumber = "";
      order.withoutDespatch = false;
      delete order.despatchReadyAt;
      delete order.despatchReadyBy;
    }
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push(splitAudit);
    db.orderBoard.unshift(splitOrder);
    await writeDb(db);
    return send(res, 201, { data: { order: orderWithPresence(order, req.authUser), splitOrder: orderWithPresence(splitOrder, req.authUser) } });
  }

  if (req.method === "POST" && parts[1] === "merge-ready") {
    const body = await parseBody(req);
    const orderIds = [...new Set((Array.isArray(body.orderIds) ? body.orderIds : []).map((value) => String(value || "")).filter(Boolean))];
    if (orderIds.length < 2) return send(res, 400, { error: "Birleştirmek için en az iki sipariş seçin." });
    const selected = orderIds.map((orderId) => db.orderBoard.find((item) => String(item.id) === orderId));
    if (selected.some((order) => !order)) return send(res, 404, { error: "Seçilen siparişlerden biri bulunamadı." });
    const targetStatus = selected[0]?.status;
    if (!["new", "ready"].includes(targetStatus)) return send(res, 409, { error: "Yalnız Yeni veya Hazır aşamasındaki siparişler birleştirilebilir." });
    if (selected.some((order) => order.status !== targetStatus)) return send(res, 409, { error: "Yalnız aynı aşamadaki siparişler birleştirilebilir." });
    const canMergeSelected = targetStatus === "new"
      ? (workflowRole === "owner" || hasPermission(req.authUser, "orders.merge_ready") || hasPermission(req.authUser, "orders.create") || hasPermission(req.authUser, "orders.edit"))
      : (workflowRole === "owner" || hasPermission(req.authUser, "orders.merge_ready"));
    if (!canMergeSelected) return send(res, 403, { error: "Siparişleri birleştirme yetkiniz yok." });
    if (selected.some((order) => order.archivedAt || order.mergedIntoOrderId || (targetStatus !== "new" && order.lockedAt))) return send(res, 409, { error: "Kilitli, arşivdeki veya daha önce birleştirilmiş kaynak sipariş seçilemez." });
    const formWarning = mergeFormWarning(selected);
    const formStrategy = String(body.formStrategy || "");
    if (formWarning && !["keep_separate", "combine_single"].includes(formStrategy)) return send(res, 409, { error: formWarning });
    const customerKey = normalizeSalesRepresentativeName(selected[0].customerName);
    if (selected.some((order) => normalizeSalesRepresentativeName(order.customerName) !== customerKey)) return send(res, 409, { error: "Yalnız aynı müşteriye ait siparişler birleştirilebilir." });
    for (const field of ["isTest", "isLoanReturn", "isExport"]) {
      if (selected.some((order) => Boolean(order[field]) !== Boolean(selected[0][field]))) return send(res, 409, { error: "Farklı işlem türündeki siparişler birleştirilemez." });
    }
    const hasDespatch = selected.some((order) => order.despatchReady);
    if (hasDespatch) {
      if (selected.some((order) => !order.despatchReady || order.withoutDespatch || !String(order.despatchNumber || "").trim())) {
        return send(res, 409, { error: "İrsaliyeli siparişler yalnız aynı irsaliye numarasına sahipse birleştirilebilir." });
      }
      const despatchKey = String(selected[0].despatchNumber).trim().toLocaleLowerCase("tr");
      if (selected.some((order) => String(order.despatchNumber).trim().toLocaleLowerCase("tr") !== despatchKey)) {
        return send(res, 409, { error: "Yalnız aynı irsaliye numarasına sahip siparişler birleştirilebilir." });
      }
    }
    const now = new Date().toISOString();
    const actor = req.authUser?.name ?? "Kullanıcı";
    const actorId = String(req.authUser?.id || "");
    const businessDate = activeOrderDayKey(db);
    const mergedOrderIds = [...new Set(selected.flatMap((order) => order.mergedOrderIds?.length ? order.mergedOrderIds : [order.id]))];
    const mergedOrderNumbers = [...new Set(selected.flatMap((order) => order.mergedOrderNumbers?.length ? order.mergedOrderNumbers : [order.number]))];
    const despatchSource = hasDespatch ? selected[0] : null;
    const keepSeparateForms = Boolean(formWarning && formStrategy === "keep_separate");
    const combineSingleForm = Boolean(formWarning && formStrategy === "combine_single");
    const mergeSameProducts = Boolean(body.mergeSameProducts);
    const combineSameOrderItems = (rawItems) => {
      const grouped = new Map();
      for (const item of rawItems) {
        const identity = item.productId != null
          ? `id:${item.productId}`
          : `name:${String(item.productCode || "").trim().toLocaleUpperCase("tr")}|${String(item.productName || "").trim().toLocaleUpperCase("tr")}`;
        const key = `${identity}|${String(item.unit || "mt").trim().toLowerCase()}|${item.cutAllowanceApplied ? "cut" : "std"}`;
        const existing = grouped.get(key);
        if (!existing) {
          grouped.set(key, structuredClone(item));
          continue;
        }
        const sumQty = (Number(existing.quantity) || 0) + (Number(item.quantity) || 0);
        existing.quantity = sumQty > 0 ? Number(sumQty.toFixed(3)) : null;
        const sumOrdRolls = (Number(existing.orderedRollCount) || 0) + (Number(item.orderedRollCount) || 0);
        if (sumOrdRolls > 0) existing.orderedRollCount = sumOrdRolls;
        const sumPrepQty = (Number(existing.preparedQuantity) || 0) + (Number(item.preparedQuantity) || 0);
        if (existing.preparedQuantity != null || item.preparedQuantity != null) {
          existing.preparedQuantity = Number(sumPrepQty.toFixed(3));
        }
        const sumPrepRolls = (Number(existing.preparedRollCount) || 0) + (Number(item.preparedRollCount) || 0);
        if (existing.preparedRollCount != null || item.preparedRollCount != null) {
          existing.preparedRollCount = sumPrepRolls;
        }
        if (existing.cutAllowanceApplied || item.cutAllowanceApplied) {
          existing.cutPieceCount = (Number(existing.cutPieceCount) || 0) + (Number(item.cutPieceCount) || 0);
          existing.cutAllowanceMeters = Number(((Number(existing.cutAllowanceMeters) || 0) + (Number(item.cutAllowanceMeters) || 0)).toFixed(3));
        }
        const notes = [...new Set([existing.lineNote, item.lineNote].map((n) => String(n || "").trim()).filter(Boolean))];
        if (notes.length) existing.lineNote = notes.join(" · ");
      }
      return [...grouped.values()];
    };
    const rawMergedItems = selected.flatMap((order) => structuredClone(order.items || []));
    const rawMergedOriginals = selected.flatMap((order) => structuredClone(order.originalItems || order.items || []));
    const lockedSource = targetStatus === "new" ? selected.find((order) => order.lockedAt) : null;
    const merged = {
      id: randomUUID(),
      number: nextOrderNumber(db, businessDate),
      customerName: selected[0].customerName,
      note: selected.map((order) => order.note).filter(Boolean).join(" · "),
      businessDate,
      status: targetStatus,
      isTest: Boolean(selected[0].isTest),
      isLoanReturn: Boolean(selected[0].isLoanReturn),
      isExport: Boolean(selected[0].isExport),
      ...(selected[0].deliveryMethod ? { deliveryMethod: structuredClone(selected[0].deliveryMethod) } : {}),
      ...(lockedSource ? {
        lockedAt: lockedSource.lockedAt,
        lockedBy: lockedSource.lockedBy || actor,
        lockedByUserId: lockedSource.lockedByUserId || actorId,
        lockReason: lockedSource.lockReason || "",
      } : {}),
      ...(keepSeparateForms ? { keepSeparateForms: true } : {}),
      items: mergeSameProducts ? combineSameOrderItems(rawMergedItems) : rawMergedItems,
      originalItems: mergeSameProducts ? combineSameOrderItems(rawMergedOriginals) : rawMergedOriginals,
      mergedOrderIds,
      mergedOrderNumbers,
      mergeSourceOrderIds: selected.map((order) => order.id),
      despatchReady: Boolean(despatchSource),
      despatchNumber: despatchSource?.despatchNumber || "",
      withoutDespatch: false,
      ...(despatchSource ? {
        despatchReadyAt: despatchSource.despatchReadyAt || now,
        despatchReadyBy: [...new Set(selected.map((order) => order.despatchReadyBy).filter(Boolean))].join(", ") || actor,
      } : {}),
      createdBy: actor,
      createdByUserId: req.authUser?.id ?? null,
      ...(targetStatus === "ready" ? { preparedBy: selected.map((order) => order.preparedBy).filter(Boolean).join(", ") || actor, readyAt: now } : {}),
      createdAt: now,
      updatedAt: now,
      history: [{ status: targetStatus, at: now, by: actor }],
      audit: [{ id: randomUUID(), action: targetStatus === "new" ? "newOrdersMerged" : "readyOrdersMerged", oldValue: selected.map((order) => order.number).join(", "), newValue: targetStatus === "new" ? "Yeni siparişler birleştirildi" : keepSeparateForms ? "Tek teslimat · Ayrı formlar korundu" : combineSingleForm ? "Tek teslimat · Tek formda birleştirildi" : "Tek teslimat", by: actor, userId: req.authUser?.id, at: now }],
    };

    if (combineSingleForm) {
      const customer = findOrderCustomerByName(db.orderCustomers, merged.customerName);
      const isExport = Boolean(merged.isExport || customer?.customerType === "foreign");
      const firstSourceWithForm = selected.find((source) => source.approvalForm);
      const templateForm = firstSourceWithForm?.approvalForm
        ? structuredClone(firstSourceWithForm.approvalForm.exportDocuments?.proforma || firstSourceWithForm.approvalForm)
        : null;
      const priceSource = templateForm?.priceSource === "ANTREPO_TRANSIT" ? "ANTREPO_TRANSIT" : "DEPO";
      const lookupCustomerPrice = (code) => {
        const key = String(code || "").trim().toLocaleUpperCase("tr");
        if (!key) return 0;
        const listPrice = Number(customer?.priceLists?.[priceSource]?.[key]);
        if (Number.isFinite(listPrice) && listPrice >= 0) return listPrice;
        const directPrice = Number(customer?.prices?.[key]);
        return Number.isFinite(directPrice) && directPrice >= 0 ? directPrice : 0;
      };
      const combinedLines = [];
      for (const source of selected) {
        const sourceItems = Array.isArray(source.items) ? source.items : [];
        const sourceForm = source.approvalForm?.exportDocuments?.proforma || source.approvalForm || null;
        const sourceFormLines = Array.isArray(sourceForm?.lines) ? sourceForm.lines : [];
        const lineToItemIdx = sourceFormLines.length ? matchOrderFormItems(sourceFormLines, sourceItems) : [];
        for (let idx = 0; idx < sourceItems.length; idx += 1) {
          const item = sourceItems[idx];
          const matchedLineIdx = lineToItemIdx.indexOf(idx);
          const matchedLine = matchedLineIdx >= 0 ? sourceFormLines[matchedLineIdx] : null;
          const isCustom = isCustomUnitOrderItem(item);
          const quantity = Number(item.preparedQuantity ?? item.quantity ?? item.orderedRollCount) || 0;
          const rollCount = isCustom && String(item.unit || "").toUpperCase() !== "ROLL" && String(item.unit || "").toLowerCase() !== "rulo"
            ? 0
            : (Number(item.preparedRollCount) > 0 ? Number(item.preparedRollCount) : (Number(item.orderedRollCount) || 0));
          const unitPrice = matchedLine && Number.isFinite(Number(matchedLine.unitPrice))
            ? Number(matchedLine.unitPrice)
            : (Number.isFinite(Number(item.quoteUnitPrice)) ? Number(item.quoteUnitPrice) : lookupCustomerPrice(item.productCode));
          const discountRate = matchedLine && Number.isFinite(Number(matchedLine.discountRate))
            ? Number(matchedLine.discountRate)
            : (Number.isFinite(Number(item.quoteDiscountRate)) ? Number(item.quoteDiscountRate) : 0);
          const vatRate = isExport
            ? 0
            : (matchedLine && Number.isFinite(Number(matchedLine.vatRate))
              ? Number(matchedLine.vatRate)
              : (Number.isFinite(Number(item.quoteVatRate)) ? Number(item.quoteVatRate) : 20));
          const unit = matchedLine?.unit || (isCustom ? String(item.unit || "PCS").toUpperCase() : "M2");
          const innerQuantity = Math.max(0, Number(matchedLine?.innerQuantity ?? matchedLine?.unitsPerBox ?? item.innerQuantity) || 0);
          const innerUnit = matchedLine?.innerUnit || (item.innerUnit ? String(item.innerUnit).toUpperCase() : (innerQuantity > 0 ? (unit === "BOX" ? "PCS" : (unit === "BUCKET" ? "KG" : undefined)) : undefined));
          combinedLines.push({
            productId: isCustom ? null : (item.productId ?? null),
            productCode: String(item.productCode || matchedLine?.productCode || "").trim().slice(0, 80),
            productName: String(item.productName || matchedLine?.productName || "").trim().slice(0, 240),
            quantity,
            rollCount,
            width: Number(matchedLine?.width || 1.42),
            unitPrice,
            discountRate,
            vatRate,
            unit,
            ...(unit === "BOX" && innerQuantity > 0 ? { unitsPerBox: innerQuantity } : {}),
            ...(innerQuantity > 0 ? { innerQuantity } : {}),
            ...(innerUnit ? { innerUnit } : {}),
            ...(matchedLine?.priceBasis ? { priceBasis: matchedLine.priceBasis } : (innerQuantity > 0 ? { priceBasis: "PACKAGE" } : {})),
            manual: Boolean(isCustom || matchedLine?.manual),
            packageCount: Math.max(0, Math.trunc(Number(matchedLine?.packageCount) || 0)),
            netWeight: Math.max(0, Number(matchedLine?.netWeight) || 0),
            grossWeight: Math.max(0, Number(matchedLine?.grossWeight) || 0),
            hsCode: String(matchedLine?.hsCode || (!isCustom ? "392043100000" : "")).trim().slice(0, 40),
            countryOfOrigin: String(matchedLine?.countryOfOrigin || templateForm?.countryOfOrigin || "CHINA").trim().slice(0, 160),
          });
        }
      }
      if (mergeSameProducts && combinedLines.length > 1) {
        const groupedLines = new Map();
        for (const line of combinedLines) {
          const identity = line.productId != null
            ? `id:${line.productId}`
            : `name:${String(line.productCode || "").trim().toLocaleUpperCase("tr")}|${String(line.productName || "").trim().toLocaleUpperCase("tr")}`;
          const key = `${identity}|${line.unit}|${line.unitPrice}|${line.discountRate}|${line.vatRate}`;
          const existing = groupedLines.get(key);
          if (!existing) {
            groupedLines.set(key, { ...line });
            continue;
          }
          existing.quantity = Number(((Number(existing.quantity) || 0) + (Number(line.quantity) || 0)).toFixed(3));
          existing.rollCount = (Number(existing.rollCount) || 0) + (Number(line.rollCount) || 0);
          existing.packageCount = (Number(existing.packageCount) || 0) + (Number(line.packageCount) || 0);
          existing.netWeight = Number(((Number(existing.netWeight) || 0) + (Number(line.netWeight) || 0)).toFixed(3));
          existing.grossWeight = Number(((Number(existing.grossWeight) || 0) + (Number(line.grossWeight) || 0)).toFixed(3));
        }
        combinedLines.splice(0, combinedLines.length, ...groupedLines.values());
      }
      const mergeRejectReason = `${merged.number} birleşik sipariş formunda birleştirildi`;
      for (const source of selected) {
        if (!source.approvalForm) continue;
        let revisions = approvalFormRevisionList(source.approvalForm);
        const rejectSnapshot = (target) => {
          revisions = appendApprovalFormRevision(revisions, target, {
            at: target.updatedAt || target.approvedAt || target.preparedAt || now,
            by: target.updatedBy || target.approvedBy || target.preparedBy || actor,
            reason: target.approvalNote || target.rejectionReason || "",
          });
          const next = {
            ...target,
            status: "rejected",
            submittedForApproval: false,
            rejectedAt: now,
            rejectedBy: actor,
            rejectionReason: mergeRejectReason,
            updatedAt: now,
            updatedBy: actor,
          };
          delete next.approvedAt;
          delete next.approvedBy;
          delete next.submittedAt;
          delete next.submittedBy;
          delete next.archive;
          return next;
        };
        if (source.approvalForm.exportDocuments && typeof source.approvalForm.exportDocuments === "object") {
          const nextExportDocs = {};
          for (const [docType, docForm] of Object.entries(source.approvalForm.exportDocuments)) {
            if (!docForm || typeof docForm !== "object") continue;
            nextExportDocs[docType] = docForm.status === "rejected" ? docForm : rejectSnapshot(docForm);
          }
          const rootRejected = source.approvalForm.status === "rejected" ? { ...source.approvalForm } : rejectSnapshot(source.approvalForm);
          source.approvalForm = { ...rootRejected, exportDocuments: nextExportDocs };
        } else if (source.approvalForm.status !== "rejected") {
          source.approvalForm = rejectSnapshot(source.approvalForm);
        }
        source.approvalForm.revisions = appendApprovalFormRevision(revisions, source.approvalForm, {
          at: now,
          by: actor,
          reason: mergeRejectReason,
        });
        source.audit ??= [];
        source.audit.push({ id: randomUUID(), action: "approvalFormRejected", newValue: mergeRejectReason, by: actor, userId: req.authUser?.id, at: now });
      }
      const documentType = isExport ? "proforma" : "domestic";
      const nextDocumentNumber = isExport ? exportApprovalDocumentNumber(documentType, merged.number) : documentNumberFromSource("SOF", merged.number);
      const combinedForm = {
        ...(templateForm?.exchangeRateDate && documentType === "domestic" ? { exchangeRateDate: templateForm.exchangeRateDate } : {}),
        number: nextDocumentNumber,
        documentType,
        proformaNumber: documentNumberFromSource("PRF", merged.number),
        invoiceNumber: "",
        date: now.slice(0, 10),
        revisionDate: now.slice(0, 16),
        salesRepresentative: normalizeSalesRepresentativeName(templateForm?.salesRepresentative || customer?.salesRepresentative || actor).slice(0, 160),
        salesRepresentativeUserId: String(templateForm?.salesRepresentativeUserId || customer?.salesRepresentativeUserId || actorId).trim().slice(0, 160),
        currency: isExport && (!templateForm?.currency || templateForm.currency === "TRY") ? "USD" : (templateForm?.currency || "USD"),
        exchangeRate: isExport ? 1 : (Number(templateForm?.exchangeRate) > 0 ? Number(templateForm.exchangeRate) : 1),
        priceSource,
        vatIncluded: Boolean(templateForm?.vatIncluded),
        lines: combinedLines,
        overallDiscountRate: Math.min(100, Math.max(0, Number(templateForm?.overallDiscountRate) || 0)),
        extraCharge: Math.max(0, Number(templateForm?.extraCharge) || 0),
        extraChargeLabel: String(templateForm?.extraChargeLabel || "Nakliye / ek ücret").trim().slice(0, 100),
        paymentTerms: String(templateForm?.paymentTerms || "").trim().slice(0, 1000),
        deliveryTerms: String(templateForm?.deliveryTerms || "").trim().slice(0, 1000),
        note: String(merged.note || templateForm?.note || "").trim().slice(0, 2000),
        customerName: String(templateForm?.customerName || customer?.name || merged.customerName).trim().slice(0, 200),
        customerContact: String(templateForm?.customerContact || customer?.contact || "").trim().slice(0, 160),
        customerAddress: String(templateForm?.customerAddress || customer?.addressLine1 || customer?.address || "").trim().slice(0, 500),
        customerPhone: String(templateForm?.customerPhone || customer?.phone || "").trim().slice(0, 80),
        customerEmail: String(templateForm?.customerEmail || customer?.email || "").trim().slice(0, 200),
        customerTaxOffice: String(templateForm?.customerTaxOffice || "").trim().slice(0, 120),
        customerTaxNumber: String(templateForm?.customerTaxNumber || "").trim().slice(0, 40),
        packageType: String(templateForm?.packageType || "STANDARD EXPORT PACKAGING").trim().slice(0, 160),
        productDescription: String(templateForm?.productDescription || "PVC FOIL").trim().slice(0, 300),
        incoterm: String(templateForm?.incoterm || "FCA Istanbul, Türkiye - Incoterms® 2020").trim().slice(0, 200),
        shipmentPort: String(templateForm?.shipmentPort || "Istanbul / Türkiye").trim().slice(0, 160),
        destination: String(templateForm?.destination || customer?.address || "").trim().slice(0, 300),
        countryOfOrigin: String(templateForm?.countryOfOrigin || "CHINA").trim().slice(0, 160),
        bankName: String(templateForm?.bankName || "ALBARAKA TÜRK PARTICIPATION BANK").trim().slice(0, 200),
        swiftCode: String(templateForm?.swiftCode || "BTFHTRISXXX").trim().slice(0, 40),
        iban: String(templateForm?.iban || "TR56 0020 3000 0998 7324 0000 02").trim().slice(0, 80),
        buyerOrderNumber: String(templateForm?.buyerOrderNumber || "").trim().slice(0, 100),
        transportMode: String(templateForm?.transportMode || "ROAD").trim().slice(0, 40),
        vehicleContainerNumber: String(templateForm?.vehicleContainerNumber || "").trim().slice(0, 100),
        transportDocumentNumber: String(templateForm?.transportDocumentNumber || "").trim().slice(0, 100),
        loadingPlace: String(templateForm?.loadingPlace || "Istanbul / Türkiye").trim().slice(0, 160),
        marksAndNumbers: String(templateForm?.marksAndNumbers || "").trim().slice(0, 500),
        freightAmount: Math.max(0, Number(templateForm?.freightAmount) || 0),
        insuranceAmount: Math.max(0, Number(templateForm?.insuranceAmount) || 0),
        exporterDeclaration: String(templateForm?.exporterDeclaration || "We hereby certify that the information contained in this invoice is true and correct.").trim().slice(0, 1000),
        preparedAt: now,
        preparedBy: actor,
        preparedByUserId: actorId,
        status: "draft",
        submittedForApproval: false,
        updatedAt: now,
        updatedBy: actor,
      };
      if (isExport) {
        const { revisions: _revisions, ...docSnapshot } = combinedForm;
        merged.approvalForm = { ...combinedForm, exportDocuments: { proforma: docSnapshot } };
      } else {
        merged.approvalForm = combinedForm;
      }
      merged.approvalForm.revisions = appendApprovalFormRevision([], merged.approvalForm, {
        at: now,
        by: actor,
        reason: `${selected.map((order) => order.number).join(", ")} birleştirilerek oluşturuldu`,
      });
      merged.audit.push({ id: randomUUID(), action: "approvalFormDraftSaved", newValue: merged.approvalForm.number, by: actor, userId: req.authUser?.id, at: now });
    }

    for (const source of selected) {
      source.status = "fulfilled";
      source.mergedIntoOrderId = merged.id;
      source.mergedIntoOrderNumber = merged.number;
      if (keepSeparateForms) source.keepSeparateFormOnMerge = true;
      source.updatedAt = now;
      source.history ??= [];
      source.history.push({ status: "fulfilled", at: now, by: actor });
      source.audit ??= [];
      source.audit.push({ id: randomUUID(), action: "mergedIntoReadyOrder", newValue: merged.number, by: actor, userId: req.authUser?.id, at: now });
    }
    db.orderBoard.push(merged);
    if (!merged.isTest) {
      const recipients = [
        ...selected.flatMap((order) => orderActivityRecipients(db, order)),
        ...db.authUsers.filter((user) => hasPermission(user, "orders.deliver") || hasPermission(user, "orders.despatch")),
      ];
      await notifyUsers(
        db,
        merged,
        recipients,
        "ready_orders_merged",
        "Hazır siparişler birleştirildi",
        `${actor} tarafından birleştirildi · ${merged.customerName} · ${selected.map((order) => order.number).join(", ")} → ${merged.number}`,
        req.authUser,
      );
    }
    await writeDb(db);
    return send(res, 201, { data: orderWithPresence(merged, req.authUser) });
  }

  if (req.method === "PATCH" && id && parts[2] === "despatch") {
    if (workflowRole !== "owner" && !hasPermission(req.authUser, "orders.despatch")) return send(res, 403, { error: "İrsaliye məlumatını təsdiqləmək icazəniz yoxdur." });
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    if (order.inheritedDespatch) return send(res, 409, { error: `${order.inheritedDespatch.orderNumber} siparişinin irsaliyesi bu teslimat için kullanılıyor; tekrar irsaliye oluşturulmaz.` });
    if (order.status !== "ready") return send(res, 409, { error: "İrsaliye yalnız hazır sifariş partiyası üçün təsdiqlənə bilər." });
    const body = await parseBody(req);
    const ready = body.ready === true;
    const withoutDespatch = ready && body.withoutDespatch === true;
    const number = withoutDespatch ? "" : String(body.number ?? "").trim().slice(0, 80);
    const scope = body.scope === "partial" ? "partial" : "full";
    const despatchItems = scope === "partial" && Array.isArray(body.items)
      ? body.items.map((entry) => ({
          itemIndex: Math.trunc(Number(entry.itemIndex)),
          quantity: Math.max(0, Number(entry.quantity) || 0),
          rollCount: Math.max(0, Math.trunc(Number(entry.rollCount) || 0)),
        })).filter((entry) => Number.isInteger(entry.itemIndex) && entry.itemIndex >= 0 && entry.itemIndex < (order.items || []).length && (entry.quantity > 0 || entry.rollCount > 0))
      : [];
    if (ready && !withoutDespatch && !number) return send(res, 400, { error: "İrsaliye nömrəsi məcburidir." });
    if (ready && scope === "partial" && !despatchItems.length) return send(res, 400, { error: "İrsaliyeye bağlanacaq ən az bir məhsul və miqdar seçilməlidir." });
    const invalidDespatchItem = despatchItems.find((entry) => {
      const item = order.items[entry.itemIndex];
      const maxQuantity = Math.max(0, Number(item?.preparedQuantity ?? item?.quantity) || 0);
      const maxRolls = Math.max(0, Math.trunc(Number(item?.preparedRollCount ?? item?.orderedRollCount) || 0));
      return entry.quantity > maxQuantity + 0.000001 || entry.rollCount > maxRolls;
    });
    if (ready && invalidDespatchItem) return send(res, 400, { error: "İrsaliye miqdarı hazırlanmış miqdarı aşa bilməz." });
    const wasReady = order.despatchReady === true;
    const previousNumber = String(order.despatchNumber || "").trim();
    const wasWithoutDespatch = order.withoutDespatch === true;
    if (wasReady === ready && (!ready || (previousNumber === number && wasWithoutDespatch === withoutDespatch))) {
      return send(res, 200, { data: orderWithPresence(order, req.authUser) });
    }
    const now = new Date().toISOString();
    order.despatchReady = ready;
    order.despatchNumber = ready ? number : "";
    order.withoutDespatch = ready ? withoutDespatch : false;
    order.despatchReadyAt = ready ? now : null;
    order.despatchReadyBy = ready ? (req.authUser?.name ?? "Satış") : null;
    order.despatchScope = ready ? scope : undefined;
    order.despatchItems = ready && scope === "partial" ? despatchItems : [];
    order.updatedAt = now;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: ready ? "despatchReady" : "despatchRevoked", newValue: withoutDespatch ? "İrsaliyesiz teslim" : number, by: req.authUser?.name ?? "Satış", userId: req.authUser?.id, at: now });
    if (ready && !wasReady) {
      await notifyUsers(
        db,
        order,
        db.authUsers.filter((user) => hasPermission(user, "orders.deliver")),
        "despatch_ready",
        withoutDespatch ? "İrsaliyesiz teslim için hazır" : "İrsaliye hazırlandı · Teslim edilebilir",
        withoutDespatch
          ? `${req.authUser?.name || "Satış"} tarafından irsaliyesiz teslim onaylandı · ${order.number} · ${order.customerName}`
          : `${number} numaralı irsaliye ${req.authUser?.name || "Satış"} tarafından hazırlandı · ${order.number} · ${order.customerName}`,
        req.authUser,
      );
    }
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "PATCH" && id) {
    const order = db.orderBoard.find((item) => String(item.id) === id);
    if (!order) return notFound(res);
    const body = await parseBody(req);
    if (order.status === "preparing" && Array.isArray(body.items)) {
      for (const [index, submitted] of body.items.entries()) {
        const source = order.items?.[index];
        if (!source || !isCustomUnitOrderItem(source)) continue;
        const content = preparationContentPatch(source, submitted, true);
        if (content.error) return send(res, 400, { error: content.error });
        Object.assign(submitted, content.patch);
      }
    }
    const nextStatus = String(body.status ?? order.status);
    const previousStatus = order.status;
    const statusWasRolledBack = (previousStatus === "preparing" && nextStatus === "new")
      || (previousStatus === "ready" && nextStatus === "preparing");
    const rollbackReason = String(body.rollbackReason || "").trim().slice(0, 500);
    if (statusWasRolledBack && !rollbackReason) return send(res, 400, { error: "Geri gönderme nedeni zorunludur." });
    const cancellationReason = String(body.cancellationReason || "").trim().slice(0, 500);
    if (nextStatus === "cancelled" && !cancellationReason) return send(res, 400, { error: "İptal sebebi zorunludur." });
    const beforeEdit = structuredClone({ customerName: order.customerName, note: order.note, items: order.items || [] });
    const now = new Date().toISOString();
    const actor = req.authUser?.name ?? "Əməkdaş";
    const allowed = { new: ["preparing", "cancelled"], preparing: ["ready", "new", "cancelled"], ready: ["delivered", "preparing", "cancelled"], delivered: [], cancelled: ["new"] };
    const isOwner = normalizedRole(req.authUser?.role) === "sahib";
    const isCreator = String(order.createdByUserId || "") === String(req.authUser?.id || "") || (!order.createdByUserId && normalizeSalesRepresentativeName(order.createdBy || "") === normalizeSalesRepresentativeName(req.authUser?.name || ""));
    const canEditOrder = isOwner || hasPermission(req.authUser, "orders.edit");
    if (nextStatus !== order.status) {
      const isRollback = (order.status === "preparing" && nextStatus === "new")
        || (order.status === "ready" && nextStatus === "preparing");
      const canRollback = isOwner || hasPermission(req.authUser, "orders.rollback");
      const roleAllowed = (isRollback && canRollback)
        || (!isRollback && nextStatus === "preparing" && canPrepare)
        || (nextStatus === "ready" && canPrepare)
        || (!isRollback && nextStatus === "new" && canPrepare)
        || (nextStatus === "delivered" && canDeliver)
        || ((isOwner || hasPermission(req.authUser, "orders.delete") || isCreator) && nextStatus === "cancelled");
      if (!roleAllowed) return send(res, 403, { error: "Bu əməliyyat hesabınızın roluna icazə verilmir." });
      if (nextStatus === "delivered" && order.despatchReady !== true) return send(res, 409, { error: "Təhvil üçün əvvəlcə irsaliye hazır olmalıdır." });
    }
    if (nextStatus !== order.status && !isOwner && !allowed[order.status]?.includes(nextStatus)) return send(res, 409, { error: "Bu mərhələ keçidi mümkün deyil." });
    const orderEdited = canEditOrder && (body.customerName !== undefined || body.note !== undefined || Array.isArray(body.items)) && nextStatus === order.status;
    if ((body.customerName !== undefined || body.note !== undefined) && !canEditOrder) return send(res, 403, { error: "Sifarişi dəyişmək icazəniz yoxdur." });
    if (body.deliveryMethod !== undefined && (canEditOrder || isCreator || hasPermission(req.authUser, "orders.deliver") || hasPermission(req.authUser, "orders.prepare"))) {
      const normalizedDelivery = normalizeOrderDeliveryMethod(body.deliveryMethod);
      const prevDelivery = JSON.stringify(order.deliveryMethod || null);
      const nextDelivery = JSON.stringify(normalizedDelivery || null);
      if (normalizedDelivery) order.deliveryMethod = normalizedDelivery;
      else delete order.deliveryMethod;
      if (prevDelivery !== nextDelivery) {
        order.audit ??= [];
        order.audit.push({ id: randomUUID(), action: "deliveryMethodChanged", by: actor, userId: req.authUser?.id, at: now });
      }
    }
    if (canEditOrder) {
      if (body.customerName !== undefined) {
        const customerName = String(body.customerName).trim();
        if (!customerName) return send(res, 400, { error: "Müştəri adı məcburidir." });
        order.customerName = customerName;
      }
      if (body.note !== undefined) order.note = String(body.note).trim();
      if (Array.isArray(body.items)) {
        const removedCount = Math.max(0, (order.items || []).length - body.items.length);
        const removedItems = Array.isArray(body.removedItems) ? body.removedItems : [];
        if (removedCount > 0 && (removedItems.length < removedCount || removedItems.some((item) => !String(item?.reason || "").trim()))) {
          return send(res, 400, { error: "Siparişten kaldırılan her ürün için neden yazılmalıdır." });
        }
        if (!body.items.length || body.items.some((item) => !isOrderItemValid(item))) {
          return send(res, 400, { error: "Bütün ürünlerde miktar yazılmalıdır." });
        }
        order.items = body.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity) > 0 ? Number(item.quantity) : null,
          orderedRollCount: Number(item.orderedRollCount) > 0 ? Math.trunc(Number(item.orderedRollCount)) : undefined,
        }));
      }
    }
    if (nextStatus === "ready" && (previousStatus !== "ready" || !orderEdited)) {
      const items = Array.isArray(body.items) ? body.items : order.items;
      if (items.some((item) => !(Number(item.preparedQuantity) > 0))) return send(res, 400, { error: "Hazır etməzdən əvvəl bütün faktiki miqdarları yazın." });
      const rollError = requiredPreparedRollError(items);
      if (rollError) return send(res, 400, { error: rollError });
      const normalizedItems = items.map((item, index) => {
        const merged = { ...order.items[index], ...item, preparedRollCount: Math.max(0, Number(item.preparedRollCount) || 0) };
        return { ...merged, ...normalizeOrderCutAllowance(merged) };
      });
      const allowanceError = requiredCutAllowanceError(normalizedItems);
      if (allowanceError) return send(res, 400, { error: allowanceError });
      order.items = normalizedItems;
    } else if (nextStatus === "delivered") {
      const rollError = requiredPreparedRollError(order.items);
      if (rollError) return send(res, 400, { error: rollError });
    } else if (Array.isArray(body.items)) {
      order.items = body.items.map((item) => ({
        ...item,
        quantity: Number(item.quantity) > 0 ? Number(item.quantity) : null,
        orderedRollCount: Number(item.orderedRollCount) > 0 ? Math.trunc(Number(item.orderedRollCount)) : undefined,
      }));
    }
    if (nextStatus !== order.status) {
      order.status = nextStatus;
      order.history ??= [];
      order.history.push({ status: nextStatus, at: now, by: actor, ...(nextStatus === "cancelled" ? { reason: cancellationReason } : {}) });
      if (nextStatus === "preparing") order.preparedBy = actor;
      if (nextStatus === "ready" && (previousStatus !== "ready" || !orderEdited)) {
        order.readyAt = now;
        if (order.isChangeCard && order.parentOrderId) {
          const parent = db.orderBoard.find((candidate) => String(candidate.id) === String(order.parentOrderId));
          if (parent && !["delivered", "cancelled", "fulfilled"].includes(parent.status)) {
            if (!order.isRemovalOnlyChangeCard) {
              parent.items ??= [];
              for (const preparedItem of order.items || []) {
                const pKey = preparedItem.productId != null
                  ? `id:${preparedItem.productId}`
                  : `name:${String(preparedItem.productCode || "").trim().toLocaleUpperCase("tr")}|${String(preparedItem.productName || "").trim().toLocaleUpperCase("tr")}`;
                const existing = parent.items.find((cand) => {
                  const cKey = cand.productId != null
                    ? `id:${cand.productId}`
                    : `name:${String(cand.productCode || "").trim().toLocaleUpperCase("tr")}|${String(cand.productName || "").trim().toLocaleUpperCase("tr")}`;
                  return cKey === pKey && !cand.cutAllowanceApplied;
                });
                if (existing) {
                  existing.quantity = Number(((Number(existing.quantity) || 0) + (Number(preparedItem.quantity) || 0)).toFixed(3)) || preparedItem.quantity || existing.quantity;
                  existing.preparedQuantity = Number(((Number(existing.preparedQuantity) || 0) + (Number(preparedItem.preparedQuantity) || 0)).toFixed(3));
                  const sumOrdRolls = (Number(existing.orderedRollCount) || 0) + (Number(preparedItem.orderedRollCount) || 0);
                  if (sumOrdRolls > 0) existing.orderedRollCount = sumOrdRolls;
                  const sumPrepRolls = (Number(existing.preparedRollCount) || 0) + (Number(preparedItem.preparedRollCount) || 0);
                  if (sumPrepRolls > 0) existing.preparedRollCount = sumPrepRolls;
                  existing.isExtraAddition = true;
                } else {
                  parent.items.push(structuredClone(preparedItem));
                }
              }
            }
            delete parent.pendingWarehouseChange;
            delete parent.warehouseChangeNotice;
            parent.updatedAt = now;
            parent.audit ??= [];
            parent.audit.push({ id: randomUUID(), action: "changeCardMergedToParent", oldValue: order.number, newValue: "Değişiklik/ek ürün hazırlandı ve ana siparişe eklendi", by: actor, userId: req.authUser?.id, at: now });
            if (parent.approvalForm) {
              syncOrderApprovalFormOnItemsChange(db, parent, {
                actor,
                userId: req.authUser?.id,
                now,
                reason: `${order.number} hazırlandı ve eklendi`,
                submitForApproval: true,
              });
            }
            order.status = "fulfilled";
            order.mergedIntoOrderId = parent.id;
            order.mergedIntoOrderNumber = parent.number;
            order.history.push({ status: "fulfilled", at: now, by: actor });
          }
        }
      }
      if (previousStatus === "ready" && nextStatus === "preparing") {
        delete order.readyAt;
        order.despatchReady = false;
        order.despatchNumber = "";
        order.withoutDespatch = false;
        delete order.despatchReadyAt;
        delete order.despatchReadyBy;
      }
      if (nextStatus === "delivered") {
        const deliveryNote = String(body.deliveryNote ?? "").trim().slice(0, 500);
        if (!canDeliverWithoutProof && !deliveryNote) return send(res, 400, { error: "Təhvil qeydi məcburidir." });
        const hasDeliveryProof = Boolean(order.deliveryPhoto || (order.attachments || []).some((attachment) => attachment.kind === "deliveryProof" && !attachment.deletedAt));
        if (!canDeliverWithoutProof && !hasDeliveryProof) return send(res, 400, { error: "Təhvil faylı məcburidir." });
        const requestedDeliveryDate = String(body.deliveryDate || "").trim();
        const activeBusinessDate = activeOrderDayKey(db);
        const earliestCarriedDate = (Array.isArray(order.rolloverHistory)
          ? order.rolloverHistory.map((entry) => String(entry.fromDate || "")).filter(Boolean).sort()[0]
          : "") || String(order.businessDate || "");
        if (requestedDeliveryDate) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDeliveryDate)) return send(res, 400, { error: "Teslim tarihi geçersiz." });
          if (!(earliestCarriedDate && earliestCarriedDate < activeBusinessDate)) return send(res, 409, { error: "Eski tarih yalnız önceki günden devreden hazır sipariş için seçilebilir." });
          if (requestedDeliveryDate < earliestCarriedDate || requestedDeliveryDate > activeBusinessDate) return send(res, 400, { error: "Teslim tarihi sipariş günü ile açık iş günü arasında olmalıdır." });
        }
        order.deliveryDate = requestedDeliveryDate || activeBusinessDate;
        order.deliveredAt = requestedDeliveryDate ? new Date(`${requestedDeliveryDate}T12:00:00.000Z`).toISOString() : now;
        order.deliveryRecordedAt = now;
        order.deliveredBy = actor;
        order.deliveryNote = deliveryNote;
        db.orderStockMovements ??= [];
        if (!order.isTest) for (const item of order.items || []) {
          if (item.stockMovementId) continue;
          if (isCustomUnitOrderItem(item) && !item.productId) {
            item.stockPostedAt = now;
            continue;
          }
          const customerQuantity = Math.max(0, Number(item.preparedQuantity ?? item.quantity) || 0);
          const allowance = normalizeOrderCutAllowance(item);
          const product = db.orderCatalog.find((entry) => Number(entry.id) === Number(item.productId));
          const movementId = randomUUID();
          if (product) {
            product.physicalQuantity = Number(((Number(product.physicalQuantity) || 0) - allowance.stockConsumptionQuantity).toFixed(3));
            product.rollCount = Math.max(0, (Number(product.rollCount) || 0) - (Number(item.preparedRollCount) || 0));
            product.stockUpdatedAt = now;
            product.stockUpdatedBy = actor;
          }
          item.stockMovementId = movementId;
          item.stockPostedAt = now;
          Object.assign(item, allowance);
          let loanReturnedQuantity = 0;
          let loanReturnedRollCount = 0;
          const loanReturnAllocations = [];
          if (order.isLoanReturn) {
            let remaining = allowance.stockConsumptionQuantity;
            let remainingRolls = Math.max(0, Number(item.preparedRollCount) || 0);
            const loanTransactions = (db.stockTransactions || [])
              .filter((entry) => entry.type === "loan_purchase"
                && Number(entry.productId) === Number(item.productId)
                && normalizeSalesRepresentativeName(entry.counterparty || "") === normalizeSalesRepresentativeName(order.customerName)
                && (Number(entry.loanOutstanding) > 0 || Number(entry.loanOutstandingRollCount) > 0))
              .sort((left, right) => String(left.createdAt || "").localeCompare(String(right.createdAt || "")));
            for (const transaction of loanTransactions) {
              const allocation = { stockTransactionId: transaction.id, quantity: 0, rollCount: 0 };
              if (remaining > 0.000001) {
                const applied = Math.min(remaining, Number(transaction.loanOutstanding) || 0);
                transaction.loanOutstanding = Number(((Number(transaction.loanOutstanding) || 0) - applied).toFixed(3));
                remaining = Number((remaining - applied).toFixed(3));
                loanReturnedQuantity += applied;
                allocation.quantity += applied;
              }
              if (remainingRolls > 0) {
                const appliedRolls = Math.min(remainingRolls, Math.max(0, Number(transaction.loanOutstandingRollCount) || 0));
                transaction.loanOutstandingRollCount = Math.max(0, (Number(transaction.loanOutstandingRollCount) || 0) - appliedRolls);
                remainingRolls -= appliedRolls;
                loanReturnedRollCount += appliedRolls;
                allocation.rollCount += appliedRolls;
              }
              if (allocation.quantity > 0 || allocation.rollCount > 0) loanReturnAllocations.push(allocation);
            }
            item.loanReturnedQuantity = Number(loanReturnedQuantity.toFixed(3));
            item.loanReturnedRollCount = loanReturnedRollCount;
            item.loanReturnAllocations = loanReturnAllocations;
            item.loanReturnUnmatchedQuantity = Number(Math.max(0, remaining).toFixed(3));
            item.loanReturnUnmatchedRollCount = Math.max(0, remainingRolls);
            for (const document of db.stockDocuments || []) {
              if (document.type !== "loan_purchase" || normalizeSalesRepresentativeName(document.counterparty || "") !== normalizeSalesRepresentativeName(order.customerName)) continue;
              for (const line of document.lines || []) {
                if (Number(line.productId) !== Number(item.productId)) continue;
                const related = (db.stockTransactions || []).filter((entry) => entry.type === "loan_purchase" && entry.documentNumber === document.documentNumber && Number(entry.productId) === Number(item.productId));
                line.loanOutstanding = Number(related.reduce((sum, entry) => sum + (Number(entry.loanOutstanding) || 0), 0).toFixed(3));
                line.loanOutstandingRollCount = related.reduce((sum, entry) => sum + Math.max(0, Number(entry.loanOutstandingRollCount) || 0), 0);
              }
            }
          }
          db.orderStockMovements.push({
            id: movementId, orderId: order.id, orderNumber: order.number, customerName: order.customerName,
            productId: item.productId, productCode: item.productCode, productName: item.productName,
            customerQuantity, cutAllowanceQuantity: allowance.cutAllowanceMeters,
            cutPieceCount: allowance.cutPieceCount, cutAllowancePerPiece: allowance.cutAllowancePerPiece,
            stockQuantity: allowance.stockConsumptionQuantity,
            rollCount: Math.max(0, Number(item.preparedRollCount) || 0),
            movementType: order.isLoanReturn ? "loan_return" : "sale",
            loanReturnedQuantity: order.isLoanReturn ? Number(loanReturnedQuantity.toFixed(3)) : 0,
            loanReturnedRollCount: order.isLoanReturn ? loanReturnedRollCount : 0,
            createdAt: now, createdBy: actor,
          });
        }
        completeDeferredDeliveryRelease(db, order, actor, now);
      }
      if (nextStatus === "cancelled") {
        order.cancelledAt = now;
        order.cancelledBy = actor;
        order.cancellationReason = cancellationReason;
        reverseDeliveredLoanReturn(db, order, actor, now);
        cancelDeferredRelease(db, order, actor, cancellationReason, now);
        await notifyUsers(db, order, orderActivityRecipients(db, order), "order_cancelled", "Sipariş iptal edildi", `${actor} tarafından iptal edildi · ${order.number} · Sebep: ${cancellationReason}`, req.authUser);
      }
      if (nextStatus === "ready" && (previousStatus !== "ready" || !orderEdited)) {
        await notifyUsers(db, order, orderActivityRecipients(db, order), "order_ready", "Sipariş hazırlandı", `${actor} tarafından hazırlandı · ${order.number} · ${order.customerName}`, req.authUser);
      }
      if (statusWasRolledBack) {
        const previousLabel = previousStatus === "ready" ? "Hazır" : "Hazırlanıyor";
        const nextLabel = nextStatus === "preparing" ? "Hazırlanıyor" : "Yeni";
        await notifyUsers(
          db,
          order,
          orderActivityRecipients(db, order),
          "order_status_returned",
          "Sipariş düzenleme için geri gönderildi",
          `${actor} tarafından geri gönderildi · ${previousLabel} → ${nextLabel} · Neden: ${rollbackReason} · ${order.number} · ${order.customerName}`,
          req.authUser,
        );
      } else if (nextStatus === "preparing") {
        await notifyUsers(db, order, orderActivityRecipients(db, order), "order_preparing_started", "Sipariş hazırlanmaya başladı", `${actor} tarafından · ${order.number} · ${order.customerName}`, req.authUser);
      }
      if (nextStatus === "delivered") {
        await notifyUsers(db, order, orderActivityRecipients(db, order), "order_delivered", "Sipariş teslim edildi", `${actor} tarafından teslim edildi · ${order.number} · ${order.customerName}`, req.authUser);
      }
    }
    order.audit ??= [];
    if (previousStatus !== nextStatus) {
      order.audit.push({ id: randomUUID(), action: "status", oldValue: previousStatus, newValue: nextStatus, ...(statusWasRolledBack ? { reason: rollbackReason } : {}), ...(nextStatus === "cancelled" ? { reason: cancellationReason } : {}), by: actor, userId: req.authUser?.id, at: now });
    }
    if (orderEdited) {
      const reason = String(body.editReason || "Düzenleme nedeni belirtilmedi").trim().slice(0, 300);
      const removedLabels = [];
      const addedLabels = [];
      const changedLabels = [];
      const itemKey = (item) => item?.productId != null
        ? `id:${item.productId}`
        : `name:${String(item?.productCode || "").trim().toLocaleUpperCase("tr")}|${String(item?.productName || "").trim().toLocaleUpperCase("tr")}`;
      const beforeMap = new Map();
      for (const oldItem of beforeEdit.items) {
        const key = itemKey(oldItem);
        beforeMap.set(key, oldItem);
      }
      const afterKeys = new Set(order.items.map(itemKey));
      const removedOrderItems = [];
      for (const oldItem of beforeEdit.items) {
        if (!afterKeys.has(itemKey(oldItem))) {
          removedLabels.push(`${oldItem.productCode || ""} ${oldItem.productName || ""}`.trim());
          removedOrderItems.push(oldItem);
        }
      }
      const addedItemsToStage = [];
      const keptItems = [];
      for (let idx = 0; idx < order.items.length; idx += 1) {
        const newItem = order.items[idx];
        const key = itemKey(newItem);
        const oldAtIdx = beforeEdit.items[idx];
        const sameProductAtIdx = oldAtIdx && itemKey(oldAtIdx) === key;
        const oldItem = sameProductAtIdx ? oldAtIdx : beforeMap.get(key);
        const isSwappedAtIdx = Boolean(oldAtIdx && itemKey(oldAtIdx) !== key);
        const label = `${newItem.productCode || ""} ${newItem.productName || ""}`.trim();
        if (!oldItem || isSwappedAtIdx) {
          addedLabels.push(label);
          newItem.isExtraAddition = true;
          newItem.addedAt = now;
          newItem.addedBy = actor;
          newItem.preparedQuantity = null;
          delete newItem.preparedRollCount;
          if (["preparing", "ready"].includes(order.status)) {
            addedItemsToStage.push(newItem);
            continue;
          }
        } else if (
          Number(oldItem.quantity || 0) !== Number(newItem.quantity || 0)
          || Number(oldItem.orderedRollCount || 0) !== Number(newItem.orderedRollCount || 0)
        ) {
          changedLabels.push(label);
        }
        keptItems.push(newItem);
      }
      if (addedItemsToStage.length > 0 && keptItems.length > 0) {
        order.items = keptItems;
      }
      if (removedLabels.length || addedLabels.length || changedLabels.length) {
        const partsSummary = [];
        if (removedLabels.length) partsSummary.push(`Çıkarılan (iade): ${removedLabels.join(", ")}`);
        if (addedLabels.length) partsSummary.push(`Hazırlanacak: ${addedLabels.join(", ")}`);
        if (changedLabels.length) partsSummary.push(`Miktar değişen: ${changedLabels.join(", ")}`);
        const summary = partsSummary.join(" · ");
        if ((addedItemsToStage.length > 0 || removedOrderItems.length > 0) && ["preparing", "ready"].includes(order.status)) {
          delete order.warehouseChangeNotice;
          createChangeCardInNew(db, order, {
            items: addedItemsToStage,
            removedOrderItems,
            summary,
            removed: removedLabels,
            added: addedLabels,
            reason,
            actor,
            userId: req.authUser?.id,
            now,
            isRemovalOnly: addedItemsToStage.length === 0 && removedOrderItems.length > 0,
          });
        } else {
          order.warehouseChangeNotice = {
            summary,
            removed: removedLabels,
            added: addedLabels,
            changed: changedLabels,
            reason,
            at: now,
            by: actor,
          };
        }
      }
      if (order.approvalForm && (removedLabels.length || addedLabels.length || changedLabels.length) && body.reviseApprovedForm !== false) {
        const activeForm = order.approvalForm.exportDocuments?.proforma || order.approvalForm;
        const canRejectApproved = isOwner || hasPermission(req.authUser, "order_forms.reject_approved");
        if (activeForm?.status !== "approved" || canRejectApproved || body.reviseApprovedForm === true) {
          syncOrderApprovalFormOnItemsChange(db, order, {
            actor,
            userId: req.authUser?.id,
            now,
            reason: `Sipariş değişikliği: ${reason}`,
            submitForApproval: body.submitRevisedForm === true,
          });
        }
      }
      for (const removed of (Array.isArray(body.removedItems) ? body.removedItems : [])) {
        const removalReason = String(removed?.reason || "").trim().slice(0, 300);
        if (!removalReason) continue;
        order.audit.push({ id: randomUUID(), action: "orderItemRemoved", productId: removed.productId, productName: String(removed.productName || removed.productCode || "Ürün"), oldValue: `${removed.productCode || ""} ${removed.productName || ""}`.trim(), newValue: "Siparişten kaldırıldı", reason: removalReason, by: actor, userId: req.authUser?.id, at: now });
      }
      if (beforeEdit.customerName !== order.customerName) order.audit.push({ id: randomUUID(), action: "customerNameEdited", oldValue: beforeEdit.customerName, newValue: order.customerName, reason, by: actor, userId: req.authUser?.id, at: now });
      if (String(beforeEdit.note || "") !== String(order.note || "")) order.audit.push({ id: randomUUID(), action: "orderNoteEdited", oldValue: beforeEdit.note || "-", newValue: order.note || "-", reason, by: actor, userId: req.authUser?.id, at: now });
      for (let index = 0; index < Math.max(beforeEdit.items.length, order.items.length); index += 1) {
        const oldItem = beforeEdit.items[index];
        const newItem = order.items[index];
        const oldSummary = oldItem ? `${oldItem.productCode || ""} ${oldItem.productName || ""} · ${Number(oldItem.quantity) || 0} mt · ${Number(oldItem.orderedRollCount) || 0} rulo` : "Satır yok";
        const newSummary = newItem ? `${newItem.productCode || ""} ${newItem.productName || ""} · ${Number(newItem.quantity) || 0} mt · ${Number(newItem.orderedRollCount) || 0} rulo` : "Satır silindi";
        if (oldSummary !== newSummary || String(oldItem?.lineNote || "") !== String(newItem?.lineNote || "")) order.audit.push({ id: randomUUID(), action: "orderItemEdited", itemIndex: index, productId: newItem?.productId || oldItem?.productId, productName: newItem?.productName || oldItem?.productName, oldValue: oldSummary, newValue: newSummary, reason, by: actor, userId: req.authUser?.id, at: now });
      }
      order.audit.push({ id: randomUUID(), action: "orderEdited", reason, by: actor, userId: req.authUser?.id, at: now });
      const warehouseUsers = db.authUsers.filter((user) => orderWorkflowRole(user) === "warehouse" || hasPermission(user, "orders.prepare"));
      const recipients = [...new Map([...orderActivityRecipients(db, order), ...warehouseUsers].map((u) => [u.id, u])).values()];
      await notifyUsers(
        db,
        order,
        recipients,
        "order_edited",
        (removedLabels.length || addedLabels.length || changedLabels.length) && order.status === "preparing"
          ? "Sipariş ürün değişikliği (Depo)"
          : "Sipariş düzenlendi",
        order.warehouseChangeNotice?.summary
          ? `${actor} · ${order.number} · ${order.customerName} · ${order.warehouseChangeNotice.summary}`
          : `${actor} tarafından düzenlendi · ${order.number} · ${order.customerName}`,
        req.authUser,
      );
    }
    if (body.confirmRemovalChangeCard === true && order.isChangeCard && order.parentOrderId) {
      const parent = db.orderBoard.find((candidate) => String(candidate.id) === String(order.parentOrderId));
      if (parent) {
        delete parent.pendingWarehouseChange;
        delete parent.warehouseChangeNotice;
        parent.updatedAt = now;
        parent.audit ??= [];
        parent.audit.push({ id: randomUUID(), action: "changeCardRemovalConfirmed", oldValue: order.number, newValue: "Çıkarılan ürün depoda rafa iade edildi (Onaylandı)", by: actor, userId: req.authUser?.id, at: now });
      }
      order.status = "fulfilled";
      order.mergedIntoOrderId = parent?.id || order.parentOrderId;
      order.mergedIntoOrderNumber = parent?.number || order.parentOrderNumber;
      order.updatedAt = now;
      order.history ??= [];
      order.history.push({ status: "fulfilled", at: now, by: actor });
    }
    if (body.cancelPendingChangeCard === true) {
      const targetCard = order.isChangeCard
        ? order
        : db.orderBoard.find((candidate) => (
            String(candidate.id) === String(order.pendingWarehouseChange?.changeOrderId || "")
            || (order.pendingWarehouseChange?.changeOrderNumber && candidate.number === order.pendingWarehouseChange.changeOrderNumber)
          ));
      if (targetCard && targetCard.isChangeCard) {
        cancelChangeCardAndRestoreParent(db, targetCard, {
          actor,
          userId: req.authUser?.id,
          now,
          reason: String(body.cancellationReason || "Değişiklik kartı iptal edildi").trim(),
        });
      }
      delete order.pendingWarehouseChange;
      delete order.warehouseChangeNotice;
    }
    if (body.acknowledgeWarehouseChanges === true) {
      delete order.warehouseChangeNotice;
      delete order.hasExtraAdditions;
      for (const item of (order.items || [])) {
        delete item.isExtraAddition;
      }
    }
    if (nextStatus === "ready" && previousStatus !== "ready") {
      delete order.warehouseChangeNotice;
      delete order.hasExtraAdditions;
      for (const item of (order.items || [])) {
        delete item.isExtraAddition;
      }
    }
    if (body.saveDraft === true && order.status === "preparing") {
      order.draftUpdatedAt = now;
      order.draftUpdatedBy = actor;
      order.audit.push({ id: randomUUID(), action: "draftSaved", by: actor, userId: req.authUser?.id, at: now });
    }
    order.updatedAt = now;
    await writeDb(db);
    return send(res, 200, { data: orderWithPresence(order, req.authUser) });
  }

  if (req.method === "DELETE" && id) {
    const index = db.orderBoard.findIndex((item) => String(item.id) === id);
    if (index < 0) return notFound(res);
    const deletingOrder = db.orderBoard[index];
    const isCreator = String(deletingOrder.createdByUserId || "") === String(req.authUser?.id || "") || (!deletingOrder.createdByUserId && normalizeSalesRepresentativeName(deletingOrder.createdBy || "") === normalizeSalesRepresentativeName(req.authUser?.name || ""));
    if (normalizedRole(req.authUser?.role) !== "sahib" && !hasPermission(req.authUser, "orders.delete") && !isCreator) return send(res, 403, { error: "Yalnız öz siparişinizi silebilirsiniz." });
    const body = await parseBody(req);
    const deletionReason = String(body.reason || "").trim().slice(0, 500);
    if (!deletionReason) return send(res, 400, { error: "Silme sebebi zorunludur." });
    const hasPartialDelivery = db.orderBoard.some((item) => String(item.parentOrderId || "") === String(deletingOrder.id));
    const hasRemainingQuantity = (deletingOrder.items || []).some((item) => Number(item.quantity) > 0);
    const forceDelete = normalizedRole(req.authUser?.role) === "sahib" && url.searchParams.get("force") === "1";
    if (hasPartialDelivery && hasRemainingQuantity && !forceDelete) {
      return send(res, 409, { error: "Bu siparişin hazır ayrılan kısmı var ve kalan miktarı henüz tamamlanmadı. Kalan satırları kaybetmemek için sipariş silinemez." });
    }
    db.orderTrash ??= [];
    const [order] = db.orderBoard.splice(index, 1);
    const deletedNow = new Date().toISOString();
    const deletedActor = req.authUser?.name ?? "Sahib";
    if (order.isChangeCard && order.parentOrderId) {
      cancelChangeCardAndRestoreParent(db, order, { actor: deletedActor, userId: req.authUser?.id, now: deletedNow, reason: deletionReason });
    }
    order.deletedAt = deletedNow;
    order.deletedBy = deletedActor;
    order.deletionReason = deletionReason;
    order.audit ??= [];
    order.audit.push({ id: randomUUID(), action: "deleted", reason: deletionReason, by: order.deletedBy, userId: req.authUser?.id, at: order.deletedAt });
    reverseDeliveredLoanReturn(db, order, order.deletedBy, order.deletedAt);
    cancelDeferredRelease(db, order, order.deletedBy, deletionReason, order.deletedAt);
    db.orderTrash.push(order);
    if (!order.isTest) await notifyUsers(db, order, orderActivityRecipients(db, order), "order_deleted", "Sipariş silindi", `${order.deletedBy} tarafından silindi · ${order.number} · ${order.customerName} · Sebep: ${deletionReason}`, req.authUser);
    orderEditorPresence.delete(String(id));
    await writeDb(db);
    return send(res, 200, { ok: true });
  }

  return notFound(res);
}

async function handleSimpleCollection(req, res, key) {
  const db = await readDb();
  if (req.method === "GET") return send(res, 200, { data: db[key] });
  if (req.method === "POST") {
    const body = await parseBody(req);
    const item = { id: nextNumericId(db[key]), ...body };
    db[key].push(item);
    await writeDb(db);
    return send(res, 201, { data: item });
  }
  return notFound(res);
}

function nextStoreKey(stores, name) {
  const base = String(name || "store")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "store";
  let key = base;
  let suffix = 2;
  while (stores.some((store) => store.key === key)) key = `${base}-${suffix++}`;
  return key;
}

async function handleStores(req, res, parts) {
  const db = await readDb();
  const id = Number(parts[1]);

  if (req.method === "GET" && parts.length === 1) {
    return send(res, 200, { data: db.stores });
  }

  if (req.method === "POST" && parts.length === 1) {
    const body = await parseBody(req);
    const name = String(body.name ?? "").trim();
    if (!name) return send(res, 400, { error: "Mağaza adı tələb olunur." });
    if (db.stores.some((store) => store.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      return send(res, 409, { error: "Bu adda mağaza artıq mövcuddur." });
    }
    const item = {
      id: nextEntityNumericId(db, "stores", "store"),
      key: nextStoreKey(db.stores, name),
      name,
      type: String(body.type || "Mağaza"),
      isBonded: body.isBonded === true,
      status: body.status === "inactive" ? "inactive" : "active",
      createdAt: new Date().toISOString(),
    };
    db.stores.push(item);
    db.products = db.products.map((product) => ({
      ...product,
      warehouses: { ...(product.warehouses ?? {}), [item.key]: 0 },
      storePrices: { ...(product.storePrices ?? {}), [item.name]: Number(product.salePrice ?? 0) },
    }));
    await writeDb(db);
    return send(res, 201, { data: item });
  }

  if (req.method === "PATCH" && id) {
    const index = db.stores.findIndex((store) => Number(store.id) === id);
    if (index < 0) return notFound(res);
    const body = await parseBody(req);
    const previous = db.stores[index];
    const name = String(body.name ?? previous.name).trim();
    if (!name) return send(res, 400, { error: "Mağaza adı tələb olunur." });
    if (db.stores.some((store) => Number(store.id) !== id && store.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      return send(res, 409, { error: "Bu adda mağaza artıq mövcuddur." });
    }
    const item = {
      ...previous,
      name,
      type: String(body.type ?? previous.type),
      isBonded: typeof body.isBonded === "boolean" ? body.isBonded : previous.isBonded,
      status: body.status === "inactive" ? "inactive" : body.status === "active" ? "active" : previous.status,
      updatedAt: new Date().toISOString(),
    };
    db.stores[index] = item;
    if (previous.name !== item.name) {
      db.products = db.products.map((product) => {
        const prices = { ...(product.storePrices ?? {}) };
        if (Object.prototype.hasOwnProperty.call(prices, previous.name)) {
          prices[item.name] = prices[previous.name];
          delete prices[previous.name];
        }
        return { ...product, storePrices: prices };
      });
      db.customerPrices = db.customerPrices.map((entry) => entry.store === previous.name ? { ...entry, store: item.name } : entry);
      db.documents = db.documents.map((document) => ({
        ...document,
        account: document.account === previous.name ? item.name : document.account,
        fromAccount: document.fromAccount === previous.name ? item.name : document.fromAccount,
        toAccount: document.toAccount === previous.name ? item.name : document.toAccount,
      }));
    }
    await writeDb(db);
    return send(res, 200, { data: item });
  }

  if (req.method === "DELETE" && id) {
    const store = db.stores.find((item) => Number(item.id) === id);
    if (!store) return notFound(res);
    const hasStock = db.products.some((product) => Number(product.warehouses?.[store.key] ?? 0) !== 0);
    if (hasStock) return send(res, 409, { error: "Bu mağazada qalıq var. Silməzdən əvvəl stoku köçürün." });
    const entry = moveToTrash(db, "store", store, {}, req.authUser?.name);
    db.stores = db.stores.filter((item) => Number(item.id) !== id);
    await writeDb(db);
    return send(res, 200, { ok: true, data: publicTrashEntry(entry) });
  }

  return notFound(res);
}

async function handleCounterparties(req, res, url, parts) {
  const db = await readDb();
  const id = Number(parts[1]);
  const kind = url.searchParams.get("kind");

  if (req.method === "GET" && parts[1] === "aging") {
    return send(res, 200, calculateCounterpartyAging(db, kind === "supplier" ? "supplier" : "customer"));
  }

  if (req.method === "GET" && parts.length === 1) {
    const counterparties = kind ? db.counterparties.filter((item) => item.kind === kind) : db.counterparties;
    const data = counterparties.map((item) => {
      const documentType = item.kind === "supplier" ? "purchase" : "sale";
      const documents = db.documents.filter((document) =>
        document.type === documentType
        && Number(document.counterpartyId) === Number(item.id)
        && document.posted !== false
        && !["canceled", "cancelled"].includes(String(document.status))
      );
      const currencies = [...new Set(documents.map((document) => String(document.currency || "TRY")))];
      return {
        ...item,
        activityCount: documents.length,
        activityTotal: Math.round(documents.reduce((sum, document) => sum + (Number(document.total) || 0), 0) * 100) / 100,
        activityPaid: Math.round(documents.reduce((sum, document) => sum + (Number(document.paymentSummary?.paid) || 0), 0) * 100) / 100,
        activityCurrency: currencies.length === 1 ? currencies[0] : "",
      };
    });
    return send(res, 200, { data });
  }

  if (req.method === "POST" && parts.length === 1) {
    const body = await parseBody(req);
    let normalized = normalizeCounterparty(body);
    const validationError = validateCounterparty(normalized);
    if (validationError) return send(res, 400, { error: validationError });
    const registryResult = lookupEDocumentRegistry(db.eDocuments.registry, normalized.taxId);
    if (normalized.kind === "customer" && registryResult.checked) {
      normalized = {
        ...normalized,
        eInvoiceRegistered: registryResult.registered,
        eInvoiceAliases: registryResult.entry?.aliases ?? [],
        eInvoiceTitle: registryResult.entry?.title ?? "",
        eInvoiceRegistryCheckedAt: db.eDocuments.registry.importedAt,
      };
    }
    const item = ensureCounterpartyAccounting(db, { id: nextEntityNumericId(db, "counterparties", "counterparty"), createdAt: new Date().toISOString(), ...normalized });
    db.counterparties.push(item);
    await writeDb(db);
    return send(res, 201, { data: item });
  }

  if (req.method === "PATCH" && id) {
    const index = db.counterparties.findIndex((item) => item.id === id);
    if (index < 0) return notFound(res);
    const body = await parseBody(req);
    let normalized = normalizeCounterparty(body, db.counterparties[index]);
    const validationError = validateCounterparty(normalized);
    if (validationError) return send(res, 400, { error: validationError });
    const registryResult = lookupEDocumentRegistry(db.eDocuments.registry, normalized.taxId);
    if (normalized.kind === "customer" && registryResult.checked) {
      normalized = {
        ...normalized,
        eInvoiceRegistered: registryResult.registered,
        eInvoiceAliases: registryResult.entry?.aliases ?? [],
        eInvoiceTitle: registryResult.entry?.title ?? "",
        eInvoiceRegistryCheckedAt: db.eDocuments.registry.importedAt,
      };
    }
    db.counterparties[index] = ensureCounterpartyAccounting(db, { ...normalized, updatedAt: new Date().toISOString() });
    await writeDb(db);
    return send(res, 200, { data: db.counterparties[index] });
  }

  if (req.method === "DELETE" && id) {
    const counterparty = db.counterparties.find((item) => Number(item.id) === id);
    if (!counterparty) return notFound(res);
    const related = {
      customerPrices: db.customerPrices.filter((item) => Number(item.customerId) === id),
      accountingAccounts: (db.accounting?.accounts ?? []).filter((item) => Number(item.counterpartyId) === id),
    };
    const entry = moveToTrash(db, "counterparty", counterparty, related, req.authUser?.name);
    db.counterparties = db.counterparties.filter((item) => Number(item.id) !== id);
    db.customerPrices = db.customerPrices.filter((item) => Number(item.customerId) !== id);
    for (const account of db.accounting?.accounts ?? []) {
      if (Number(account.counterpartyId) === id) account.active = false;
    }
    await writeDb(db);
    return send(res, 200, { ok: true, data: publicTrashEntry(entry) });
  }

  return notFound(res);
}

async function handleAccounting(req, res, url, parts) {
  const db = await readDb();
  const section = parts[1] ?? "overview";
  if (req.method === "GET" && section === "overview") return send(res, 200, { data: accountingOverview(db) });
  if (req.method === "GET" && section === "accounts") {
    const query = String(url.searchParams.get("q") ?? "").trim().toLocaleLowerCase("tr-TR");
    const data = query
      ? db.accounting.accounts.filter((account) => [account.code, account.name].some((value) => String(value).toLocaleLowerCase("tr-TR").includes(query)))
      : db.accounting.accounts;
    return send(res, 200, { data });
  }
  if (req.method === "GET" && section === "journals") return send(res, 200, { data: db.accounting.journals });
  if (req.method === "GET" && section === "trial-balance") return send(res, 200, { data: accountingTrialBalance(db) });
  if (req.method === "GET" && section === "periods") return send(res, 200, { data: db.accounting.periods });
  if (req.method === "GET" && section === "settings") return send(res, 200, { data: db.accounting.settings });
  if (req.method === "POST" && section === "accounts") {
    const body = await parseBody(req);
    const code = String(body.code ?? "").trim();
    const name = String(body.name ?? "").trim();
    if (!code || !name) return send(res, 400, { error: "Hesab kodu və adı tələb olunur." });
    if (db.accounting.accounts.some((account) => account.code === code)) return send(res, 409, { error: "Bu hesab kodu artıq mövcuddur." });
    const parentCode = String(body.parentCode ?? code.split(".").slice(0, -1).join(".") ?? "").trim() || null;
    const account = {
      id: randomUUID(), code, name, parentCode,
      type: ["asset", "liability", "equity", "income", "expense", "memo"].includes(body.type) ? body.type : "asset",
      level: Number(body.level) || code.split(".").length,
      system: false, active: body.active !== false, createdAt: new Date().toISOString(),
    };
    db.accounting.accounts.push(account);
    db.accounting.accounts.sort((a, b) => String(a.code).localeCompare(String(b.code), "tr"));
    await writeDb(db);
    return send(res, 201, { data: account });
  }
  if (req.method === "PATCH" && section === "settings") {
    const body = await parseBody(req);
    db.accounting.settings = {
      ...db.accounting.settings,
      ...body,
      accounts: { ...db.accounting.settings.accounts, ...(body.accounts ?? {}) },
    };
    await writeDb(db);
    return send(res, 200, { data: db.accounting.settings });
  }
  return notFound(res);
}

async function handleCustomerPrices(req, res, url, parts) {
  const db = await readDb();
  const customerId = Number(url.searchParams.get("customerId") ?? 0);
  const productId = Number(url.searchParams.get("productId") ?? 0);
  const store = url.searchParams.get("store") ?? "ERSA DEPO";

  if (req.method === "GET") {
    const products = productId
      ? db.products.filter((item) => Number(item.id) === productId)
      : db.products;
    return send(res, 200, {
      data: products.map((product) => resolvedCustomerPrice(db, product, customerId, store)),
    });
  }

  if (req.method === "POST" && parts[1] === "bulk") {
    const body = await parseBody(req);
    const customer = db.counterparties.find((item) => Number(item.id) === Number(body.customerId) && item.kind === "customer");
    if (!customer) return send(res, 404, { error: "Müştəri tapılmadı." });
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!entries.length) return send(res, 400, { error: "İmport üçün qiymət sətri tapılmadı." });

    const saved = [];
    const errors = [];
    for (const [entryIndex, entry] of entries.entries()) {
      const nextProductId = Number(entry.productId);
      const nextStore = String(entry.store ?? "ERSA DEPO");
      const price = Number(entry.price);
      const product = db.products.find((item) => Number(item.id) === nextProductId);
      if (!product || !Number.isFinite(price) || price < 0) {
        errors.push({ row: entryIndex + 1, productId: nextProductId, error: !product ? "Məhsul tapılmadı." : "Qiymət düzgün deyil." });
        continue;
      }
      const index = db.customerPrices.findIndex((item) =>
        Number(item.customerId) === Number(body.customerId)
        && Number(item.productId) === nextProductId
        && item.store === nextStore
      );
      const rule = {
        id: index >= 0 ? db.customerPrices[index].id : randomUUID(),
        customerId: Number(body.customerId),
        productId: nextProductId,
        store: nextStore,
        price,
        updatedAt: new Date().toISOString(),
      };
      if (index >= 0) db.customerPrices[index] = rule;
      else db.customerPrices.push(rule);
      saved.push(resolvedCustomerPrice(db, product, Number(body.customerId), nextStore));
    }
    await writeDb(db);
    return send(res, errors.length ? 207 : 200, { data: saved, errors });
  }

  if (req.method === "POST") {
    const body = await parseBody(req);
    const nextCustomerId = Number(body.customerId);
    const nextProductId = Number(body.productId);
    const nextStore = String(body.store ?? "ERSA DEPO");
    const price = Number(body.price);
    if (!nextCustomerId || !nextProductId || !Number.isFinite(price) || price < 0) {
      return send(res, 400, { error: "Müştəri, məhsul və düzgün qiymət tələb olunur." });
    }
    const product = db.products.find((item) => Number(item.id) === nextProductId);
    if (!product) return send(res, 404, { error: "Məhsul tapılmadı." });
    const customer = db.counterparties.find((item) => Number(item.id) === nextCustomerId && item.kind === "customer");
    if (!customer) return send(res, 404, { error: "Müştəri tapılmadı." });
    const index = db.customerPrices.findIndex((item) =>
      Number(item.customerId) === nextCustomerId
      && Number(item.productId) === nextProductId
      && item.store === nextStore
    );
    const rule = {
      id: index >= 0 ? db.customerPrices[index].id : randomUUID(),
      customerId: nextCustomerId,
      productId: nextProductId,
      store: nextStore,
      price,
      updatedAt: new Date().toISOString(),
    };
    if (index >= 0) db.customerPrices[index] = rule;
    else db.customerPrices.push(rule);
    await writeDb(db);
    return send(res, index >= 0 ? 200 : 201, {
      data: resolvedCustomerPrice(db, product, nextCustomerId, nextStore),
    });
  }

  if (req.method === "DELETE") {
    if (!customerId || !productId) {
      return send(res, 400, { error: "Müştəri və məhsul tələb olunur." });
    }
    const before = db.customerPrices.length;
    db.customerPrices = db.customerPrices.filter((item) => !(
      Number(item.customerId) === customerId
      && Number(item.productId) === productId
      && item.store === store
    ));
    if (before === db.customerPrices.length) return notFound(res);
    await writeDb(db);
    const product = db.products.find((item) => Number(item.id) === productId);
    return send(res, 200, {
      data: product ? resolvedCustomerPrice(db, product, customerId, store) : null,
    });
  }

  return notFound(res);
}

async function handleOnlineCollections(req, res, parts) {
  const db = await readDb();
  const [, section] = parts;
  if (req.method === "GET" && !section) return send(res, 200, { data: db.onlineCollections });
  if (req.method === "GET" && section === "pos") {
    return send(res, 200, {
      data: {
        providers: db.onlineCollections.posProviders,
        terminals: db.onlineCollections.posTerminals,
        commissions: db.onlineCollections.posCommissions,
      },
    });
  }
  if (req.method === "GET" && section === "collections") return send(res, 200, { data: db.onlineCollections.collections });
  if (req.method === "GET" && section === "bin-rules") return send(res, 200, { data: db.onlineCollections.binRules });
  if (req.method === "GET" && section === "providers") {
    return send(res, 200, {
      data: {
        catalog: paymentProviderCatalog,
        capabilityLabels,
        connections: db.onlineCollections.providerConnections.map(publicProviderConnection),
      },
    });
  }
  if (req.method === "POST" && section === "providers" && parts[2] === "connections") {
    const body = await parseBody(req);
    const validation = validateProviderConnectionInput(body);
    if (!validation.ok) return send(res, 400, { error: validation.error });
    const now = new Date().toISOString();
    const connection = {
      id: randomUUID(),
      providerId: validation.value.provider.id,
      label: validation.value.label,
      environment: validation.value.environment,
      status: "configured",
      credentialCipher: await encryptProviderCredentials(validation.value.credentials),
      credentialKeys: validation.value.credentialKeys,
      webhookUrl: validation.value.webhookUrl,
      lastTestedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    db.onlineCollections.providerConnections.unshift(connection);
    await writeDb(db);
    return send(res, 201, { data: publicProviderConnection(connection) });
  }
  if (section === "providers" && parts[2] === "connections" && parts[3]) {
    const connectionIndex = db.onlineCollections.providerConnections.findIndex((item) => item.id === parts[3]);
    if (connectionIndex < 0) return notFound(res);
    if (req.method === "DELETE") {
      const [removed] = db.onlineCollections.providerConnections.splice(connectionIndex, 1);
      await writeDb(db);
      return send(res, 200, { data: publicProviderConnection(removed) });
    }
    if (req.method === "PATCH") {
      const body = await parseBody(req);
      const current = db.onlineCollections.providerConnections[connectionIndex];
      const next = {
        ...current,
        label: String(body.label ?? current.label).trim() || current.label,
        environment: body.environment === "live" ? "live" : body.environment === "test" ? "test" : current.environment,
        status: body.status === "disabled" ? "disabled" : body.status === "configured" ? "configured" : current.status,
        webhookUrl: body.webhookUrl === undefined ? current.webhookUrl : String(body.webhookUrl).trim(),
        updatedAt: new Date().toISOString(),
      };
      if (body.credentials && typeof body.credentials === "object") {
        const credentialEntries = Object.entries(body.credentials).filter(([, value]) => String(value ?? "").trim());
        if (credentialEntries.length) {
          const credentials = Object.fromEntries(credentialEntries.map(([key, value]) => [key, String(value).trim()]));
          next.credentialCipher = await encryptProviderCredentials(credentials);
          next.credentialKeys = Object.keys(credentials);
        }
      }
      db.onlineCollections.providerConnections[connectionIndex] = next;
      await writeDb(db);
      return send(res, 200, { data: publicProviderConnection(next) });
    }
  }
  return notFound(res);
}

async function handlePaymentIntegrations(req, res, parts) {
  const db = await readDb();
  const [, section, paymentId, action] = parts;
  if (req.method === "GET" && !section) {
    return send(res, 200, {
      data: {
        overview: externalPaymentOverview(db.externalPayments),
        payments: db.externalPayments,
        connections: db.onlineCollections.providerConnections.map(publicProviderConnection),
        reconciliation: reconciliationOverview(db),
      },
    });
  }
  if (req.method === "GET" && section === "accounts") {
    if (paymentId) {
      try {
        return send(res, 200, { data: financialAccountDetails(db, paymentId) });
      } catch (error) {
        return send(res, 404, { error: error instanceof Error ? error.message : "Şirket hesabı bulunamadı." });
      }
    }
    return send(res, 200, { data: db.financialAccounts });
  }
  if (req.method === "POST" && section === "accounts" && !paymentId) {
    try {
      const account = createFinancialAccount(db, await parseBody(req));
      await writeDb(db);
      return send(res, 201, { data: account });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Hesap oluşturulamadı." });
    }
  }
  if (req.method === "DELETE" && section === "accounts" && paymentId) {
    const account = db.financialAccounts.find((item) => item.id === paymentId);
    if (!account) return notFound(res);
    const inUse = db.paymentRoutingRules.some((rule) => rule.financialAccountId === account.id)
      || db.companyCards.some((card) => card.financialAccountId === account.id)
      || db.bankTransactions.some((transaction) => transaction.financialAccountId === account.id);
    if (inUse) return send(res, 409, { error: "Hareketi veya POS kuralı bulunan hesap silinemez; pasif duruma alınmalıdır." });
    db.financialAccounts = db.financialAccounts.filter((item) => item.id !== account.id);
    await writeDb(db);
    return send(res, 200, { data: account });
  }
  if (req.method === "POST" && section === "accounts" && paymentId && action === "cards") {
    try {
      const card = createCompanyCard(db, paymentId, await parseBody(req));
      await writeDb(db);
      return send(res, 201, { data: card });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Şirket kartı oluşturulamadı." });
    }
  }
  if (req.method === "POST" && section === "cards" && paymentId && action === "transactions") {
    try {
      const body = await parseBody(req);
      const result = importCardTransactions(db, paymentId, body.transactions);
      await writeDb(db);
      return send(res, 200, { data: result });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Kart hareketleri içe aktarılamadı." });
    }
  }
  if (req.method === "GET" && section === "routing-rules") {
    return send(res, 200, { data: db.paymentRoutingRules });
  }
  if (req.method === "POST" && section === "routing-rules") {
    try {
      const rule = createRoutingRule(db, await parseBody(req));
      await writeDb(db);
      return send(res, 201, { data: rule });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Yönlendirme kuralı oluşturulamadı." });
    }
  }
  if (req.method === "DELETE" && section === "routing-rules" && paymentId) {
    const rule = db.paymentRoutingRules.find((item) => item.id === paymentId);
    if (!rule) return notFound(res);
    db.paymentRoutingRules = db.paymentRoutingRules.filter((item) => item.id !== paymentId);
    await writeDb(db);
    return send(res, 200, { data: rule });
  }
  if (req.method === "GET" && section === "settlements") {
    return send(res, 200, { data: db.paymentSettlements, overview: reconciliationOverview(db) });
  }
  if (req.method === "PATCH" && section === "settlements" && paymentId && action === "match") {
    try {
      const settlement = manuallyMatchSettlement(db, paymentId, await parseBody(req));
      settlement.paymentIds
        .map((id) => db.externalPayments.find((payment) => payment.id === id)?.ledgerDocumentId)
        .map((id) => db.documents.find((document) => document.id === id))
        .filter(Boolean)
        .forEach((document) => upsertDocumentJournal(db, document));
      await writeDb(db);
      return send(res, 200, { data: settlement, overview: reconciliationOverview(db) });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Hakediş hesabı eşleştirilemedi." });
    }
  }
  if (req.method === "GET" && section === "bank-transactions") {
    return send(res, 200, { data: db.bankTransactions.map((transaction) => ({ ...transaction, suggestions: bankTransactionSuggestions(db, transaction) })), overview: reconciliationOverview(db) });
  }
  if (req.method === "GET" && section === "bank-imports") {
    return send(res, 200, { data: db.bankImportBatches });
  }
  if (req.method === "POST" && section === "bank-transactions" && paymentId === "import") {
    try {
      const body = await parseBody(req);
      const documentIds = new Set(db.documents.map((document) => document.id));
      const result = importBankTransactions(db, body);
      db.documents.filter((document) => !documentIds.has(document.id)).forEach((document) => upsertDocumentJournal(db, document));
      await writeDb(db);
      return send(res, 200, { data: result, overview: reconciliationOverview(db) });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Banka hareketleri içe aktarılamadı." });
    }
  }
  if (req.method === "PATCH" && section === "bank-transactions" && paymentId && action === "match") {
    try {
      const transaction = manuallyMatchBankTransaction(db, paymentId, await parseBody(req));
      const document = db.documents.find((item) => item.id === transaction.documentId);
      if (document) upsertDocumentJournal(db, document);
      await writeDb(db);
      return send(res, 200, { data: transaction, overview: reconciliationOverview(db) });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Banka hareketi eşleştirilemedi." });
    }
  }
  if (req.method === "GET" && section === "payments") {
    return send(res, 200, { data: db.externalPayments, overview: externalPaymentOverview(db.externalPayments) });
  }
  if (req.method === "POST" && section === "import") {
    const body = await parseBody(req);
    const provider = paymentProviderCatalog.find((item) => item.id === String(body.providerId ?? ""));
    if (!provider || provider.availability !== "active") return send(res, 400, { error: "Aktif sağlayıcı bulunamadı." });
    const connection = body.connectionId
      ? db.onlineCollections.providerConnections.find((item) => item.id === String(body.connectionId))
      : null;
    if (body.connectionId && !connection) return send(res, 400, { error: "Sağlayıcı bağlantısı bulunamadı." });
    try {
      const result = importExternalPayments(db, {
        providerId: provider.id,
        providerName: provider.name,
        connectionId: connection?.id ?? "",
        payments: body.payments,
      });
      [...result.created, ...result.updated]
        .map((payment) => db.documents.find((document) => document.id === payment.ledgerDocumentId))
        .filter(Boolean)
        .forEach((document) => upsertDocumentJournal(db, document));
      await writeDb(db);
      return send(res, 200, { data: result, overview: externalPaymentOverview(db.externalPayments) });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Ödemeler içe aktarılamadı." });
    }
  }
  if (req.method === "PATCH" && section === "payments" && paymentId && action === "match") {
    const body = await parseBody(req);
    try {
      const payment = manuallyMatchExternalPayment(db, paymentId, body.counterpartyId);
      const document = db.documents.find((item) => item.id === payment.ledgerDocumentId);
      if (document) upsertDocumentJournal(db, document);
      await writeDb(db);
      return send(res, 200, { data: payment, overview: externalPaymentOverview(db.externalPayments) });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Ödeme eşleştirilemedi." });
    }
  }
  return notFound(res);
}

async function handleCompanySettings(req, res) {
  const db = await readDb();
  if (req.method === "GET") return send(res, 200, {
    data: {
      ...db.companySettings,
      eDocumentSettings: publicEDocumentSettings(db.companySettings.eDocumentSettings),
    },
  });
  if (req.method === "PATCH") {
    const body = await parseBody(req);
    const nextStockMode = body.stockMode === "bondedRolls" ? "bondedRolls" : body.stockMode === "simple" ? "simple" : db.companySettings.stockMode;
    const nextPrintSettings = body.printSettings
      ? {
          ...db.companySettings.printSettings,
          ...body.printSettings,
          forms: {
            ...db.companySettings.printSettings.forms,
            ...(body.printSettings.forms ?? {}),
          },
        }
      : db.companySettings.printSettings;
    for (const [formKey, form] of Object.entries(nextPrintSettings.forms ?? {})) {
      const validation = ["eInvoice", "eArchive", "eDespatch", "exportInvoice"].includes(formKey)
        ? validateUblTrTemplate(form?.xmlTemplate, formKey)
        : validateStandardPrintTemplate(form?.xmlTemplate, formKey);
      if (!validation.ok) return send(res, 400, { error: validation.error, formKey });
    }
    const nextExchangeSettings = body.exchangeSettings
      ? {
          ...db.companySettings.exchangeSettings,
          ...body.exchangeSettings,
          manualRates: {
            ...(db.companySettings.exchangeSettings?.manualRates ?? {}),
            ...(body.exchangeSettings.manualRates ?? {}),
          },
          symbols: Array.isArray(body.exchangeSettings.symbols)
            ? body.exchangeSettings.symbols
            : db.companySettings.exchangeSettings?.symbols ?? defaultCompanySettings.exchangeSettings.symbols,
        }
      : db.companySettings.exchangeSettings;
    const nextEDocumentSettings = body.eDocumentSettings
      ? normalizeEDocumentSettings({
          ...db.companySettings.eDocumentSettings,
          ...body.eDocumentSettings,
          company: { ...db.companySettings.eDocumentSettings.company, ...(body.eDocumentSettings.company ?? {}) },
          aliases: { ...db.companySettings.eDocumentSettings.aliases, ...(body.eDocumentSettings.aliases ?? {}) },
          modules: { ...db.companySettings.eDocumentSettings.modules, ...(body.eDocumentSettings.modules ?? {}) },
          series: { ...db.companySettings.eDocumentSettings.series, ...(body.eDocumentSettings.series ?? {}) },
          automation: { ...db.companySettings.eDocumentSettings.automation, ...(body.eDocumentSettings.automation ?? {}) },
        })
      : db.companySettings.eDocumentSettings;
    db.companySettings = {
      ...db.companySettings,
      ...body,
      stockMode: nextStockMode,
      rollTracking: nextStockMode === "bondedRolls",
      printSettings: nextPrintSettings,
      exchangeSettings: nextExchangeSettings,
      eDocumentSettings: nextEDocumentSettings,
      updatedAt: new Date().toISOString(),
    };
    await writeDb(db);
    return send(res, 200, {
      data: {
        ...db.companySettings,
        eDocumentSettings: publicEDocumentSettings(db.companySettings.eDocumentSettings),
      },
    });
  }
  return notFound(res);
}

function eDocumentSourceWithCounterparty(db, sourceDocument) {
  const counterparty = db.counterparties.find((item) => Number(item.id) === Number(sourceDocument?.counterpartyId));
  const registryResult = lookupEDocumentRegistry(db.eDocuments.registry, sourceDocument?.counterpartyTaxNumber ?? counterparty?.taxId);
  return {
    ...sourceDocument,
    counterpartyTaxNumber: sourceDocument?.counterpartyTaxNumber ?? counterparty?.taxId ?? "",
    counterpartyTaxOffice: sourceDocument?.counterpartyTaxOffice ?? counterparty?.taxOffice ?? "",
    counterpartyAddress: sourceDocument?.counterpartyAddress ?? counterparty?.address ?? "",
    counterpartyCity: sourceDocument?.counterpartyCity ?? counterparty?.city ?? "",
    counterpartyDistrict: sourceDocument?.counterpartyDistrict ?? counterparty?.district ?? "",
    counterpartyPostalCode: sourceDocument?.counterpartyPostalCode ?? counterparty?.postalCode ?? "",
    counterpartyCountryCode: sourceDocument?.counterpartyCountryCode ?? counterparty?.countryCode ?? "",
    counterpartyCountryName: sourceDocument?.counterpartyCountryName ?? counterparty?.countryName ?? counterparty?.country ?? "",
    counterpartyRegistrationName: sourceDocument?.counterpartyRegistrationName ?? counterparty?.registrationName ?? counterparty?.name ?? "",
    counterpartyCompanyId: sourceDocument?.counterpartyCompanyId ?? counterparty?.companyId ?? counterparty?.taxId ?? "",
    counterpartyEmail: sourceDocument?.counterpartyEmail ?? counterparty?.email ?? "",
    counterpartyPhone: sourceDocument?.counterpartyPhone ?? counterparty?.phone ?? "",
    counterpartyFax: sourceDocument?.counterpartyFax ?? counterparty?.fax ?? "",
    counterpartyAlias: sourceDocument?.counterpartyAlias ?? registryResult.entry?.aliases?.[0] ?? counterparty?.eInvoiceAliases?.[0] ?? "",
    counterpartyEDocumentPreference: sourceDocument?.counterpartyEDocumentPreference ?? counterparty?.eDocumentPreference ?? "auto",
    counterpartyEInvoiceRegistered: registryResult.checked
      ? registryResult.registered
      : sourceDocument?.counterpartyEInvoiceRegistered ?? counterparty?.eInvoiceRegistered,
    eDocumentSupplier: { ...db.companySettings.eDocumentSettings.company },
  };
}

function nextEDocumentNumber(db, documentType, settings, now = new Date()) {
  const series = settings.series?.[documentType] ?? "BEL";
  const year = now.getFullYear();
  const prefix = `${series}${year}`;
  const sequence = (db.eDocuments.documents ?? []).filter((item) => String(item.number ?? "").startsWith(prefix)).length + 1;
  return `${prefix}${String(sequence).padStart(9, "0")}`;
}

async function handleEDocuments(req, res, url, parts) {
  const db = await readDb();
  const action = parts[1];
  if (req.method === "GET" && action === "codes") {
    return send(res, 200, { data: gibCodeCatalog() });
  }
  if (req.method === "GET" && !action) {
    const sourceDocumentId = url.searchParams.get("sourceDocumentId");
    const documents = sourceDocumentId
      ? db.eDocuments.documents.filter((item) => String(item.sourceDocumentId) === String(sourceDocumentId))
      : db.eDocuments.documents;
    return send(res, 200, {
      data: documents,
      overview: eDocumentOverview(db),
      registry: registryOverview(db.eDocuments.registry),
      settings: publicEDocumentSettings(db.companySettings.eDocumentSettings),
    });
  }
  if (req.method === "GET" && action === "registry") {
    const taxNumber = url.searchParams.get("taxNumber") ?? "";
    return send(res, 200, {
      data: {
        ...registryOverview(db.eDocuments.registry),
        result: taxNumber ? lookupEDocumentRegistry(db.eDocuments.registry, taxNumber) : null,
      },
    });
  }
  if (req.method === "POST" && action === "registry" && parts[2] === "import") {
    const body = await parseBody(req, 60_000_000);
    const sourceName = String(body.sourceName ?? "gib-user-list").trim().slice(0, 200);
    const format = String(body.format ?? sourceName.split(".").pop() ?? "xml").toLowerCase() === "csv" ? "csv" : "xml";
    let entries;
    try {
      entries = parseEDocumentRegistry(body.content, format);
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? `Reyestr faylı oxunmadı: ${error.message}` : "Reyestr faylı oxunmadı." });
    }
    if (entries.length === 0) return send(res, 400, { error: "Faylda etibarlı 10 və ya 11 rəqəmli VKN/TCKN qeydi tapılmadı." });
    db.eDocuments.registry = { entries, importedAt: new Date().toISOString(), sourceName, format };
    db.counterparties = applyRegistryToCounterparties(db.counterparties, db.eDocuments.registry);
    const registeredCards = db.counterparties.filter((item) => item.kind === "customer" && item.eInvoiceRegistered === true).length;
    db.eDocuments.events.unshift({
      id: randomUUID(),
      type: "registry-import",
      count: entries.length,
      sourceName,
      createdAt: db.eDocuments.registry.importedAt,
    });
    db.eDocuments.events = db.eDocuments.events.slice(0, 200);
    await writeDb(db);
    return send(res, 200, { data: { ...registryOverview(db.eDocuments.registry), registeredCards } });
  }
  if (req.method === "POST" && action === "sync") {
    if (db.companySettings.eDocumentSettings.provider !== "mock") {
      return send(res, 501, { error: "Canlı status sinxronizasiyası seçilən provayder adapteri aktiv olduqdan sonra işləyəcək." });
    }
    const syncedAt = new Date().toISOString();
    const updated = syncMockEDocumentStatuses(db, syncedAt);
    db.eDocuments.events.unshift({ id: randomUUID(), type: "status-sync", provider: "mock", updated, createdAt: syncedAt });
    db.eDocuments.events = db.eDocuments.events.slice(0, 200);
    await writeDb(db);
    return send(res, 200, { data: db.eDocuments.documents, overview: eDocumentOverview(db), lastSyncAt: syncedAt, updated, testMode: true });
  }
  if (req.method === "GET" && action === "context") {
    const sourceDocumentId = url.searchParams.get("sourceDocumentId");
    const sourceDocument = db.documents.find((item) => String(item.id) === String(sourceDocumentId));
    if (!sourceDocument) return send(res, 404, { error: "Satış sənədi tapılmadı." });
    const counterparty = db.counterparties.find((item) => Number(item.id) === Number(sourceDocument.counterpartyId)) ?? null;
    const enrichedSource = eDocumentSourceWithCounterparty(db, sourceDocument);
    let plan;
    try {
      plan = resolveEDocumentPlan(enrichedSource, counterparty ?? {}, db.companySettings.eDocumentSettings);
    } catch (error) {
      return send(res, 409, { error: error instanceof Error ? error.message : "e-Belge planı hazırlana bilmədi." });
    }
    const relatedDocuments = db.eDocuments.documents.filter((item) => String(item.sourceDocumentId) === String(sourceDocument.id));
    const readiness = Object.fromEntries(plan.availableTypes.map((documentType) => {
      const existing = relatedDocuments.find((item) => item.documentType === documentType);
      const candidate = existing ?? buildEDocumentDraft({ id: "preview", sourceDocument: enrichedSource, documentType });
      return [documentType, validateEDocumentForSending(candidate, db.companySettings.eDocumentSettings)];
    }));
    return send(res, 200, {
      data: {
        sourceDocument: enrichedSource,
        counterparty,
        plan,
        readiness,
        documents: relatedDocuments,
        sourceLock: resolveSourceDocumentLock(db.eDocuments.documents, sourceDocument.id),
        settings: publicEDocumentSettings(db.companySettings.eDocumentSettings),
      },
    });
  }
  if (req.method === "GET" && parts[2] === "artifact") {
    const document = db.eDocuments.documents.find((item) => String(item.id) === String(action));
    if (!document) return send(res, 404, { error: "e-Belge tapılmadı." });
    try {
      const linkedIds = new Set((document.relatedEDocumentIds ?? []).map((id) => String(id)));
      const relatedDocuments = db.eDocuments.documents
        .filter((item) => {
          if (item.id === document.id || String(item.sourceDocumentId) !== String(document.sourceDocumentId)) return false;
          if (["eInvoice", "eArchive", "exportInvoice"].includes(document.documentType)) {
            if (item.documentType !== "eDespatch" || item.status !== "completed") return false;
            return linkedIds.size === 0 || linkedIds.has(String(item.id));
          }
          return item.status === "completed" && ["eInvoice", "eArchive", "exportInvoice"].includes(item.documentType);
        })
        .map((item) => ({
          documentType: item.documentType,
          number: item.number ?? "",
          issueDate: item.snapshot?.documentDate ?? item.createdAt ?? "",
        }));
      const artifactDocument = { ...document, relatedDocuments };
      const model = buildGibDocumentModel(artifactDocument, db.companySettings.eDocumentSettings);
      const qrPayload = buildGibQrPayload(artifactDocument, db.companySettings.eDocumentSettings);
      const xmlTemplate = db.companySettings?.printSettings?.forms?.[document.documentType]?.xmlTemplate ?? "";
      const xml = buildUblTrXml(artifactDocument, db.companySettings.eDocumentSettings, xmlTemplate);
      const compliance = buildGibComplianceReport(artifactDocument, db.companySettings.eDocumentSettings);
      return send(res, 200, {
        data: {
          model,
          qrPayload,
          qrText: JSON.stringify(qrPayload),
          xml,
          compliance,
          draft: document.status !== "completed",
          companyLogo: db.companySettings?.printSettings?.companyLogo ?? "",
          companyStamp: db.companySettings?.printSettings?.companyStamp ?? "",
          printSettings: db.companySettings?.printSettings ?? defaultPrintSettings,
        },
      });
    } catch (error) {
      return send(res, 409, { error: error instanceof Error ? error.message : "GİB sənədi hazırlana bilmədi." });
    }
  }
  if (req.method === "POST" && action === "connection-test") {
    const result = testEDocumentConnection(db.companySettings.eDocumentSettings);
    db.eDocuments.events.unshift({
      id: randomUUID(),
      type: "connection-test",
      provider: db.companySettings.eDocumentSettings.provider,
      environment: db.companySettings.eDocumentSettings.environment,
      ok: result.ok,
      message: result.message,
      createdAt: new Date().toISOString(),
    });
    db.eDocuments.events = db.eDocuments.events.slice(0, 200);
    await writeDb(db);
    return send(res, result.ok ? 200 : 409, { data: result });
  }
  if (req.method === "POST" && action === "drafts") {
    const body = await parseBody(req);
    const sourceDocument = db.documents.find((item) => String(item.id) === String(body.sourceDocumentId));
    if (!sourceDocument) return send(res, 404, { error: "Mənbə sənəd tapılmadı." });
    if (body.documentType !== "eDespatch" && sourceDocument.type !== "sale") {
      return send(res, 409, { error: "Fatura qaralaması yalnız satış sənədindən yaradıla bilər." });
    }
    if (body.documentType === "eDespatch") {
      const activeInvoice = db.eDocuments.documents.find((item) =>
        String(item.sourceDocumentId) === String(sourceDocument.id)
        && ["processing", "completed"].includes(item.status)
        && ["eInvoice", "eArchive", "exportInvoice"].includes(item.documentType)
      );
      if (activeInvoice) {
        return send(res, 409, { error: `${activeInvoice.number || "Fatura"} yaradıldığı üçün bu satışdan yeni e-İrsaliye hazırlana bilməz.` });
      }
    }
    const existing = db.eDocuments.documents.find((item) =>
      item.status === "draft"
      && String(item.sourceDocumentId) === String(sourceDocument.id)
      && item.documentType === body.documentType
    );
    if (existing) return send(res, 200, { data: existing, reused: true });
    let draft;
    try {
      const counterparty = db.counterparties.find((item) => Number(item.id) === Number(sourceDocument.counterpartyId)) ?? null;
      const enrichedSource = eDocumentSourceWithCounterparty(db, sourceDocument);
      const plan = resolveEDocumentPlan(enrichedSource, counterparty ?? {}, db.companySettings.eDocumentSettings);
      if (!plan.availableTypes.includes(body.documentType)) {
        return send(res, 409, { error: `Alıcının mükəlləf reyestri nəticəsinə görə ${body.documentType === "eInvoice" ? "e-Fatura" : body.documentType === "eArchive" ? "e-Arşiv" : "bu sənəd növü"} yaradıla bilməz.` });
      }
      if (body.documentType === "eInvoice" || body.documentType === "eArchive") {
        const conflictingInvoice = db.eDocuments.documents.find((item) =>
          item.status !== "failed"
          && String(item.sourceDocumentId) === String(sourceDocument.id)
          && (item.documentType === "eInvoice" || item.documentType === "eArchive")
          && item.documentType !== body.documentType
        );
        if (conflictingInvoice) {
          return send(res, 409, { error: `Bu satış üçün artıq ${conflictingInvoice.documentType === "eInvoice" ? "e-Fatura" : "e-Arşiv"} yaradılıb; e-Fatura və e-Arşiv birlikdə yaradıla bilməz.` });
        }
      }
      const requestedRelatedIds = new Set(Array.isArray(body.relatedEDocumentIds) ? body.relatedEDocumentIds.map((id) => String(id)) : []);
      const completedDespatches = db.eDocuments.documents.filter((item) =>
        String(item.sourceDocumentId) === String(sourceDocument.id)
        && item.documentType === "eDespatch"
        && item.status === "completed"
        && (requestedRelatedIds.size === 0 || requestedRelatedIds.has(String(item.id)))
      );
      const relatedEDocumentIds = ["eInvoice", "eArchive", "exportInvoice"].includes(body.documentType)
        ? completedDespatches.map((item) => item.id)
        : [];
      draft = buildEDocumentDraft({ id: randomUUID(), sourceDocument: enrichedSource, documentType: body.documentType, relatedEDocumentIds });
      draft.number = nextEDocumentNumber(db, body.documentType, db.companySettings.eDocumentSettings);
      draft.uuid = randomUUID();
      draft.gib = {
        profileId: body.documentType === "eArchive" ? "EARSIVFATURA" : body.documentType === "eDespatch" ? "TEMELIRSALIYE" : body.documentType === "exportInvoice" ? "IHRACAT" : "TEMELFATURA",
        typeCode: body.documentType === "eDespatch"
          ? "SEVK"
          : body.documentType === "exportInvoice"
            ? "ISTISNA"
            : resolveDocumentInvoiceType(enrichedSource),
      };
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : "Qaralama yaradıla bilmədi." });
    }
    db.eDocuments.documents.unshift(draft);
    db.eDocuments.events.unshift({
      id: randomUUID(),
      type: "draft-created",
      eDocumentId: draft.id,
      sourceDocumentId: sourceDocument.id,
      createdAt: draft.createdAt,
    });
    await writeDb(db);
    return send(res, 201, { data: draft, reused: false });
  }
  const documentId = parts[1];
  const operation = parts[2];
  if (req.method === "PATCH" && documentId && !operation) {
    const document = db.eDocuments.documents.find((item) => String(item.id) === String(documentId));
    if (!document) return send(res, 404, { error: "e-Belge tapılmadı." });
    if (document.status === "completed") return send(res, 409, { error: "Göndərilmiş e-Belge dəyişdirilə bilməz." });
    if (document.documentType === "eDespatch") {
      const completedInvoice = db.eDocuments.documents.find((item) =>
        String(item.sourceDocumentId) === String(document.sourceDocumentId)
        && ["processing", "completed"].includes(item.status)
        && ["eInvoice", "eArchive", "exportInvoice"].includes(item.documentType)
      );
      if (completedInvoice) return send(res, 409, { error: `Bu e-İrsaliye ${completedInvoice.number || "fatura"} ilə faturalanıb və artıq dəyişdirilə bilməz.` });
    }
    const body = await parseBody(req);
    const allowedProfiles = document.documentType === "eInvoice"
      ? new Set(["TEMELFATURA", "TICARIFATURA"])
      : document.documentType === "eDespatch"
        ? new Set(["TEMELIRSALIYE"])
        : document.documentType === "eArchive"
          ? new Set(["EARSIVFATURA"])
          : new Set(["IHRACAT"]);
    if (body.profileId && allowedProfiles.has(body.profileId)) {
      document.gib = { ...(document.gib ?? {}), profileId: body.profileId };
    }
    if (body.shipment && document.documentType === "eDespatch") {
      document.snapshot.shipment = {
        ...(document.snapshot.shipment ?? {}),
        actualDespatchDate: String(body.shipment.actualDespatchDate ?? "").slice(0, 10),
        actualDespatchTime: String(body.shipment.actualDespatchTime ?? "").slice(0, 8),
        carrierTaxNumber: String(body.shipment.carrierTaxNumber ?? "").replace(/\D/g, "").slice(0, 11),
        carrierName: String(body.shipment.carrierName ?? "").trim(),
        plate: String(body.shipment.plate ?? "").toUpperCase().replace(/\s/g, "").slice(0, 16),
        driverFirstName: String(body.shipment.driverFirstName ?? "").trim().slice(0, 80),
        driverLastName: String(body.shipment.driverLastName ?? "").trim().slice(0, 80),
        driverNationalId: String(body.shipment.driverNationalId ?? "").replace(/\D/g, "").slice(0, 11),
        deliveryAddress: String(body.shipment.deliveryAddress ?? "").trim().slice(0, 500),
      };
    }
    if (body.exportDetails && document.documentType === "exportInvoice") {
      const gtips = Object.fromEntries(Object.entries(body.exportDetails.gtips ?? {}).map(([key, value]) => [
        String(key).replace(/\D/g, "").slice(0, 4),
        String(value ?? "").replace(/\D/g, "").slice(0, 12),
      ]));
      document.snapshot.exportDetails = {
        ...(document.snapshot.exportDetails ?? {}),
        incoterm: String(body.exportDetails.incoterm ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3),
        transportModeCode: String(body.exportDetails.transportModeCode ?? "").replace(/\D/g, "").slice(0, 2),
        packageTypeCode: String(body.exportDetails.packageTypeCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3),
        packageId: String(body.exportDetails.packageId ?? "").trim().slice(0, 50),
        packageQuantity: Math.max(0, Number(body.exportDetails.packageQuantity ?? 0)),
        exchangeRate: Math.max(0, Number(body.exportDetails.exchangeRate ?? 0)),
        deliveryAddress: String(body.exportDetails.deliveryAddress ?? "").trim().slice(0, 500),
        countryCode: String(body.exportDetails.countryCode ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2),
        countryName: String(body.exportDetails.countryName ?? "").trim().slice(0, 100),
        city: String(body.exportDetails.city ?? "").trim().slice(0, 100),
        gtips,
      };
      document.snapshot.counterparty = {
        ...(document.snapshot.counterparty ?? {}),
        registrationName: String(body.exportDetails.registrationName ?? document.snapshot.counterparty?.name ?? "").trim().slice(0, 200),
        companyId: String(body.exportDetails.companyId ?? "").trim().slice(0, 80),
        address: String(body.exportDetails.buyerAddress ?? document.snapshot.counterparty?.address ?? "").trim().slice(0, 500),
        city: String(body.exportDetails.city ?? "").trim().slice(0, 100),
        countryCode: String(body.exportDetails.countryCode ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2),
        countryName: String(body.exportDetails.countryName ?? "").trim().slice(0, 100),
      };
      document.gib = { ...(document.gib ?? {}), profileId: "IHRACAT", typeCode: "ISTISNA" };
    }
    document.number ||= nextEDocumentNumber(db, document.documentType, db.companySettings.eDocumentSettings);
    document.uuid ||= randomUUID();
    document.updatedAt = new Date().toISOString();
    await writeDb(db);
    return send(res, 200, { data: document });
  }
  if (req.method === "POST" && documentId && operation === "send") {
    const document = db.eDocuments.documents.find((item) => String(item.id) === String(documentId));
    if (!document) return send(res, 404, { error: "e-Belge tapılmadı." });
    if (document.status === "completed") return send(res, 200, { data: document, reused: true });
    const validation = validateEDocumentForSending(document, db.companySettings.eDocumentSettings);
    if (!validation.ready) return send(res, 409, { error: validation.issues.join(" "), validation });
    if (db.companySettings.eDocumentSettings.provider !== "mock") {
      return send(res, 501, { error: "Seçilmiş provayderin canlı göndəriş adapteri hələ aktiv deyil. Test göndərişi üçün AriX Test seçin." });
    }
    const sentAt = new Date().toISOString();
    document.snapshot.supplier = resolveEDocumentSupplier(document, db.companySettings.eDocumentSettings);
    document.number ||= nextEDocumentNumber(db, document.documentType, db.companySettings.eDocumentSettings, new Date(sentAt));
    document.uuid ||= randomUUID();
    queueMockEDocument(document, sentAt);
    db.eDocuments.events.unshift({
      id: randomUUID(),
      type: "document-sent",
      eDocumentId: document.id,
      provider: "mock",
      status: document.status,
      createdAt: sentAt,
    });
    await writeDb(db);
    return send(res, 200, { data: document, testMode: true });
  }
  return notFound(res);
}

const exchangeSourceLabels = {
  tcmb: "TCMB",
  cbar: "AMB / CBAR",
  frankfurter: "Frankfurter / ECB",
  manual: "Manual",
};

const exchangeOffsetDays = {
  instant: 0,
  previousDay: 1,
  twoDaysBefore: 2,
};

function addDays(date, diff) {
  const next = new Date(date);
  next.setDate(next.getDate() + diff);
  return next;
}

function ymd(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function tcmbDatePath(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}/${day}${month}${year}.xml`;
}

function cbarDatePath(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${day}.${month}.${year}`;
}

function xmlText(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`, "i"));
  return match ? match[1].trim() : "";
}

function parseTcmRates(xml, symbols, rateType = "banknote") {
  const rates = {};
  for (const symbol of symbols) {
    const block = xml.match(new RegExp(`<Currency[^>]+CurrencyCode="${symbol}"[^>]*>([\\s\\S]*?)</Currency>`, "i"))?.[1] ?? "";
    if (!block) continue;
    const selling = rateType === "forex"
      ? numberValue(xmlText(block, "ForexSelling") || xmlText(block, "BanknoteSelling") || xmlText(block, "ForexBuying"))
      : numberValue(xmlText(block, "BanknoteSelling") || xmlText(block, "ForexSelling") || xmlText(block, "ForexBuying"));
    if (selling > 0) rates[symbol] = selling;
  }
  return rates;
}

function parseCbarRates(xml, symbols) {
  const rates = {};
  for (const symbol of symbols) {
    if (symbol === "AZN") {
      rates[symbol] = 1;
      continue;
    }
    const block = xml.match(new RegExp(`<Valute[^>]+Code="${symbol}"[^>]*>([\\s\\S]*?)</Valute>`, "i"))?.[1] ?? "";
    if (!block) continue;
    const nominal = numberValue(xmlText(block, "Nominal")) || 1;
    const value = numberValue(xmlText(block, "Value"));
    if (value > 0) rates[symbol] = value / nominal;
  }
  return rates;
}

function uniqueSymbols(symbols) {
  return [...new Set(symbols.map((symbol) => String(symbol).trim().toUpperCase()).filter(Boolean))];
}

function normalizeRatesToBase(data, targetBaseCurrency, requestedSymbols) {
  const sourceBaseCurrency = String(data.baseCurrency || "").toUpperCase();
  const baseCurrency = String(targetBaseCurrency || sourceBaseCurrency).toUpperCase();
  const sourceRates = {
    ...data.rates,
    [sourceBaseCurrency]: 1,
  };
  const baseToSource = sourceRates[baseCurrency];
  if (!baseToSource || !Number.isFinite(baseToSource) || baseToSource <= 0) {
    return {
      ...data,
      sourceBaseCurrency,
      baseCurrency: sourceBaseCurrency,
    };
  }
  const rates = {};
  for (const symbol of requestedSymbols) {
    const normalizedSymbol = String(symbol).trim().toUpperCase();
    if (!normalizedSymbol) continue;
    if (normalizedSymbol === baseCurrency) {
      rates[normalizedSymbol] = 1;
      continue;
    }
    const symbolToSource = sourceRates[normalizedSymbol];
    if (symbolToSource && Number.isFinite(symbolToSource) && symbolToSource > 0) {
      rates[normalizedSymbol] = symbolToSource / baseToSource;
    }
  }
  return {
    ...data,
    sourceBaseCurrency,
    baseCurrency,
    rates,
  };
}

function isTcmPublishedForToday(date) {
  const turkeyTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  const [hour, minute] = turkeyTime.split(":").map(Number);
  return hour > 15 || (hour === 15 && minute >= 30);
}

function tcmbStartOffset(dayMode, offset) {
  if (dayMode === "instant") return isTcmPublishedForToday(new Date()) ? 0 : 1;
  return offset;
}

async function fetchTcmRates(symbols, offset, rateType = "banknote") {
  const today = new Date();
  for (let extra = 0; extra < 8; extra += 1) {
    const date = addDays(today, -(offset + extra));
    const url = offset + extra === 0
      ? "https://www.tcmb.gov.tr/kurlar/today.xml"
      : `https://www.tcmb.gov.tr/kurlar/${tcmbDatePath(date)}`;
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const xml = await response.text();
      const rates = parseTcmRates(xml, symbols, rateType);
      if (Object.keys(rates).length > 0) {
        return {
          source: "tcmb",
          sourceLabel: exchangeSourceLabels.tcmb,
          rateType,
          date: ymd(date),
          requestedOffset: offset,
          fallbackDays: extra,
          baseCurrency: "TRY",
          rates,
          url,
        };
      }
    } catch {
      // Try the previous available TCMB day.
    }
  }
  throw new Error("TCMB məzənnələri alınmadı.");
}

async function fetchCbarRates(symbols, offset) {
  const today = new Date();
  for (let extra = 0; extra < 8; extra += 1) {
    const date = addDays(today, -(offset + extra));
    const url = `https://cbar.az/currencies/${cbarDatePath(date)}.xml`;
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const xml = await response.text();
      const rates = parseCbarRates(xml, symbols);
      if (Object.keys(rates).length > 0) {
        return {
          source: "cbar",
          sourceLabel: exchangeSourceLabels.cbar,
          date: ymd(date),
          requestedOffset: offset,
          fallbackDays: extra,
          baseCurrency: "AZN",
          rates,
          url,
        };
      }
    } catch {
      // Try the previous available AMB/CBAR day.
    }
  }
  throw new Error("AMB məzənnələri alınmadı.");
}

async function fetchFrankfurterRates(symbols, offset) {
  const date = ymd(addDays(new Date(), -offset));
  const wanted = symbols.filter((symbol) => symbol !== "TRY");
  const url = `https://api.frankfurter.app/${date}?from=TRY&to=${encodeURIComponent(wanted.join(","))}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Alternativ məzənnə mənbəyi cavab vermədi.");
  const payload = await response.json();
  const rates = {};
  for (const symbol of wanted) {
    const inverse = Number(payload.rates?.[symbol]);
    if (Number.isFinite(inverse) && inverse > 0) rates[symbol] = 1 / inverse;
  }
  return {
    source: "frankfurter",
    sourceLabel: exchangeSourceLabels.frankfurter,
    date: payload.date ?? date,
    requestedOffset: offset,
    fallbackDays: payload.date === date ? 0 : null,
    baseCurrency: "TRY",
    rates,
    url,
  };
}

async function handleExchangeRates(req, res, url) {
  if (req.method !== "GET") return notFound(res);
  const db = await readDb();
  const settings = {
    ...defaultCompanySettings.exchangeSettings,
    ...(db.companySettings?.exchangeSettings ?? {}),
  };
  const source = url.searchParams.get("source") || settings.source || "tcmb";
  const dayMode = url.searchParams.get("dayMode") || settings.documentRateDay || "previousDay";
  const tcmbRateType = url.searchParams.get("tcmbRateType") || settings.tcmbRateType || "banknote";
  const baseCurrency = String(url.searchParams.get("baseCurrency") || settings.baseCurrency || "TRY").toUpperCase();
  const offset = Number(url.searchParams.get("offset") ?? exchangeOffsetDays[dayMode] ?? 1);
  const symbols = uniqueSymbols(url.searchParams.get("symbols")?.split(",") ?? settings.symbols ?? ["USD", "EUR", "AZN"]);
  const fetchSymbols = uniqueSymbols([...symbols, baseCurrency]);
  try {
    if (source === "manual") {
      const manualRates = { ...(settings.manualRates ?? {}) };
      for (const symbol of symbols) {
        if (symbol === baseCurrency) manualRates[symbol] = 1;
      }
      return send(res, 200, {
        data: {
          source: "manual",
          sourceLabel: exchangeSourceLabels.manual,
          date: ymd(new Date()),
          requestedOffset: offset,
          fallbackDays: 0,
          sourceBaseCurrency: baseCurrency,
          baseCurrency,
          rates: manualRates,
          url: "",
        },
      });
    }
    const effectiveOffset = source === "tcmb" ? tcmbStartOffset(dayMode, offset) : offset;
    const data = source === "frankfurter"
      ? await fetchFrankfurterRates(fetchSymbols, effectiveOffset)
      : source === "cbar"
        ? await fetchCbarRates(fetchSymbols, effectiveOffset)
        : await fetchTcmRates(fetchSymbols, effectiveOffset, tcmbRateType);
    return send(res, 200, { data: normalizeRatesToBase(data, baseCurrency, symbols) });
  } catch (error) {
    return send(res, 502, { error: error instanceof Error ? error.message : "Məzənnə alınmadı." });
  }
}

function numberValue(value) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function collectDocumentContainers(db) {
  const containers = [];
  for (const document of db.documents ?? []) {
    if (document.type !== "purchase") continue;
    const bondedContainers = Array.isArray(document.bondedStock?.containers) ? document.bondedStock.containers : [];
    for (const container of bondedContainers) {
      const number = String(container.number ?? "").trim();
      if (!number) continue;
      let qty = 0;
      let netKg = 0;
      let grossKg = 0;
      let rollCount = 0;
      const productIds = new Set();
      const productQuantities = {};
      for (const pallet of container.pallets ?? []) {
        for (const roll of pallet.rolls ?? []) {
          const rollQty = numberValue(roll.qty);
          qty += rollQty;
          netKg += numberValue(roll.netKg);
          grossKg += numberValue(roll.grossKg);
          rollCount += 1;
          if (roll.productId) {
            const productId = Number(roll.productId);
            productIds.add(productId);
            productQuantities[productId] = numberValue(productQuantities[productId]) + rollQty;
          }
        }
      }
      containers.push({
        key: `${document.id}:${number}`,
        number,
        documentId: document.id,
        documentDate: document.documentDate ?? document.createdAt,
        invoice: container.invoice ?? "",
        customsStatus: container.customsStatus ?? "",
        palletCount: Array.isArray(container.pallets) ? container.pallets.length : 0,
        rollCount,
        qty,
        netKg,
        grossKg,
        productIds: Array.from(productIds),
        productQuantities,
      });
    }
  }
  return containers;
}

function palletAvailability(pallet, options = {}) {
  const excludeRollIds = options.excludeRollIds ?? new Set();
  const currentMovementDocumentId = String(options.currentMovementDocumentId ?? "");
  const palletRolls = Array.isArray(pallet.rolls) ? pallet.rolls : [];
  const rolls = palletRolls.filter((roll) => {
    if (excludeRollIds.has(String(roll.id))) return false;
    const status = String(roll.status ?? "");
    const belongsToCurrentDocument = currentMovementDocumentId
      && String(roll.movementDocumentId ?? "") === currentMovementDocumentId;
    return belongsToCurrentDocument || !["reserved", "moved", "exported"].includes(status);
  });
  const productIds = new Set(rolls.map((roll) => Number(roll.productId)).filter(Boolean));
  const hasExcludedRolls = palletRolls.some((roll) => excludeRollIds.has(String(roll.id)));
  const palletStatus = hasExcludedRolls
    ? "open"
    : pallet.palletStatus === "open" || pallet.palletStatus === "closed"
    ? pallet.palletStatus
    : productIds.size > 1
      ? "open"
      : "closed";
  return { rolls, productIds, palletStatus, mixed: productIds.size > 1 };
}

function collectAvailableStockUnits(db, options = {}) {
  const containers = [];
  for (const document of db.documents ?? []) {
    if (document.type !== "purchase" || document.posted === false) continue;
    for (const container of document.bondedStock?.containers ?? []) {
      if (container.customsStatus && container.customsStatus !== "bonded") continue;
      const pallets = [];
      for (const pallet of container.pallets ?? []) {
        const availability = palletAvailability(pallet, options);
        if (availability.rolls.length === 0) continue;
        pallets.push({
          id: pallet.id,
          number: pallet.number,
          status: availability.palletStatus,
          mixed: availability.mixed,
          rolls: availability.rolls.map((roll) => ({
            ...roll,
            qtyValue: numberValue(roll.qty),
            productId: Number(roll.productId),
          })),
        });
      }
      if (pallets.length === 0) continue;
      containers.push({
        key: `${document.id}:${container.number}`,
        documentId: document.id,
        declaration: container.invoice || container.number || "",
        number: container.number || "",
        pallets,
      });
    }
  }
  return containers;
}

function groupMovementSelection(containers, selectedRolls) {
  const grouped = [];
  for (const container of containers) {
    const selectedInContainer = selectedRolls.filter((item) => item.containerKey === container.key);
    if (selectedInContainer.length === 0) continue;
    const pallets = container.pallets
      .map((pallet) => {
        const rolls = selectedInContainer.filter((item) => item.palletId === pallet.id);
        if (rolls.length === 0) return null;
        return {
          id: pallet.id,
          number: pallet.number,
          status: pallet.status,
          mixed: pallet.mixed,
          fullPallet: rolls.length === pallet.rolls.length,
          selectedQty: rolls.reduce((sum, roll) => sum + roll.qty, 0),
          rollCount: rolls.length,
          rolls,
        };
      })
      .filter(Boolean);
    grouped.push({
      key: container.key,
      documentId: container.documentId,
      declaration: container.declaration,
      number: container.number,
      selectedQty: pallets.reduce((sum, pallet) => sum + pallet.selectedQty, 0),
      palletCount: pallets.length,
      rollCount: pallets.reduce((sum, pallet) => sum + pallet.rollCount, 0),
      pallets,
    });
  }
  return grouped;
}

function movementSelectionWithFullPallets(db, document) {
  const selection = document.movementSelection;
  if (!selection?.containers?.length) return selection;
  return {
    ...selection,
    containers: selection.containers.map((selectedContainer) => {
      const sourceDocument = db.documents.find((item) => String(item.id) === String(selectedContainer.documentId));
      const sourceContainer = sourceDocument?.bondedStock?.containers?.find((item) =>
        String(item.id) === String(selectedContainer.key)
        || String(item.number) === String(selectedContainer.number)
        || `${sourceDocument?.id}:${item.number}` === String(selectedContainer.key)
      );
      return {
        ...selectedContainer,
        pallets: (selectedContainer.pallets ?? []).map((selectedPallet) => {
          const sourcePallet = sourceContainer?.pallets?.find((item) => String(item.id) === String(selectedPallet.id));
          const selectedIds = new Set((selectedPallet.rolls ?? []).map((roll) => String(roll.rollId ?? roll.id)));
          const sourceRolls = sourcePallet?.rolls ?? [];
          return {
            ...selectedPallet,
            fullPallet: sourceRolls.length > 0 && sourceRolls.every((roll) => selectedIds.has(String(roll.id))),
          };
        }),
      };
    }),
  };
}

function buildMovementAlternative(containers, lines, strategyId, allowPartial = false) {
  const selectedRolls = [];
  let openRolls = 0;
  let mixedRolls = 0;
  let closedPallets = 0;

  for (const line of lines) {
    const lineMode = line.mode === "fullPallet" ? "fullPallet" : line.mode === "rollCount" ? "rollCount" : "meters";
    let remaining = Math.max(0, numberValue(line.qty));
    if (remaining <= 0) continue;

    if (lineMode === "fullPallet") {
      const requestedPallets = Math.max(1, Math.floor(remaining));
      let selectedPallets = 0;
      const pallets = containers
        .flatMap((container) => container.pallets.map((pallet) => ({ container, pallet })))
        .filter(({ pallet }) => pallet.status === "closed" && pallet.rolls.length > 0 && pallet.rolls.every((roll) => roll.productId === line.productId))
        .sort((a, b) => a.container.key.localeCompare(b.container.key));
      for (const { container, pallet } of pallets) {
        if (selectedPallets >= requestedPallets) break;
        selectedPallets += 1;
        closedPallets += 1;
        for (const roll of pallet.rolls) {
          selectedRolls.push({
            sourceDocumentId: container.documentId,
            containerKey: container.key,
            containerNumber: container.number,
            declaration: container.declaration,
            palletId: pallet.id,
            palletNumber: pallet.number,
            palletStatus: pallet.status,
            rollId: roll.id,
            rollNo: roll.rollNo,
            productId: roll.productId,
            qty: roll.qtyValue,
            width: roll.width,
            thickness: roll.thickness,
            netKg: roll.netKg,
            grossKg: roll.grossKg,
          });
        }
      }
      if (selectedPallets < requestedPallets && !allowPartial) return null;
    } else {
      const rolls = containers
        .flatMap((container) => container.pallets.flatMap((pallet) => pallet.rolls
          .filter((roll) => roll.productId === line.productId)
          .map((roll) => ({ container, pallet, roll }))))
        .sort((a, b) => {
          const aPriority = (a.pallet.status === "open" ? 0 : 20) + (a.pallet.mixed ? 0 : 5);
          const bPriority = (b.pallet.status === "open" ? 0 : 20) + (b.pallet.mixed ? 0 : 5);
          return aPriority - bPriority || Math.abs(a.roll.qtyValue - remaining) - Math.abs(b.roll.qtyValue - remaining);
        });
      for (const { container, pallet, roll } of rolls) {
        if (remaining <= 0) break;
        if (pallet.mixed) mixedRolls += 1;
        else if (pallet.status === "open") openRolls += 1;
        selectedRolls.push({
          sourceDocumentId: container.documentId,
          containerKey: container.key,
          containerNumber: container.number,
          declaration: container.declaration,
          palletId: pallet.id,
          palletNumber: pallet.number,
          palletStatus: pallet.status,
          rollId: roll.id,
          rollNo: roll.rollNo,
          productId: roll.productId,
          qty: roll.qtyValue,
          width: roll.width,
          thickness: roll.thickness,
          netKg: roll.netKg,
          grossKg: roll.grossKg,
        });
        remaining -= lineMode === "rollCount" ? 1 : roll.qtyValue;
      }
    }
    if (lineMode !== "fullPallet" && remaining > 0 && !allowPartial) return null;
  }

  if (selectedRolls.length === 0) return null;

  const lineResults = lines.map((line) => {
    const lineRolls = selectedRolls.filter((roll) => roll.productId === line.productId);
    const selectedQty = lineRolls.reduce((sum, roll) => sum + roll.qty, 0);
    const selectedRollCount = lineRolls.length;
    const selectedPalletCount = new Set(lineRolls.map((roll) => `${roll.containerKey}:${roll.palletId}`)).size;
    const requested = numberValue(line.qty);
    const complete = line.mode === "fullPallet"
      ? selectedPalletCount >= Math.max(1, Math.floor(requested))
      : line.mode === "rollCount"
        ? selectedRollCount >= Math.max(1, Math.floor(requested))
        : selectedQty >= requested;
    return {
      ...line,
      selectedQty,
      selectedRollCount,
      selectedPalletCount,
      shortageQty: line.mode === "meters" ? Math.max(0, requested - selectedQty) : 0,
      shortageRollCount: line.mode === "rollCount" ? Math.max(0, Math.floor(requested) - selectedRollCount) : 0,
      shortagePalletCount: line.mode === "fullPallet" ? Math.max(0, Math.floor(requested) - selectedPalletCount) : 0,
      complete,
    };
  });
  const incomplete = lineResults.some((line) => !line.complete);
  if (incomplete && !allowPartial) return null;

  const requestedQty = lines
    .filter((line) => line.mode === "meters")
    .reduce((sum, line) => sum + numberValue(line.qty), 0);
  const selectedQty = selectedRolls.reduce((sum, roll) => sum + roll.qty, 0);
  const overage = lines.reduce((sum, line) => {
    if (line.mode !== "meters") return sum;
    const lineSelected = selectedRolls.filter((roll) => roll.productId === line.productId).reduce((total, roll) => total + roll.qty, 0);
    return sum + Math.max(0, lineSelected - numberValue(line.qty));
  }, 0);
  const grouped = groupMovementSelection(containers, selectedRolls);
  const declarationCount = new Set(grouped.map((container) => container.declaration || container.number)).size;
  const palletCount = new Set(selectedRolls.map((roll) => `${roll.containerKey}:${roll.palletId}`)).size;
  const fulfillmentRatio = lineResults.reduce((sum, line) => {
    const requested = Math.max(1, numberValue(line.qty));
    const fulfilled = line.mode === "fullPallet"
      ? line.selectedPalletCount
      : line.mode === "rollCount"
        ? line.selectedRollCount
        : Math.min(requested, line.selectedQty);
    return sum + Math.min(1, fulfilled / requested);
  }, 0) / Math.max(1, lineResults.length);
  const score = (incomplete ? 1000000000 + Math.round((1 - fulfillmentRatio) * 1000000000) : 0)
    + declarationCount * 100000
    + grouped.length * 10000
    + overage * 10
    + palletCount;
  const oneDeclaration = declarationCount === 1;
  const declarationLabel = oneDeclaration ? grouped[0]?.declaration || grouped[0]?.number : "";
  const modeSet = new Set(lines.map((line) => line.mode));
  const mode = modeSet.size > 1 ? "mixed" : lines[0]?.mode ?? "meters";
  const reasons = [];
  const rollSources = [];
  if (openRolls > 0) rollSources.push(`${openRolls} rulo açıq paletlərdən`);
  if (mixedRolls > 0) rollSources.push(`${mixedRolls} rulo qarışıq paletlərdən`);
  if (rollSources.length > 0) reasons.push(`${rollSources.join(", ")} seçildi.`);
  if (closedPallets > 0) reasons.push(`${closedPallets} bağlı palet seçildi; açıq paletlərə toxunulmadı.`);
  if (incomplete) reasons.push("Tələb tam qarşılanmır; mövcud stokun ən yaxın miqdarı göstərilir.");
  return {
    id: strategyId,
    mode,
    title: oneDeclaration ? `Eyni bəyannamə · ${declarationLabel}` : `${declarationCount} bəyannaməli seçim`,
    reason: reasons.join(" "),
    declarationCount,
    containerCount: grouped.length,
    palletCount,
    rollCount: selectedRolls.length,
    requestedQty,
    selectedQty,
    overage,
    incomplete,
    shortageCount: lineResults.filter((line) => !line.complete).length,
    score,
    containers: grouped,
    lines: lineResults,
  };
}

function createMovementSuggestions(db, body) {
  const lines = (Array.isArray(body.lines) ? body.lines : [])
    .map((line) => ({
      productId: Number(line.productId),
      qty: numberValue(line.qty),
      name: String(line.name ?? ""),
      mode: line.mode === "fullPallet" ? "fullPallet" : line.mode === "rollCount" ? "rollCount" : "meters",
    }))
    .filter((line) => line.productId && line.qty > 0);
  if (lines.length === 0) return [];
  const excludeRollIds = new Set((Array.isArray(body.excludeRollIds) ? body.excludeRollIds : []).map(String));
  const allContainers = collectAvailableStockUnits(db, {
    excludeRollIds,
    currentMovementDocumentId: body.currentMovementDocumentId,
  });
  const alternatives = [];

  for (const container of allContainers) {
    const alternative = buildMovementAlternative([container], lines, `single:${container.key}`);
    if (alternative) alternatives.push(alternative);
  }
  const allAlternative = buildMovementAlternative(allContainers, lines, "combined");
  if (allAlternative) alternatives.push(allAlternative);

  if (alternatives.length === 0) {
    for (const container of allContainers) {
      const alternative = buildMovementAlternative([container], lines, `partial:single:${container.key}`, true);
      if (alternative) alternatives.push(alternative);
    }
    const allPartialAlternative = buildMovementAlternative(allContainers, lines, "partial:combined", true);
    if (allPartialAlternative) alternatives.push(allPartialAlternative);
  }

  const unique = new Map();
  alternatives
    .sort((a, b) => a.score - b.score)
    .forEach((alternative) => {
      const fingerprint = alternative.containers
        .flatMap((container) => container.pallets.flatMap((pallet) => pallet.rolls.map((roll) => roll.rollId)))
        .sort()
        .join(":");
      if (!unique.has(fingerprint)) unique.set(fingerprint, alternative);
    });
  return Array.from(unique.values()).slice(0, 3).map((alternative, index) => ({
    ...alternative,
    recommended: index === 0,
  }));
}

function markMovementSelection(db, document) {
  if (document.deferStockUntilDelivery === true) return;
  const selectedContainers = document.movementSelection?.containers;
  const isTrackedExit = document.type === "movement" || (document.type === "sale" && (document.saleMode === "export" || document.exportMode));
  if (!isTrackedExit || !Array.isArray(selectedContainers)) return;
  const status = document.posted === false ? "reserved" : document.type === "sale" ? "exported" : "moved";
  for (const selectedContainer of selectedContainers) {
    const source = db.documents.find((item) => String(item.id) === String(selectedContainer.documentId));
    const container = source?.bondedStock?.containers?.find((item) => String(item.number) === String(selectedContainer.number));
    if (!container) continue;
    for (const selectedPallet of selectedContainer.pallets ?? []) {
      const pallet = container.pallets?.find((item) => String(item.id) === String(selectedPallet.id));
      if (!pallet) continue;
      for (const selectedRoll of selectedPallet.rolls ?? []) {
        const roll = pallet.rolls?.find((item) => String(item.id) === String(selectedRoll.rollId));
        if (!roll) continue;
        roll.status = status;
        roll.movementDocumentId = document.id;
        roll.movedTo = document.type === "sale" ? document.counterpartyName ?? "İxracat" : document.toAccount ?? "";
      }
      if (pallet.rolls?.every((roll) => ["moved", "exported"].includes(String(roll.status ?? "")))) pallet.palletStatus = document.type === "sale" ? "exported" : "moved";
      else if (pallet.rolls?.some((roll) => ["reserved", "moved", "exported"].includes(String(roll.status ?? "")))) pallet.palletStatus = "open";
    }
  }
}

function refreshPalletMovementStatus(pallet) {
  const rolls = Array.isArray(pallet.rolls) ? pallet.rolls : [];
  if (rolls.length > 0 && rolls.every((roll) => ["moved", "exported"].includes(String(roll.status ?? "")))) {
    pallet.palletStatus = "moved";
    return;
  }
  if (rolls.some((roll) => ["reserved", "moved", "exported"].includes(String(roll.status ?? "")))) {
    pallet.palletStatus = "open";
    return;
  }
  const productIds = new Set(rolls.map((roll) => Number(roll.productId)).filter(Boolean));
  pallet.palletStatus = productIds.size > 1 ? "open" : "closed";
}

function releaseMovementSelection(db, document) {
  if (document?.deferStockUntilDelivery === true) return;
  const isTrackedExit = document?.type === "movement" || (document?.type === "sale" && (document.saleMode === "export" || document.exportMode));
  if (!isTrackedExit) return;
  for (const selectedContainer of document.movementSelection?.containers ?? []) {
    const source = db.documents.find((item) => String(item.id) === String(selectedContainer.documentId));
    const container = source?.bondedStock?.containers?.find((item) => String(item.number) === String(selectedContainer.number));
    if (!container) continue;
    for (const selectedPallet of selectedContainer.pallets ?? []) {
      const pallet = container.pallets?.find((item) => String(item.id) === String(selectedPallet.id));
      if (!pallet) continue;
      for (const selectedRoll of selectedPallet.rolls ?? []) {
        const roll = pallet.rolls?.find((item) => String(item.id) === String(selectedRoll.rollId));
        if (!roll || String(roll.movementDocumentId ?? "") !== String(document.id)) continue;
        roll.status = "available";
        delete roll.movementDocumentId;
        delete roll.movedTo;
      }
      refreshPalletMovementStatus(pallet);
    }
  }
}

function reverseMovementStock(db, document) {
  if (document?.posted === false || document?.deferStockUntilDelivery === true) return;
  if (document?.type === "sale" && (document.saleMode === "export" || document.exportMode)) {
    const account = normalizeWarehouse(db, document.account);
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      const qty = numberValue(line.qty);
      if (!product || product.type === "service" || qty <= 0) continue;
      changeStock(product, account, qty);
    }
    return;
  }
  if (document?.type !== "movement") return;
  const from = normalizeWarehouse(db, document.fromAccount ?? document.account);
  const to = normalizeWarehouse(db, document.toAccount ?? "ERSA ANTREPO");
  for (const line of document.lines ?? []) {
    const product = db.products.find((item) => Number(item.id) === Number(line.productId));
    const qty = numberValue(line.qty);
    if (!product || product.type === "service" || qty <= 0) continue;
    changeStock(product, to, -qty);
    changeStock(product, from, qty);
  }
}

function reverseRegularSaleStock(db, document) {
  if (document?.posted === false || document?.deferStockUntilDelivery === true || document?.type !== "sale" || document.saleMode === "export" || document.exportMode) return;
  const account = normalizeWarehouse(db, document.account);
  for (const line of document.lines ?? []) {
    const product = db.products.find((item) => Number(item.id) === Number(line.productId));
    const qty = numberValue(line.qty);
    if (!product || product.type === "service" || qty <= 0) continue;
    changeStock(product, account, qty);
  }
  for (const measurement of document.rollMeasurements ?? []) {
    const product = db.products.find((item) => Number(item.id) === Number(measurement.productId));
    if (!product || product.type === "service") continue;
    changeStock(product, account, -numberValue(measurement.variance));
  }
}

function hasMovementSelection(document) {
  return Array.isArray(document?.movementSelection?.containers) && document.movementSelection.containers.length > 0;
}

function validateMovementSelection(db, document) {
  const isTrackedExit = document?.type === "movement" || (document?.type === "sale" && (document.saleMode === "export" || document.exportMode));
  if (!isTrackedExit || !hasMovementSelection(document)) return { ok: true };
  for (const selectedContainer of document.movementSelection.containers) {
    const source = db.documents.find((item) => String(item.id) === String(selectedContainer.documentId));
    const container = source?.bondedStock?.containers?.find((item) =>
      String(item.number) === String(selectedContainer.number)
      || String(item.id) === String(selectedContainer.key)
      || `${source?.id}:${item.number}` === String(selectedContainer.key)
    );
    if (!container) return { ok: false, error: `Seçilmiş konteyner tapılmadı: ${selectedContainer.number ?? selectedContainer.key}` };
    for (const selectedPallet of selectedContainer.pallets ?? []) {
      const pallet = container.pallets?.find((item) => String(item.id) === String(selectedPallet.id));
      if (!pallet) return { ok: false, error: `Seçilmiş palet tapılmadı: ${selectedPallet.number ?? selectedPallet.id}` };
      for (const selectedRoll of selectedPallet.rolls ?? []) {
        const roll = pallet.rolls?.find((item) => String(item.id) === String(selectedRoll.rollId ?? selectedRoll.id));
        if (!roll) return { ok: false, error: `Seçilmiş rulo tapılmadı: ${selectedRoll.rollNo ?? selectedRoll.rollId}` };
        const status = String(roll.status ?? "");
        const belongsToDocument = String(roll.movementDocumentId ?? "") === String(document.id ?? "");
        if (["reserved", "moved", "exported"].includes(status) && !belongsToDocument) {
          return { ok: false, error: `${roll.rollNo ?? "Rulo"} başqa sənəddə istifadə olunub` };
        }
      }
    }
  }
  return { ok: true };
}

function createTestMovementPurchases(db) {
  const batch = "smart-movement-v2";
  const obsoleteDocuments = db.documents.filter((document) =>
    String(document.testBatch ?? "").startsWith("smart-movement-") && document.testBatch !== batch
  );
  for (const document of obsoleteDocuments) {
    const warehouse = normalizeWarehouse(db, document.account);
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      if (!product) continue;
      const current = productStock(product, warehouse);
      product.warehouses[warehouse] = Math.max(0, current - numberValue(line.qty));
    }
  }
  if (obsoleteDocuments.length > 0) {
    const obsoleteIds = new Set(obsoleteDocuments.map((document) => String(document.id)));
    db.documents = db.documents.filter((document) =>
      !obsoleteIds.has(String(document.id)) && !obsoleteIds.has(String(document.linkedDocumentId ?? ""))
    );
  }
  const existing = db.documents.filter((document) => document.testBatch === batch);
  if (existing.length >= 10) return existing;
  const testProductNames = [
    "HG Beyaz Parlaq",
    "HG Beyaz Mat",
    "HG Antrasit",
    "HG Kumsal",
    "HG Fume",
    "HG Siyah",
    "Soft Touch Beyaz",
    "Soft Touch Koyu Vizon",
    "Soft Touch Aciq Gri",
    "Folyo Satin Inci",
    "Folyo Satin Beyaz",
    "Folyo Satin Kaya Gri",
  ];
  for (const [index, name] of testProductNames.entries()) {
    if (db.products.some((product) => product.name === name)) continue;
    db.products.push({
      id: nextNumericId(db.products),
      name,
      code: `TEST-${String(index + 1).padStart(3, "0")}`,
      sku: `ARIX-${String(index + 1).padStart(3, "0")}`,
      type: "product",
      unit: "mt",
      salePrice: Number((3.2 + index * 0.15).toFixed(2)),
      cost: Number((1.8 + index * 0.1).toFixed(2)),
      warehouses: { antrepo: 0, depo: 0 },
      active: true,
      testBatch: batch,
      createdAt: new Date().toISOString(),
    });
  }
  const products = db.products.filter((product) => product.type !== "service").slice(0, 12);
  const productSets = [
    [0, 1, 2],
    [0, 1, 3],
    [2, 3, 4],
    [3, 4, 5],
    [5, 6, 7],
    [6, 7, 8],
    [8, 9, 10],
    [9, 10, 11],
    [0, 6, 11],
    [2, 5, 9],
  ];
  let supplier = db.counterparties.find((item) => item.kind === "supplier");
  if (!supplier) {
    supplier = {
      id: nextNumericId(db.counterparties),
      kind: "supplier",
      name: "ARIX TEST TƏCHİZATÇI",
      phone: "",
      email: "",
      address: "TEST",
      balance: 0,
      owner: "Arif Mahmud",
      testBatch: batch,
      createdAt: new Date().toISOString(),
    };
    db.counterparties.push(supplier);
  }
  const created = [];

  for (let documentIndex = existing.length; documentIndex < 10; documentIndex += 1) {
    const containerProducts = productSets[documentIndex].map((productIndex) => products[productIndex]).filter(Boolean);
    const lineTotals = new Map();
    const pallets = Array.from({ length: 16 }, (_, palletIndex) => {
      const isOpenMixed = palletIndex < 4;
      const closedProduct = containerProducts[(palletIndex - 4 + containerProducts.length) % containerProducts.length];
      const rolls = Array.from({ length: 16 }, (_, rollIndex) => {
        const product = isOpenMixed
          ? containerProducts[rollIndex % containerProducts.length]
          : closedProduct;
        const qty = [100, 110, 120][(documentIndex + palletIndex + rollIndex) % 3];
        lineTotals.set(product.id, (lineTotals.get(product.id) ?? 0) + qty);
        return {
          id: randomUUID(),
          productId: product.id,
          rollNo: `T${String(documentIndex + 1).padStart(2, "0")}-P${String(palletIndex + 1).padStart(2, "0")}-R${String(rollIndex + 1).padStart(2, "0")}`,
          width: String([1220, 1250, 1400][rollIndex % 3]),
          thickness: String([0.3, 0.35][rollIndex % 2]),
          qty: String(qty),
          netKg: "",
          grossKg: "",
          status: "available",
        };
      });
      return {
        id: randomUUID(),
        number: `${isOpenMixed ? "Açıq qarışıq" : "Bağlı"} palet ${String(palletIndex + 1).padStart(2, "0")}`,
        palletStatus: isOpenMixed ? "open" : "closed",
        rolls,
      };
    });
    const lines = Array.from(lineTotals.entries()).map(([productId, qty]) => {
      const product = products.find((item) => item.id === productId);
      return {
        productId,
        name: product?.name ?? "",
        code: product?.code ?? "",
        sku: product?.sku ?? "",
        unit: product?.unit ?? "mt",
        variant: "Standart",
        qty,
        price: Number(product?.cost ?? 0),
        discount: 0,
        total: qty * Number(product?.cost ?? 0),
      };
    });
    const document = {
      id: randomUUID(),
      type: "purchase",
      posted: true,
      status: "posted",
      workflowStatus: "closed",
      documentDate: new Date(2026, 4, 1 + documentIndex, 9, 0).toISOString(),
      createdAt: new Date().toISOString(),
      account: "ERSA ANTREPO",
      counterpartyId: supplier?.id ?? null,
      counterpartyName: supplier?.name ?? "TEST TƏCHİZATÇI",
      author: "Arif Mahmud",
      total: lines.reduce((sum, line) => sum + line.total, 0),
      lines,
      testBatch: batch,
      testLabel: `Ağıllı yerdəyişmə testi ${documentIndex + 1}`,
      bondedStock: {
        mode: "container-pallet-roll",
        destination: "ERSA ANTREPO",
        containers: [{
          id: randomUUID(),
          number: `TEST-CONT-${String(documentIndex + 1).padStart(3, "0")}`,
          invoice: `BƏY-2026-${String(documentIndex + 1).padStart(3, "0")}`,
          customsStatus: "bonded",
          pallets,
        }],
        summary: {
          containerCount: 1,
          palletCount: 16,
          rollCount: 256,
          qty: lines.reduce((sum, line) => sum + line.qty, 0),
          netKg: 0,
          grossKg: 0,
        },
      },
    };
    const result = applyDocumentStock(db, document);
    if (!result.ok) throw new Error(result.error);
    db.documents.unshift(document);
    created.push(document);
  }
  return [...created, ...existing];
}

async function handleMovementSuggestions(req, res) {
  const db = await readDb();
  if (req.method !== "POST") return notFound(res);
  const body = await parseBody(req);
  return send(res, 200, { data: createMovementSuggestions(db, body) });
}

async function handleSaleRollSuggestion(req, res) {
  const db = await readDb();
  if (req.method !== "POST") return notFound(res);
  const body = await parseBody(req);
  const trackedLines = (Array.isArray(body.lines) ? body.lines : []).filter((line) => {
    const product = db.products.find((item) => Number(item.id) === Number(line.productId));
    return product && product.type !== "service";
  });
  return send(res, 200, { data: createAutomaticSaleRollSelection(db, { ...body, lines: trackedLines }) });
}

async function handleTestMovementPurchases(req, res) {
  const db = await readDb();
  if (req.method !== "POST") return notFound(res);
  const documents = createTestMovementPurchases(db);
  await writeDb(db);
  return send(res, 201, {
    count: documents.length,
    data: documents.map((document) => ({ id: document.id, label: document.testLabel, container: document.bondedStock?.containers?.[0]?.number })),
  });
}

function applyLandedCost(db, document) {
  const link = document.costLink;
  if (document.posted === false) return [];
  if (document.type !== "cashOut" || !link?.enabled) return [];
  const amount = Math.abs(numberValue(document.amount ?? document.total));
  if (amount <= 0) return [];

  const linkedContainers = Array.isArray(link.containers) ? link.containers : [];
  const linkedKeys = new Set([
    ...(Array.isArray(link.containerKeys) ? link.containerKeys : []),
    ...linkedContainers.map((item) => String(item.key ?? "")).filter(Boolean),
  ]);
  const linkedNumbers = new Set(linkedContainers.map((item) => String(item.number ?? "")).filter(Boolean));
  const containers = collectDocumentContainers(db).filter((container) =>
    linkedKeys.has(container.key) || linkedNumbers.has(container.number)
  );
  const totalQty = containers.reduce((sum, container) => sum + Math.max(0, container.qty), 0);
  if (containers.length === 0 || totalQty <= 0) return [];

  const category = String(link.category ?? document.category ?? "Maya xərci");
  const adjustments = containers.map((container) => {
    const ratio = container.qty / totalQty;
    const allocatedAmount = Number((amount * ratio).toFixed(4));
    const unitCost = container.qty > 0 ? Number((allocatedAmount / container.qty).toFixed(6)) : 0;
    const productAllocations = Object.entries(container.productQuantities ?? {}).map(([productId, productQty]) => {
      const qtyValue = numberValue(productQty);
      const productAmount = container.qty > 0 ? Number((allocatedAmount * (qtyValue / container.qty)).toFixed(4)) : 0;
      return {
        productId: Number(productId),
        qty: qtyValue,
        amount: productAmount,
        unitCost: qtyValue > 0 ? Number((productAmount / qtyValue).toFixed(6)) : 0,
      };
    });
    return {
      id: randomUUID(),
      documentId: document.id,
      sourceDocumentType: document.type,
      documentDate: document.documentDate ?? document.createdAt,
      category,
      amount: allocatedAmount,
      totalExpense: amount,
      ratio: Number(ratio.toFixed(6)),
      containerKey: container.key,
      containerNumber: container.number,
      purchaseDocumentId: container.documentId,
      baseQty: container.qty,
      netKg: container.netKg,
      grossKg: container.grossKg,
      unitCost,
      productAllocations,
      formula: `${allocatedAmount.toFixed(2)} / ${container.qty.toFixed(2)} = ${unitCost.toFixed(4)}`,
      appliesFrom: document.documentDate ?? document.createdAt,
      createdAt: new Date().toISOString(),
    };
  });
  document.costAllocations = adjustments;
  document.relationshipType = "landedCost";
  db.landedCostAdjustments.unshift(...adjustments);
  const affectedPurchaseIds = new Set(adjustments.map((item) => String(item.purchaseDocumentId)));
  for (const purchaseId of affectedPurchaseIds) {
    const purchaseDocument = db.documents.find((item) => String(item.id) === purchaseId && item.type === "purchase");
    if (!purchaseDocument) continue;
    for (const line of purchaseDocument.lines ?? []) {
      const productId = Number(line.productId);
      const lineQty = numberValue(line.qty);
      const extraAmount = db.landedCostAdjustments
        .filter((item) => String(item.purchaseDocumentId) === purchaseId)
        .flatMap((item) => item.productAllocations ?? [])
        .filter((item) => Number(item.productId) === productId)
        .reduce((sum, item) => sum + numberValue(item.amount), 0);
      const directPurchasePrice = numberValue(line.directPurchasePrice ?? line.price);
      const additionalUnitCost = lineQty > 0 ? extraAmount / lineQty : 0;
      line.directPurchasePrice = directPurchasePrice;
      line.additionalUnitCost = Number(additionalUnitCost.toFixed(6));
      line.unitCost = Number((directPurchasePrice + additionalUnitCost).toFixed(6));
      line.costTotal = Number((lineQty * line.unitCost).toFixed(4));
    }
  }
  const newExpenseByProduct = new Map();
  adjustments.flatMap((item) => item.productAllocations ?? []).forEach((item) => {
    const productId = Number(item.productId);
    newExpenseByProduct.set(productId, (newExpenseByProduct.get(productId) ?? 0) + numberValue(item.amount));
  });
  for (const [productId, expenseAmount] of newExpenseByProduct) {
    const product = db.products.find((item) => Number(item.id) === Number(productId));
    if (!product) continue;
    const stockQty = productTotalStock(product);
    if (stockQty <= 0) continue;
    const previousCost = product.cost;
    product.cost = Number((numberValue(product.cost ?? product.purchasePrice) + expenseAmount / stockQty).toFixed(6));
    appendProductPriceHistory(db, {
      productId,
      action: "Maya dəyəri yeniləndi",
      detail: `${category} · ${String(document.id ?? "").slice(0, 8)}`,
      source: "landedCost",
      documentId: document.id,
      at: document.documentDate ?? document.createdAt,
      changes: [
        { field: "Orta maya dəyəri", oldValue: previousCost, newValue: product.cost },
      ],
    });
  }
  return adjustments;
}

function paymentDirectionForDocument(type) {
  if (type === "sale" || type === "purchaseReturn") return "in";
  if (type === "purchase" || type === "saleReturn") return "out";
  return "";
}

function sourceDocumentTitle(document) {
  const title = document.type === "purchase"
    ? "Alış sənədi"
    : document.type === "sale"
      ? "Satış sənədi"
      : document.type === "purchaseReturn"
        ? "Alış qaytarması"
        : document.type === "saleReturn"
          ? "Satış qaytarması"
          : "Sənəd";
  return `${title} #${String(document.id ?? "").slice(0, 8)}`;
}

function applyDebtPayment(db, document) {
  const link = document.documentLink;
  if (document.posted === false || !link?.enabled || link.type !== "debtPayment") return { ok: true };
  if (!["cashIn", "cashOut"].includes(document.type)) return { ok: false, error: "Borc ödənişi yalnız mədaxil və məxaric sənədindən yaradıla bilər." };

  const source = db.documents.find((item) => String(item.id) === String(link.documentId));
  if (!source) return { ok: false, error: "Əlaqələndiriləcək sənəd tapılmadı." };

  const direction = paymentDirectionForDocument(source.type);
  const moneyDirection = document.type === "cashIn" ? "in" : "out";
  if (!direction || direction !== moneyDirection) return { ok: false, error: "Pul hərəkətinin istiqaməti seçilən sənədə uyğun deyil." };

  const amount = Math.abs(numberValue(document.amount ?? document.total));
  const total = Math.abs(numberValue(source.paymentSummary?.total ?? source.total));
  const existingPayments = Array.isArray(source.payments) ? source.payments : [];
  const paid = existingPayments.reduce((sum, payment) => sum + Math.abs(numberValue(payment.amount)), 0);
  const remaining = Math.max(0, total - paid);
  if (amount <= 0) return { ok: false, error: "Ödəniş məbləği düzgün deyil." };
  if (amount > remaining + 0.0001) return { ok: false, error: `Ödəniş qalıq borcdan çoxdur: ${remaining.toFixed(2)}` };

  source.payments = [
    ...existingPayments,
    {
      account: document.account,
      method: document.method,
      amount,
      date: document.documentDate ?? document.createdAt,
      note: document.comment ?? "",
      direction,
      externalDocumentId: document.id,
    },
  ];
  const nextPaid = paid + amount;
  source.paymentSummary = {
    total,
    paid: nextPaid,
    remaining: Math.max(0, total - nextPaid),
    status: nextPaid >= total ? "Tam ödənilib" : nextPaid > 0 ? "Qismən ödənilib" : "Ödənilməyib",
  };
  source.updatedAt = new Date().toISOString();

  document.linkedDocumentId = source.id;
  document.linkedDocument = sourceDocumentTitle(source);
  document.relationshipType = "debtPayment";
  document.counterpartyId ??= source.counterpartyId ?? null;
  document.counterpartyName ||= source.counterpartyName ?? "";
  document.category ||= direction === "in" ? "Sənəd ödənişi" : "Təchizatçı ödənişi";
  return { ok: true, source };
}

function createPaymentDocuments(sourceDocument) {
  const payments = Array.isArray(sourceDocument.payments) ? sourceDocument.payments : [];
  const direction = paymentDirectionForDocument(sourceDocument.type);
  if (!direction) return [];
  return payments
    .map((payment, index) => {
      if (payment.externalDocumentId) return null;
      const amount = Math.abs(numberValue(payment.amount));
      if (amount <= 0) return null;
      const isIn = String(payment.direction ?? direction) === "in";
      const sourceTitle = sourceDocument.type === "purchase"
        ? "Alış sənədi"
        : sourceDocument.type === "sale"
          ? "Satış sənədi"
          : sourceDocument.type === "purchaseReturn"
            ? "Alışın geriqaytarması"
            : "Satışın geriqaytarması";
      return {
        id: randomUUID(),
        status: sourceDocument.status,
        posted: sourceDocument.posted,
        createdAt: new Date().toISOString(),
        type: isIn ? "cashIn" : "cashOut",
        documentDate: payment.date ?? sourceDocument.documentDate ?? sourceDocument.createdAt,
        account: payment.account ?? sourceDocument.account,
        counterpartyId: sourceDocument.counterpartyId ?? null,
        counterpartyName: sourceDocument.counterpartyName ?? "",
        category: isIn ? "Sənəd ödənişi" : "Təchizatçı ödənişi",
        method: payment.method ?? "",
        amount,
        total: amount,
        author: sourceDocument.author ?? "Arif Mahmud",
        comment: payment.note ?? "",
        linkedDocument: `${sourceTitle} #${String(sourceDocument.id).slice(0, 8)}`,
        linkedDocumentId: sourceDocument.id,
        paymentIndex: index + 1,
        generatedFromPayment: true,
      };
    })
    .filter(Boolean);
}

function refreshDocumentPaymentSummary(document) {
  const total = Math.abs(numberValue(document.paymentSummary?.total ?? document.total));
  const payments = Array.isArray(document.payments) ? document.payments : [];
  const paid = payments.reduce((sum, payment) => sum + Math.abs(numberValue(payment.amount)), 0);
  document.paymentSummary = {
    total,
    paid,
    remaining: Math.max(0, total - paid),
    status: paid >= total && total > 0 ? "Tam ödənilib" : paid > 0 ? "Qismən ödənilib" : "Ödənilməyib",
  };
  document.updatedAt = new Date().toISOString();
}

function validateDocumentRemoval(db, document) {
  if (document.posted === false) return { ok: true };
  if (document.type === "movement") {
    const to = normalizeWarehouse(db, document.toAccount ?? "ERSA ANTREPO");
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      if (!product || product.type === "service") continue;
      const qty = numberValue(line.qty);
      if (productStock(product, to) + 0.0001 < qty) {
        return { ok: false, error: `${product.name} məhsulunun sonrakı hərəkətləri var. ${to.toUpperCase()} qalığı sənədi silmək üçün kifayət etmir.` };
      }
    }
  }
  if (["purchase", "saleReturn", "openingBalance"].includes(document.type)) {
    const account = normalizeWarehouse(db, document.account);
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      if (!product || product.type === "service") continue;
      const qty = numberValue(line.qty);
      if (productStock(product, account) + 0.0001 < qty) {
        return { ok: false, error: `${product.name} məhsulunun bu alışdan sonra çıxışı var. Əvvəl sonrakı sənədləri düzəldin.` };
      }
    }
  }
  return { ok: true };
}

function reverseDocumentEffects(db, document) {
  const validation = validateDocumentRemoval(db, document);
  if (!validation.ok) return validation;

  if (document.type === "movement" || (document.type === "sale" && (document.saleMode === "export" || document.exportMode))) {
    reverseMovementStock(db, document);
    releaseMovementSelection(db, document);
  } else if (document.type === "sale") {
    reverseRegularSaleStock(db, document);
  } else if (document.posted !== false && ["purchase", "saleReturn", "openingBalance"].includes(document.type)) {
    const account = normalizeWarehouse(db, document.account);
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      if (!product || product.type === "service") continue;
      changeStock(product, account, -numberValue(line.qty));
    }
  } else if (document.posted !== false && ["writeOff", "purchaseReturn"].includes(document.type)) {
    const account = normalizeWarehouse(db, document.account);
    for (const line of document.lines ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(line.productId));
      if (!product || product.type === "service") continue;
      changeStock(product, account, numberValue(line.qty));
    }
  }

  if (document.relationshipType === "debtPayment" && document.linkedDocumentId) {
    const source = db.documents.find((item) => String(item.id) === String(document.linkedDocumentId));
    if (source) {
      source.payments = (source.payments ?? []).filter((payment) => String(payment.externalDocumentId ?? "") !== String(document.id));
      refreshDocumentPaymentSummary(source);
    }
  } else if (document.generatedFromPayment && document.linkedDocumentId) {
    const source = db.documents.find((item) => String(item.id) === String(document.linkedDocumentId));
    if (source && Number(document.paymentIndex) > 0) {
      source.payments = (source.payments ?? []).filter((_, index) => index !== Number(document.paymentIndex) - 1);
      refreshDocumentPaymentSummary(source);
    }
  }

  db.landedCostAdjustments = db.landedCostAdjustments.filter((item) => String(item.documentId) !== String(document.id));
  db.accounting.journals = db.accounting.journals.filter((journal) => String(journal.sourceDocumentId) !== String(document.id));
  return { ok: true };
}

function restoreDocumentEffects(db, document) {
  const stockResult = applyDocumentStock(db, document);
  if (!stockResult.ok) return stockResult;
  markMovementSelection(db, document);

  if (document.relationshipType === "debtPayment") {
    const paymentResult = applyDebtPayment(db, document);
    if (!paymentResult.ok) return paymentResult;
  } else if (document.generatedFromPayment && document.linkedDocumentId) {
    const source = db.documents.find((item) => String(item.id) === String(document.linkedDocumentId));
    if (source) {
      const payments = [...(source.payments ?? [])];
      const index = Math.max(0, Number(document.paymentIndex || payments.length + 1) - 1);
      payments.splice(index, 0, {
        account: document.account,
        method: document.method,
        amount: Math.abs(numberValue(document.amount ?? document.total)),
        date: document.documentDate ?? document.createdAt,
        note: document.comment ?? "",
        direction: document.type === "cashIn" ? "in" : "out",
      });
      source.payments = payments;
      refreshDocumentPaymentSummary(source);
    }
  }

  applyLandedCost(db, document);
  upsertDocumentJournal(db, document);
  return { ok: true };
}

async function handleDocuments(req, res) {
  const db = await readDb();
  if (req.method === "GET") {
    return send(res, 200, {
      data: db.documents.map((document) => document.movementSelection?.containers?.length
        ? { ...document, movementSelection: movementSelectionWithFullPallets(db, document) }
        : document),
    });
  }
  if (req.method === "PATCH") {
    const id = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`).pathname.split("/").filter(Boolean)[2];
    const index = db.documents.findIndex((item) => String(item.id) === String(id));
    if (index < 0) return notFound(res);
    const body = await parseBody(req);
    if (body.financialAccountId) {
      const financialAccount = db.financialAccounts.find((item) => item.id === String(body.financialAccountId) && item.status !== "inactive");
      if (!financialAccount) return send(res, 400, { error: "Seçilen şirket hesabı bulunamadı." });
      body.account = financialAccount.name;
      if (["cashIn", "cashOut"].includes(body.type ?? db.documents[index]?.type) && !body.bankTransactionId) body.bankMatchStatus = "pending";
    }
    const previousDocument = db.documents[index];
    const sourceLock = resolveSourceDocumentLock(db.eDocuments.documents, previousDocument.id);
    if (previousDocument.type === "sale" && sourceLock.locked) {
      return send(res, 409, { error: sourceLock.reason, lock: sourceLock });
    }
    const updatedDocument = {
      ...previousDocument,
      ...body,
      id: previousDocument.id,
      updatedAt: new Date().toISOString(),
    };
    if (previousDocument.type === "sale" && previousDocument.deferStockUntilDelivery !== true && updatedDocument.deferStockUntilDelivery === true) {
      return send(res, 409, { error: "Stoktan düşmüş bir satış sonradan teslimat bekliyor durumuna alınamaz." });
    }
    if (previousDocument.type === "sale" && previousDocument.deferStockUntilDelivery === true && updatedDocument.deferStockUntilDelivery !== true) {
      const waitingRecord = (db.deliveryWaiting || []).find((record) => String(record.sourceDocumentId || "") === String(previousDocument.id));
      if (waitingRecord) return send(res, 409, { error: "Bu satışın teslimatı Teslimat Bekleyenler ekranından aktif siparişe gönderilmelidir." });
      updatedDocument.stockDeliveredAt = new Date().toISOString();
      updatedDocument.stockDeliveredBy = req.authUser?.name || "Kullanıcı";
      updatedDocument.stockDeliveryStatus = "delivered";
    }
    normalizeDocumentFinancials(db, updatedDocument);
    const financialError = validateDocumentFinancials(updatedDocument);
    if (financialError) return send(res, 400, { error: financialError });
    if (updatedDocument.type === "sale" && updatedDocument.deferStockUntilDelivery !== true && updatedDocument.saleMode !== "export" && !updatedDocument.exportMode && db.companySettings?.stockMode === "bondedRolls") {
      const rollResult = validateAutomaticSaleRollSelection(db, updatedDocument);
      if (!rollResult.ok) return send(res, 409, { error: rollResult.error });
      updatedDocument.rollSelection = rollResult.selection;
      updatedDocument.rollMeasurements = rollResult.measurements;
    }
    if (previousDocument.type === "movement" || (previousDocument.type === "sale" && (previousDocument.saleMode === "export" || previousDocument.exportMode))) {
      reverseMovementStock(db, previousDocument);
      releaseMovementSelection(db, previousDocument);
      const stockResult = applyDocumentStock(db, updatedDocument);
      if (!stockResult.ok) return send(res, 409, { error: stockResult.error });
      markMovementSelection(db, updatedDocument);
    } else if (previousDocument.type === "sale" && previousDocument.saleMode !== "export" && !previousDocument.exportMode) {
      reverseRegularSaleStock(db, previousDocument);
      const stockResult = applyDocumentStock(db, updatedDocument);
      if (!stockResult.ok) return send(res, 409, { error: stockResult.error });
    }
    const replacedPaymentIds = db.documents
      .filter((item) => item.generatedFromPayment && String(item.linkedDocumentId) === String(id))
      .map((item) => String(item.id));
    db.documents = db.documents.filter((item) => !(item.generatedFromPayment && String(item.linkedDocumentId) === String(id)));
    db.accounting.journals = db.accounting.journals.filter((journal) => !replacedPaymentIds.includes(String(journal.sourceDocumentId)));
    const sourceIndex = db.documents.findIndex((item) => String(item.id) === String(id));
    db.documents[sourceIndex] = updatedDocument;
    try {
      syncDeferredDeliveryWaiting(db, updatedDocument, req.authUser?.name || "Kullanıcı");
    } catch (error) {
      return send(res, 409, { error: error instanceof Error ? error.message : "Teslimat bekleyen kayıt güncellenemedi." });
    }
    const paymentDocuments = createPaymentDocuments(updatedDocument);
    db.documents.unshift(...paymentDocuments);
    const journal = upsertDocumentJournal(db, updatedDocument);
    paymentDocuments.forEach((paymentDocument) => upsertDocumentJournal(db, paymentDocument));
    rebuildLotAccounting(db, {
      sourceDocumentId: updatedDocument.id,
      effectiveFrom: updatedDocument.documentDate ?? updatedDocument.createdAt,
      reason: "Sənəd redaktəsindən sonra partiya mayası yenidən hesablandı",
    });
    await writeDb(db);
    return send(res, 200, { data: updatedDocument, payments: paymentDocuments, journal });
  }
  if (req.method === "POST") {
    const body = await parseBody(req);
    if (body.financialAccountId) {
      const financialAccount = db.financialAccounts.find((item) => item.id === String(body.financialAccountId) && item.status !== "inactive");
      if (!financialAccount) return send(res, 400, { error: "Seçilen şirket hesabı bulunamadı." });
      body.account = financialAccount.name;
      if (["cashIn", "cashOut"].includes(body.type) && !body.bankTransactionId) body.bankMatchStatus = "pending";
    }
    const document = {
      id: randomUUID(),
      status: body.posted === false ? "draft" : "posted",
      createdAt: new Date().toISOString(),
      ...body,
      createdBy: body.createdBy || req.authUser?.name || "Kullanıcı",
      createdByUserId: body.createdByUserId || req.authUser?.id || null,
    };
    if (document.type !== "sale" || document.saleMode === "export" || document.exportMode) document.deferStockUntilDelivery = false;
    if (document.deferStockUntilDelivery === true) {
      document.stockDeliveryStatus = "pending";
      delete document.stockDeliveredAt;
      delete document.stockDeliveredBy;
    }
    normalizeDocumentFinancials(db, document);
    const financialError = validateDocumentFinancials(document);
    if (financialError) return send(res, 400, { error: financialError });
    if (document.type === "sale" && document.deferStockUntilDelivery !== true && document.saleMode !== "export" && !document.exportMode && db.companySettings?.stockMode === "bondedRolls") {
      const rollResult = validateAutomaticSaleRollSelection(db, document);
      if (!rollResult.ok) return send(res, 409, { error: rollResult.error });
      document.rollSelection = rollResult.selection;
      document.rollMeasurements = rollResult.measurements;
    }
    const stockResult = applyDocumentStock(db, document);
    if (!stockResult.ok) return send(res, 409, { error: stockResult.error });
    markMovementSelection(db, document);
    const debtPaymentResult = applyDebtPayment(db, document);
    if (!debtPaymentResult.ok) return send(res, 409, { error: debtPaymentResult.error });
    applyLandedCost(db, document);
    const paymentDocuments = createPaymentDocuments(document);
    db.documents.unshift(...paymentDocuments, document);
    if (document.deferStockUntilDelivery === true) syncDeferredDeliveryWaiting(db, document, req.authUser?.name || "Kullanıcı");
    const journal = upsertDocumentJournal(db, document);
    paymentDocuments.forEach((paymentDocument) => upsertDocumentJournal(db, paymentDocument));
    rebuildLotAccounting(db, {
      sourceDocumentId: document.id,
      effectiveFrom: document.documentDate ?? document.createdAt,
      reason: "Yeni sənəddən sonra partiya mayası yenidən hesablandı",
    });
    await writeDb(db);
    return send(res, 201, { data: document, payments: paymentDocuments, products: stockResult.products, journal });
  }
  if (req.method === "DELETE") {
    const id = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`).pathname.split("/").filter(Boolean)[2];
    const document = db.documents.find((item) => String(item.id) === String(id));
    if (!document) return notFound(res);
    const sourceLock = resolveSourceDocumentLock(db.eDocuments.documents, document.id);
    if (sourceLock.locked) return send(res, 409, { error: sourceLock.reason, lock: sourceLock });
    const reverseResult = reverseDocumentEffects(db, document);
    if (!reverseResult.ok) return send(res, 409, { error: reverseResult.error });
    const relatedDocuments = db.documents.filter((item) => item.generatedFromPayment && String(item.linkedDocumentId) === String(document.id));
    const relatedIds = new Set(relatedDocuments.map((item) => String(item.id)));
    const entry = moveToTrash(db, "document", document, { documents: relatedDocuments }, req.authUser?.name);
    db.documents = db.documents.filter((item) => String(item.id) !== String(document.id) && !relatedIds.has(String(item.id)));
    db.accounting.journals = db.accounting.journals.filter((journal) => !relatedIds.has(String(journal.sourceDocumentId)));
    rebuildLotAccounting(db, {
      sourceDocumentId: document.id,
      effectiveFrom: document.documentDate ?? document.createdAt,
      reason: "Sənəd səbətə köçürüldükdən sonra yenidən hesablandı",
    });
    await writeDb(db);
    return send(res, 200, { ok: true, data: publicTrashEntry(entry) });
  }
  return notFound(res);
}

async function handleTrash(req, res, url, parts) {
  const db = await readDb();
  const id = parts[1];
  const action = parts[2];

  if (req.method === "GET" && parts.length === 1) {
    const type = String(url.searchParams.get("type") ?? "").trim();
    const query = String(url.searchParams.get("q") ?? "").trim().toLocaleLowerCase("az-Latn-AZ");
    const data = db.trash
      .filter((entry) => !type || entry.entityType === type || entry.subtype === type)
      .filter((entry) => !query || [entry.label, entry.summary, entry.entityId, entry.deletedBy]
        .some((value) => String(value ?? "").toLocaleLowerCase("az-Latn-AZ").includes(query)))
      .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))
      .map(publicTrashEntry);
    return send(res, 200, { data });
  }

  if (req.method === "PATCH" && id && action === "restore") {
    const working = structuredClone(db);
    const entryIndex = working.trash.findIndex((item) => String(item.id) === String(id));
    if (entryIndex < 0) return notFound(res);
    const entry = working.trash[entryIndex];
    const original = structuredClone(entry.original);

    if (entry.entityType === "product") {
      if (working.products.some((item) => Number(item.id) === Number(original.id))) {
        return send(res, 409, { error: "Bu məhsul ID-si artıq istifadə olunur." });
      }
      working.products.push(original);
      const priceIds = new Set(working.customerPrices.map((item) => String(item.id)));
      working.customerPrices.push(...(entry.related?.customerPrices ?? []).filter((item) => !priceIds.has(String(item.id))));
      const historyIds = new Set(working.productPriceHistory.map((item) => String(item.id)));
      working.productPriceHistory.push(...(entry.related?.priceHistory ?? []).filter((item) => !historyIds.has(String(item.id))));
    } else if (entry.entityType === "counterparty") {
      if (working.counterparties.some((item) => Number(item.id) === Number(original.id))) {
        return send(res, 409, { error: "Bu kontragent ID-si artıq istifadə olunur." });
      }
      working.counterparties.push(original);
      const priceIds = new Set(working.customerPrices.map((item) => String(item.id)));
      working.customerPrices.push(...(entry.related?.customerPrices ?? []).filter((item) => !priceIds.has(String(item.id))));
      for (const restoredAccount of entry.related?.accountingAccounts ?? []) {
        const accountIndex = working.accounting.accounts.findIndex((item) => String(item.id) === String(restoredAccount.id));
        if (accountIndex >= 0) working.accounting.accounts[accountIndex] = restoredAccount;
        else working.accounting.accounts.push(restoredAccount);
      }
    } else if (entry.entityType === "store") {
      if (working.stores.some((item) => Number(item.id) === Number(original.id) || item.key === original.key || item.name === original.name)) {
        return send(res, 409, { error: "Eyni mağaza artıq mövcuddur." });
      }
      working.stores.push(original);
      working.products = working.products.map((product) => ({
        ...product,
        warehouses: { ...(product.warehouses ?? {}), [original.key]: numberValue(product.warehouses?.[original.key]) },
        storePrices: { ...(product.storePrices ?? {}), [original.name]: numberValue(product.storePrices?.[original.name] ?? product.salePrice) },
      }));
    } else if (entry.entityType === "document") {
      if (working.documents.some((item) => String(item.id) === String(original.id))) {
        return send(res, 409, { error: "Bu sənəd artıq mövcuddur." });
      }
      working.documents.unshift(original);
      const restoreResult = restoreDocumentEffects(working, original);
      if (!restoreResult.ok) return send(res, 409, { error: restoreResult.error });
      for (const relatedDocument of entry.related?.documents ?? []) {
        if (working.documents.some((item) => String(item.id) === String(relatedDocument.id))) continue;
        working.documents.unshift(relatedDocument);
        upsertDocumentJournal(working, relatedDocument);
      }
      rebuildLotAccounting(working, {
        sourceDocumentId: original.id,
        effectiveFrom: original.documentDate ?? original.createdAt,
        reason: "Sənəd səbətdən bərpa edildikdən sonra yenidən hesablandı",
      });
    } else {
      return send(res, 400, { error: "Bu qeyd növü hələ bərpa edilmir." });
    }

    working.trash.splice(entryIndex, 1);
    await writeDb(working);
    return send(res, 200, { ok: true, data: publicTrashEntry(entry) });
  }

  if (req.method === "DELETE" && id) {
    const before = db.trash.length;
    db.trash = db.trash.filter((entry) => String(entry.id) !== String(id));
    if (db.trash.length === before) return notFound(res);
    await writeDb(db);
    return send(res, 200, { ok: true });
  }

  return notFound(res);
}

async function handleStockContainers(req, res) {
  const db = await readDb();
  if (req.method !== "GET") return notFound(res);
  return send(res, 200, { data: collectDocumentContainers(db) });
}

async function handleLandedCosts(req, res) {
  const db = await readDb();
  if (req.method !== "GET") return notFound(res);
  return send(res, 200, { data: db.landedCostAdjustments });
}

async function handleInventoryLots(req, res, url) {
  const db = await readDb();
  if (req.method !== "GET") return notFound(res);
  const productId = Number(url.searchParams.get("productId") ?? 0);
  if (!productId) {
    return send(res, 200, {
      data: {
        purchaseLots: db.purchaseLots,
        depotLots: db.depotLots,
        costEvents: db.lotCostEvents,
        recalculations: db.lotRecalculations,
        summary: db.lotAccountingSummary,
      },
    });
  }
  return send(res, 200, { data: lotAccountingForProduct(db, productId) });
}

async function handleProductLedger(req, res, url) {
  if (req.method !== "GET") return notFound(res);
  const productId = Number(url.searchParams.get("productId") ?? 0);
  if (!productId) return send(res, 400, { error: "productId tələb olunur" });
  const db = await readDb();
  return send(res, 200, { data: buildProductLedger(db, productId) });
}

function normalizeWarehouse(db, value) {
  const text = String(value ?? "").trim().toLocaleLowerCase();
  const store = (db.stores ?? []).find((item) =>
    String(item.name ?? "").trim().toLocaleLowerCase() === text
    || String(item.key ?? "").trim().toLocaleLowerCase() === text
  );
  if (store) return store.key;
  if (!text) return "depo";
  if (text.includes("antrepo")) return "antrepo";
  if (text.includes("depo")) return "depo";
  return String(value ?? "depo");
}

function productStock(product, warehouse) {
  return Number(product.warehouses?.[warehouse] ?? 0);
}

function productTotalStock(product) {
  return Object.values(product.warehouses ?? {}).reduce((sum, value) => sum + Math.max(0, numberValue(value)), 0);
}

function changeStock(product, warehouse, diff) {
  product.warehouses = product.warehouses ?? { antrepo: 0, depo: 0 };
  product.warehouses[warehouse] = Number(product.warehouses[warehouse] ?? 0) + diff;
}

function applyDocumentStock(db, document) {
  if (document.posted === false || document.deferStockUntilDelivery === true) return { ok: true, products: [] };
  const lines = Array.isArray(document.lines) ? document.lines : [];
  const kind = document.type;
  const selectionValidation = validateMovementSelection(db, document);
  if (!selectionValidation.ok) return selectionValidation;
  const stockHandledByRollSelection = hasMovementSelection(document)
    && (kind === "movement" || (kind === "sale" && (document.saleMode === "export" || document.exportMode)));
  const account = normalizeWarehouse(db, document.account);
  const from = normalizeWarehouse(db, document.fromAccount ?? document.account);
  const to = normalizeWarehouse(db, document.toAccount ?? "ERSA ANTREPO");
  const touched = [];

  if (kind === "sale" && document.saleMode !== "export" && !document.exportMode) {
    for (const measurement of document.rollMeasurements ?? []) {
      const product = db.products.find((item) => Number(item.id) === Number(measurement.productId));
      if (!product || product.type === "service") continue;
      changeStock(product, account, numberValue(measurement.variance));
      touched.push(product);
    }
  }

  for (const line of lines) {
    const product = db.products.find((item) => Number(item.id) === Number(line.productId));
    if (!product) return { ok: false, error: `Ürün tapılmadı: ${line.productId}` };
    if (product.type === "service") continue;
    const qty = Number(line.qty ?? 0);
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, error: `${product.name} üçün miqdar düzgün deyil` };

    if (kind === "purchase") {
      const previousQty = productTotalStock(product);
      const previousPurchasePrice = product.purchasePrice;
      const previousCost = product.cost;
      const directPurchasePrice = numberValue(line.price);
      const additionalUnitCost = numberValue(line.additionalUnitCost);
      const unitCost = directPurchasePrice + additionalUnitCost;
      const previousUnitCost = numberValue(product.cost ?? product.purchasePrice ?? directPurchasePrice);
      line.directPurchasePrice = directPurchasePrice;
      line.additionalUnitCost = additionalUnitCost;
      line.unitCost = unitCost;
      line.costTotal = Number((qty * unitCost).toFixed(4));
      product.purchasePrice = directPurchasePrice;
      product.cost = previousQty + qty > 0
        ? Number(((previousQty * previousUnitCost + qty * unitCost) / (previousQty + qty)).toFixed(6))
        : unitCost;
      appendProductPriceHistory(db, {
        productId: product.id,
        action: "Alış qiyməti yeniləndi",
        detail: `${document.counterpartyName || "Təchizatçı"} · ${String(document.id ?? "").slice(0, 8)}`,
        source: "purchase",
        documentId: document.id,
        at: document.documentDate ?? document.createdAt,
        changes: [
          { field: "Son təchizatçı alış qiyməti", oldValue: previousPurchasePrice, newValue: product.purchasePrice },
          { field: "Orta maya dəyəri", oldValue: previousCost, newValue: product.cost },
        ],
      });
    }

    if (kind === "sale") {
      const unitCost = numberValue(line.unitCost ?? product.cost ?? product.purchasePrice);
      const revenue = Math.max(0, numberValue(line.total) || qty * numberValue(line.price) - numberValue(line.discount));
      const costTotal = qty * unitCost;
      line.unitCost = unitCost;
      line.costTotal = Number(costTotal.toFixed(4));
      line.grossProfit = Number((revenue - costTotal).toFixed(4));
      line.marginPercent = revenue > 0 ? Number((((revenue - costTotal) / revenue) * 100).toFixed(4)) : 0;
    }

    if (stockHandledByRollSelection && kind === "sale") {
      changeStock(product, account, -qty);
    } else if (stockHandledByRollSelection && kind === "movement") {
      changeStock(product, from, -qty);
      changeStock(product, to, qty);
    } else if (kind === "sale" || kind === "writeOff" || kind === "purchaseReturn") {
      if (productStock(product, account) < qty) {
        return { ok: false, error: `${product.name} üçün ${account.toUpperCase()} stok yetərsizdir` };
      }
      changeStock(product, account, -qty);
    } else if (kind === "purchase" || kind === "saleReturn" || kind === "openingBalance") {
      changeStock(product, account, qty);
    } else if (kind === "movement") {
      if (productStock(product, from) < qty) {
        return { ok: false, error: `${product.name} üçün ${from.toUpperCase()} stok yetərsizdir` };
      }
      changeStock(product, from, -qty);
      changeStock(product, to, qty);
    }
    touched.push(product);
  }

  return { ok: true, products: touched };
}

const initialDb = await ensureDb();
await getDailyStateStore("azartmembran").initialize({ snapshot: null, audit: [], updatedAt: null, updatedBy: null }, normalizeDailyDb);
await getDailyStateStore("sparexpert").initialize(buildSparexpertSeedData(), normalizeDailyDb);
rebuildLotAccounting(initialDb, { recordAudit: false });
let clearedStaleApprovalArchives = 0;
for (const order of initialDb.orderBoard || []) {
  const root = order.approvalForm;
  if (!root) continue;
  const documents = [root, ...Object.values(root.exportDocuments && typeof root.exportDocuments === "object" ? root.exportDocuments : {})];
  for (const document of documents) {
    if (!document?.archive?.archivedAt || !document.updatedAt) continue;
    if (new Date(document.updatedAt).getTime() <= new Date(document.archive.archivedAt).getTime()) continue;
    delete document.archive;
    clearedStaleApprovalArchives += 1;
  }
}
for (const order of initialDb.orderBoard || []) {
  if (order.approvalForm?.status !== "approved" || order.approvalForm?.documentType !== "proforma" || order.exportPackingStatus) continue;
  const at = new Date().toISOString();
  order.exportPackingRequired = true;
  order.exportPackingStatus = "pending";
  order.status = "preparing";
  order.history ??= [];
  order.history.push({ status: "preparing", at, by: "AriX Sistem", reason: "Onaylı Proforma için Packing List palet hazırlama görevi oluşturuldu." });
  order.audit ??= [];
  order.audit.push({ id: randomUUID(), action: "exportPackingRequested", newValue: order.approvalForm.proformaNumber || order.approvalForm.number, by: "AriX Sistem", at });
  order.updatedAt = at;
}
for (const order of initialDb.orderBoard || []) {
  if (!order.exportPackingRequired || order.status !== "preparing") continue;
  const exportDocuments = order.approvalForm?.exportDocuments && typeof order.approvalForm.exportDocuments === "object"
    ? order.approvalForm.exportDocuments
    : {};
  const packingForm = exportDocuments.packing_list
    || (order.approvalForm?.documentType === "packing_list" ? order.approvalForm : null);
  const palletDetails = Array.isArray(packingForm?.palletDetails) ? packingForm.palletDetails : [];
  const palletAllocations = Array.isArray(packingForm?.palletAllocations) ? packingForm.palletAllocations : [];
  const packingComplete = palletDetails.length > 0
    && palletAllocations.length === palletDetails.length
    && palletDetails.every((detail) => Number(detail?.grossWeight) > 0
      && Number(detail?.tareWeight) >= 0
      && Number(detail?.tareWeight) < Number(detail?.grossWeight)
      && Number(detail?.lengthCm) > 0
      && Number(detail?.widthCm) > 0
      && Number(detail?.heightCm) > 0);
  if (!packingComplete) continue;
  const at = new Date().toISOString();
  order.exportPackingRequired = false;
  order.exportPackingStatus = "ready";
  order.status = "ready";
  order.readyAt ||= packingForm.updatedAt || at;
  order.preparedBy ||= packingForm.updatedBy || packingForm.preparedBy || "AriX Sistem";
  order.history ??= [];
  order.history.push({ status: "ready", at, by: "AriX Sistem", reason: "Tamamlanmış Packing List hazırlığı Hazır durumuna aktarıldı." });
  order.audit ??= [];
  order.audit.push({ id: randomUUID(), action: "exportPackingReadyReconciled", newValue: packingForm.number || order.number, by: "AriX Sistem", at });
  order.updatedAt = at;
}
let repairedDeletedDeferredReleases = 0;
for (const order of initialDb.orderTrash || []) {
  if (cancelDeferredRelease(initialDb, order, order.deletedBy || "AriX Sistem", order.deletionReason || "Sipariş silindi", order.deletedAt || new Date().toISOString())) {
    repairedDeletedDeferredReleases += 1;
  }
}
const backfilledDeliveryNotifications = backfillTodayDeliveredNotifications(initialDb);
await writeDb(initialDb);
if (repairedDeletedDeferredReleases) {
  console.log(`Repaired ${repairedDeletedDeferredReleases} deleted deferred-delivery releases.`);
}
if (clearedStaleApprovalArchives) {
  console.log(`Cleared ${clearedStaleApprovalArchives} stale approval-form archive links.`);
}
if (backfilledDeliveryNotifications) {
  console.log(`Backfilled ${backfilledDeliveryNotifications} delivery notifications for ${orderDayKey()}.`);
}
await closeExpiredOrderDays();

async function handleApiRequest(req, res) {
  try {
    applyCors(req, res);
    if (req.method === "OPTIONS") return send(res, 204, {});
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0] !== "api") return notFound(res);
    if (parts[1] === "health") return send(res, 200, { ok: true, service: "arix-api", storage: stateStore.status(), time: new Date().toISOString() });
    if (parts[1] === "verify-price-quote") return await verifyPublicPriceQuote(req, res, url);
    if (parts[1] === "archive-sync") return await handleArchiveSync(req, res, parts.slice(2));
    if (parts[1] === "auth") return await handleAuth(req, res, parts.slice(1));
    if (parts[1] === "daily-auth") return await handleDailyAuth(req, res, parts.slice(2));
    if (parts[1] === "daily") {
      const sessionInfo = await findDailySessionAndUser(req);
      if (!sessionInfo?.user) return send(res, 401, { error: "AriX Daily giriş sessiyası tələb olunur." });
      req.authUser = sessionInfo.user;
      if (req.dailyQueueCompany && req.dailyQueueCompany !== sessionInfo.activeCompanyId) {
        return send(res, 409, { error: "Şirkət dəyişib. Səhifəni yeniləyin.", code: "DAILY_COMPANY_CHANGED" });
      }
      req.dailyCompanyId = sessionInfo.activeCompanyId;
      req.dailyStore = sessionInfo.store;
      res.dailyCompanyId = sessionInfo.activeCompanyId;
      return await handleDaily(req, res, parts.slice(2));
    }

    const authDb = await readDb();
    const authUser = requestAuthUser(req, authDb);
    if (AUTH_REQUIRED && !authUser) return send(res, 401, { error: "Giriş sessiyası tələb olunur." });
    req.authUser = authUser;

    const resourcePermissions = {
      products: ["products.view", "products.manage"],
      "product-price-history": ["products.view", "products.manage"],
      "product-groups": ["products.view", "products.manage"],
      categories: ["products.view", "products.manage"],
      "stock-containers": ["products.view", "products.manage"],
      "movement-suggestions": ["products.view", "products.manage"],
      "sale-roll-suggestion": ["products.view", "products.manage"],
      "inventory-lots": ["products.view", "products.manage"],
      "product-ledger": ["products.view", "products.manage"],
      "landed-costs": ["products.view", "products.manage"],
      documents: ["documents.view", "documents.create"],
      "document-email": ["documents.view", "documents.view"],
      "e-documents": ["documents.view", "documents.edit"],
      counterparties: ["counterparties.view", "counterparties.manage"],
      "customer-prices": ["counterparties.view", "counterparties.manage"],
      stores: ["company.view", "company.manage"],
      "company-settings": ["company.view", "company.manage"],
      "payment-integrations": ["company.view", "company.manage"],
      "online-collections": ["money.view", "money.manage"],
      accounting: ["accounting.view", "accounting.manage"],
      daily: ["money.view", "money.manage"],
      trash: ["trash.manage", "trash.manage"],
      employees: ["employees.manage", "employees.manage"],
    };
    const permissionPair = resourcePermissions[parts[1]];
    if (parts[1] === "orders") {
      const resource = String(parts[2] || "");
      const action = String(parts[3] || "");
      let required = ["orders.view"];
      if (resource === "delivery-waiting") {
        required = req.method === "GET"
          ? ["orders.view", "orders.create", "orders.edit", "order_forms.edit"]
          : ["orders.create", "orders.edit", "order_forms.edit"];
      } else if (req.method === "GET") {
        if (resource === "notification-control") required = ["employees.manage"];
        else if (resource === "notifications" && action === "history") required = ["employees.manage"];
        else if (resource === "catalog") required = ["products.view", "products.manage"];
        else if (resource === "customers") required = ["counterparties.view", "counterparties.manage", "orders.create", "order_forms.edit"];
        else if (resource === "aliases") required = ["company.view", "company.manage"];
        else if (resource === "approval-forms") required = ["order_forms.view", "order_forms.edit", "order_forms.approve", "order_forms.reject_approved", "order_forms.delete_revision", "order_forms.export_manage"];
        else if (resource === "credit-usage") required = ["order_forms.view", "order_forms.edit", "order_forms.approve", "order_forms.reject_approved", "order_forms.delete_revision", "order_forms.export_manage"];
        else if (action === "approval-form") required = ["order_forms.view", "order_forms.edit", "order_forms.approve", "order_forms.reject_approved", "order_forms.delete_revision", "order_forms.export_manage"];
        else if (resource === "day") required = ["orders.days.view", "orders.days.manage"];
        else if (resource === "trash") required = ["orders.view", "trash.manage"];
        else if (resource === "stock-movements") required = ["products.view", "orders.audit.view"];
        else if (resource === "stock-documents") required = ["products.view", "products.manage", "orders.create"];
        else if (resource === "attachments") required = ["documents.view", "orders.deliver"];
        else if (resource === "exchange-rate") required = ["orders.create", "order_forms.edit"];
      } else if (resource === "notification-control") required = ["employees.manage"];
      else if (resource === "notifications") required = ["orders.view"];
      else if (resource === "stock-documents") required = ["stock.adjust", "stock.writeoff", "stock.transfer", "stock.purchase", "stock.loan_purchase", "orders.create"];
      else if (resource === "catalog" && parts[4] === "stock-transaction") required = ["stock.adjust", "stock.writeoff", "stock.transfer", "stock.purchase", "stock.loan_purchase"];
      else if (resource === "catalog") required = ["products.manage"];
      else if (resource === "customers") {
        const customerAction = String(parts[3] || "");
        required = req.method === "DELETE" && customerAction === "price-quotes"
          ? ["counterparties.delete_price_quote"]
          : req.method === "DELETE" || customerAction === "import"
            ? ["counterparties.manage"]
            : ["counterparties.manage", "orders.create", "order_forms.edit"];
      }
      else if (resource === "aliases") required = ["company.manage"];
      else if (resource === "day") required = ["orders.days.manage"];
      else if (resource === "trash") required = ["trash.manage"];
      else if (!resource && req.method === "POST") required = ["orders.create"];
      else if (resource === "match") required = ["orders.create"];
      else if (resource === "merge-ready") required = ["orders.merge_ready", "orders.create", "orders.edit"];
      else if (action === "append-items") required = ["orders.create", "orders.edit", "orders.view"];
      else if (action === "undo-merge") required = ["orders.merge_ready"];
      else if (action === "split-ready") required = ["orders.merge_ready", "orders.edit", "orders.create"];
      else if (action === "loan-return") required = ["orders.edit"];
      else if (action === "defer-delivery") required = ["orders.edit", "orders.create", "orders.view"];
      else if (action === "attachments") required = req.method === "POST" ? ["documents.create", "orders.deliver"] : ["documents.delete", "orders.deliver"];
      else if (action === "approval-form" && parts[4] === "printed") required = ["order_forms.view"];
      else if (action === "approval-form" && parts[4] === "preview-pdf") required = ["order_forms.view", "order_forms.edit", "order_forms.approve", "order_forms.export_manage"];
      else if (action === "approval-form") required = ["order_forms.edit", "order_forms.approve", "order_forms.reject_approved", "order_forms.delete_revision", "order_forms.export_manage", "orders.approve"];
      else if (action === "lock") required = ["orders.lock"];
      else if (action === "delivery-photo") required = ["orders.deliver"];
      else if (action === "draft" || action === "partial-ready") required = ["orders.prepare"];
      else if (action === "partial-delivery") required = ["orders.deliver"];
      else if (action === "despatch") required = ["orders.despatch"];
      else if (action === "presence") required = ["orders.view"];
      else if (req.method === "DELETE") required = ["orders.delete", "orders.create", "orders.view"];
      else if (req.method === "PATCH") required = ["orders.edit", "orders.prepare", "orders.rollback", "orders.deliver", "orders.delete"];
      // Chat has its own permission; orders.view stays as a fallback for accounts saved before chat.view existed.
      if (resource === "chat") required = ["chat.view", "orders.view"];
      const warehouseOrderAccess = orderWorkflowRole(authUser) === "warehouse" && (
        action === "draft" || action === "partial-ready" || action === "approval-form" || req.method === "PATCH"
      );
      if (!warehouseOrderAccess && !required.some((permission) => hasPermission(authUser, permission))) {
        return send(res, 403, { error: "Bu əməliyyat üçün icazəniz yoxdur.", permissions: required });
      }
    }
    if (permissionPair) {
      let permission = req.method === "GET" ? permissionPair[0] : permissionPair[1];
      if (parts[1] === "documents") {
        if (req.method === "PATCH" || req.method === "PUT") permission = "documents.edit";
        if (req.method === "DELETE") permission = "documents.delete";
      }
      if (!hasPermission(authUser, permission)) return send(res, 403, { error: "Bu əməliyyat üçün icazəniz yoxdur.", permission });
    }

    if (parts[1] === "products") return await handleProducts(req, res, url, parts.slice(1));
    if (parts[1] === "orders") {
      const handle = () => handleOrderBoard(req, res, url, parts.slice(1));
      // Matching only reads the catalog. Keeping it in the mutation queue makes
      // order entry wait behind slow PDF/archive operations.
      const isReadOnlyOrderRequest = req.method === "GET" || (req.method === "POST" && (["match", "ocr"].includes(parts[2]) || isReadOnlyApprovalPreview(req.method, parts[3], parts[4]) || (parts[2] === "offers" && parts[4] === "preview-pdf")));
      return isReadOnlyOrderRequest ? await handle() : await queueOrderMutation(handle);
    }
    if (parts[1] === "employees") return await handleEmployees(req, res, parts.slice(1));
    if (parts[1] === "product-price-history") return await handleProductPriceHistory(req, res, url);
    if (parts[1] === "product-groups") return await handleSimpleCollection(req, res, "productGroups");
    if (parts[1] === "categories") return await handleSimpleCollection(req, res, "categories");
    if (parts[1] === "stores") return await handleStores(req, res, parts.slice(1));
    if (parts[1] === "counterparties") return await handleCounterparties(req, res, url, parts.slice(1));
    if (parts[1] === "accounting") return await handleAccounting(req, res, url, parts.slice(1));
    if (parts[1] === "customer-prices") return await handleCustomerPrices(req, res, url, parts.slice(1));
    if (parts[1] === "online-collections") return await handleOnlineCollections(req, res, parts.slice(1));
    if (parts[1] === "payment-integrations") return await handlePaymentIntegrations(req, res, parts.slice(1));
    if (parts[1] === "company-settings") return await handleCompanySettings(req, res);
    if (parts[1] === "e-documents") return await handleEDocuments(req, res, url, parts.slice(1));
    if (parts[1] === "exchange-rates") return await handleExchangeRates(req, res, url);
    if (parts[1] === "documents") return await handleDocuments(req, res);
    if (parts[1] === "document-email") return await handleDocumentEmail(req, res);
    if (parts[1] === "trash") return await handleTrash(req, res, url, parts.slice(1));
    if (parts[1] === "stock-containers") return await handleStockContainers(req, res);
    if (parts[1] === "movement-suggestions") return await handleMovementSuggestions(req, res);
    if (parts[1] === "sale-roll-suggestion") return await handleSaleRollSuggestion(req, res);
    if (parts[1] === "test-data" && parts[2] === "movement-purchases") return await handleTestMovementPurchases(req, res);
    if (parts[1] === "landed-costs") return await handleLandedCosts(req, res);
    if (parts[1] === "inventory-lots") return await handleInventoryLots(req, res, url);
    if (parts[1] === "product-ledger") return await handleProductLedger(req, res, url);

    return notFound(res);
  } catch (error) {
    send(res, error.statusCode || 500, { error: error instanceof Error ? error.message : "Server error" });
  }
}

const scheduleMutation = createMutationScheduler();
function enqueueMutation(task) { return scheduleMutation(null, task); }
async function enqueueRequestMutation(req, task) {
  if (String(req.url || "").split("?", 1)[0].startsWith("/api/daily/" ) || String(req.url || "").split("?", 1)[0] === "/api/daily") {
    const sessionInfo = await findDailySessionAndUser(req);
    if (sessionInfo?.user) {
      req.dailyQueueCompany = sessionInfo.activeCompanyId;
      return scheduleMutation("daily:" + req.dailyQueueCompany, task);
    }
  }
  return enqueueMutation(task);
}

const server = createServer((req, res) => {
  const requestStarted = performance.now();
  res.once("finish", () => {
    const totalMs = Math.round(performance.now() - requestStarted);
    if (totalMs >= 1000 && !String(req.url).includes("/events")) console.info("[api-slow]", JSON.stringify({
      method: req.method, route: String(req.url || "").split("?")[0].split("/").slice(0, 4).join("/"),
      company: req.dailyCompanyId, totalMs, status: res.statusCode,
    }));
  });
  const method = String(req.method ?? "GET").toUpperCase();
  const path = String(req.url ?? "").split("?", 1)[0];
  const readOnly = (method === "GET" || method === "HEAD" || method === "OPTIONS" || path.endsWith("/presence") || path.endsWith("/preview-pdf") || path.endsWith("/price-quote-pdf")) && path !== "/api/daily/management";
  databaseReadContext.run({ clone: !readOnly }, () => {
    if (readOnly) {
      void handleApiRequest(req, res);
      return;
    }
    void runQueuedRequest(req, res, (task) => enqueueRequestMutation(req, task), () => handleApiRequest(req, res)).catch((error) => {
      if (!res.destroyed && !res.writableEnded) send(res, error.statusCode || 400, { error: error.message || "Request upload failed" });
    });
  });
});

server.listen(PORT, () => {
  console.log(`AriX API listening on http://localhost:${PORT}`);
});

const orderDayCloseTimer = setInterval(() => {
  void closeExpiredOrderDays().catch((error) => {
    console.error("Automatic order day close failed:", error);
  });
}, 60_000);
orderDayCloseTimer.unref();

const chatArchiveTimer = setInterval(() => {
  void archiveChatHistory().catch((error) => console.error("Chat archive failed:", error));
}, 6 * 60 * 60 * 1000);
chatArchiveTimer.unref();
const firstChatArchive = setTimeout(() => {
  void archiveChatHistory().catch(() => {});
}, 60_000);
firstChatArchive.unref();

const chatOpsTimer = setInterval(() => {
  void notifyStaleApprovals().catch((error) => console.error("Approval SLA failed:", error));
  void remindDueTasks().catch((error) => console.error("Task reminder failed:", error));
}, 10 * 60 * 1000);
chatOpsTimer.unref();
const firstChatOps = setTimeout(() => {
  void notifyStaleApprovals().catch(() => {});
  void remindDueTasks().catch(() => {});
}, 90_000);
firstChatOps.unref();

const shutdown = () => {
  clearInterval(orderDayCloseTimer);
  clearInterval(chatArchiveTimer);
  clearInterval(chatOpsTimer);
  clearTimeout(firstChatArchive);
  clearTimeout(firstChatOps);
  for (const clients of dailySseClients.values()) for (const client of clients) client.end();
  server.closeIdleConnections();
  server.close(() => {
    dailyImages.close();
    stateStore.close();
    for (const s of dailyStateStores.values()) {
      s.close();
    }
    process.exit(0);
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
