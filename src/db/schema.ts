/**
 * Struktur database Kasfolio (Drizzle ORM, PostgreSQL / Neon).
 *
 * Aturan penting (lihat docs/Kasfolio-Blueprint.md bagian E dan F):
 * - Uang disimpan sebagai bilangan bulat rupiah (bigint), tidak pernah float.
 * - `amount` selalu positif; arah uang ada di `direction` (+1 masuk, -1 keluar).
 * - Saldo wallet = Σ(amount × direction) transaksi aktif. Tidak ada kolom saldo yang diketik.
 * - Hapus = soft delete (`deleted_at`).
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const money = (name: string) => bigint(name, { mode: "number" });

/* ------------------------------------------------------------------ */
/* Tabel login (dipakai Better Auth). Nama kolom mengikuti Better Auth. */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Penguncian login: 5x salah berturut-turut = dikunci 15 menit (AC-03). */
export const loginAttempts = pgTable("login_attempts", {
  email: text("email").primaryKey(),
  failedCount: integer("failed_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Tabel keuangan                                                      */
/* ------------------------------------------------------------------ */

export const workspaces = pgTable(
  "workspaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: text("type", { enum: ["personal", "business"] }).notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currency: text("currency").notNull().default("IDR"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // Setiap user hanya punya satu workspace Pribadi.
    uniqueIndex("workspaces_one_personal_per_owner")
      .on(t.ownerId)
      .where(sql`${t.type} = 'personal'`),
  ],
);

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "admin", "finance", "viewer"] }).notNull(),
    status: text("status", { enum: ["invited", "active", "removed"] }).notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("workspace_members_unique").on(t.workspaceId, t.userId),
    index("workspace_members_user_idx").on(t.userId),
  ],
);

export const WALLET_TYPES = ["bank", "cash", "ewallet", "savings", "investment", "credit", "other"] as const;

export const wallets = pgTable(
  "wallets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    walletType: text("wallet_type", { enum: WALLET_TYPES }).notNull(),
    openingBalance: money("opening_balance").notNull().default(0),
    openingDate: date("opening_date", { mode: "string" }).notNull(),
    includeInTotal: boolean("include_in_total").notNull().default(true),
    color: text("color").notNull().default("#2563EB"),
    icon: text("icon").notNull().default("wallet"),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Nama wallet unik per workspace, tidak peka huruf besar/kecil (AC-11).
    uniqueIndex("wallets_name_unique").on(t.workspaceId, sql`lower(${t.name})`),
  ],
);

export const REPORT_GROUPS = [
  "personal",
  "revenue",
  "cogs",
  "opex",
  "tax",
  "other_income",
  "other_expense",
] as const;

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["income", "expense"] }).notNull(),
    reportGroup: text("report_group", { enum: REPORT_GROUPS }).notNull().default("personal"),
    color: text("color").notNull().default("#64748B"),
    icon: text("icon").notNull().default("tag"),
    isDefault: boolean("is_default").notNull().default(false),
    /** Penanda kategori sistem: "uncategorized_income", "uncategorized_expense", "admin_fee". */
    systemKey: text("system_key"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("categories_workspace_idx").on(t.workspaceId),
    uniqueIndex("categories_name_unique").on(
      t.workspaceId,
      t.kind,
      sql`coalesce(${t.parentId}::text, '')`,
      sql`lower(${t.name})`,
    ),
    uniqueIndex("categories_system_key_unique")
      .on(t.workspaceId, t.systemKey)
      .where(sql`${t.systemKey} is not null`),
  ],
);

export const TRANSACTION_TYPES = [
  "income",
  "expense",
  "transfer_out",
  "transfer_in",
  "refund",
  "adjustment",
  "opening",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/**
 * Jenis transfer (Blueprint F.5):
 * - regular            transfer biasa
 * - capital_injection  setoran modal, Pribadi → Usaha
 * - owner_loan         pinjaman pemilik, Pribadi → Usaha (jadi hutang usaha ke pemilik)
 * - owner_draw         prive / ambil untuk pribadi, Usaha → Pribadi
 * - loan_repayment     pengembalian pinjaman pemilik, Usaha → Pribadi
 */
export const TRANSFER_KINDS = ["regular", "capital_injection", "owner_loan", "owner_draw", "loan_repayment"] as const;
export type TransferKind = (typeof TRANSFER_KINDS)[number];

export const transfers = pgTable("transfers", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromWalletId: uuid("from_wallet_id")
    .notNull()
    .references(() => wallets.id),
  toWalletId: uuid("to_wallet_id")
    .notNull()
    .references(() => wallets.id),
  amount: money("amount").notNull(),
  feeAmount: money("fee_amount").notNull().default(0),
  /** Transaksi expense "Biaya Admin" milik transfer ini (bukan salah satu dari 2 kaki). */
  feeTransactionId: uuid("fee_transaction_id"),
  transferKind: text("transfer_kind", {
    enum: TRANSFER_KINDS,
  })
    .notNull()
    .default("regular"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  description: text("description"),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  version: integer("version").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (t) => [
  check("transfers_amount_positive", sql`${t.amount} > 0`),
  check("transfers_fee_non_negative", sql`${t.feeAmount} >= 0`),
  check("transfers_different_wallets", sql`${t.fromWalletId} <> ${t.toWalletId}`),
]);

export const importBatches = pgTable("import_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  walletId: uuid("wallet_id")
    .notNull()
    .references(() => wallets.id),
  fileName: text("file_name").notNull(),
  rowCount: integer("row_count").notNull(),
  totalIncome: money("total_income").notNull().default(0),
  totalExpense: money("total_expense").notNull().default(0),
  status: text("status", { enum: ["draft", "committed", "reverted"] }).notNull(),
  /** Anti-dobel: tombol "Simpan semua" ditekan dua kali = tetap 1 impor. */
  idempotencyKey: text("idempotency_key"),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: createdAt(),
  revertedAt: timestamp("reverted_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("import_batches_idempotency_unique")
    .on(t.createdBy, t.idempotencyKey)
    .where(sql`${t.idempotencyKey} is not null`),
]);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    walletId: uuid("wallet_id")
      .notNull()
      .references(() => wallets.id),
    categoryId: uuid("category_id").references(() => categories.id),
    type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
    amount: money("amount").notNull(),
    direction: smallint("direction").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    description: text("description"),
    notes: text("notes"),
    status: text("status", { enum: ["cleared", "pending", "void"] }).notNull().default("cleared"),
    transferId: uuid("transfer_id").references(() => transfers.id),
    refundOfId: uuid("refund_of_id"),
    importBatchId: uuid("import_batch_id").references(() => importBatches.id),
    /** Kunci anti-dobel: dua kali klik Simpan dengan kunci sama = 1 transaksi (AC-24). */
    idempotencyKey: text("idempotency_key"),
    version: integer("version").notNull().default(1),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check("transactions_amount_positive", sql`${t.amount} > 0`),
    check("transactions_amount_max", sql`${t.amount} <= 999999999999`),
    check("transactions_direction", sql`${t.direction} in (-1, 1)`),
    index("transactions_workspace_date_idx").on(t.workspaceId, t.occurredAt),
    index("transactions_wallet_date_idx").on(t.walletId, t.occurredAt),
    index("transactions_transfer_idx").on(t.transferId),
    index("transactions_category_idx").on(t.categoryId),
    index("transactions_batch_idx").on(t.importBatchId),
    uniqueIndex("transactions_idempotency_unique")
      .on(t.createdBy, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("tags_name_unique").on(t.workspaceId, sql`lower(${t.name})`)],
);

export const transactionTags = pgTable(
  "transaction_tags",
  {
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.transactionId, t.tagId] })],
);

/** Disiapkan untuk upload struk (belum dipakai di build pertama). */
export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  transactionId: uuid("transaction_id")
    .notNull()
    .references(() => transactions.id, { onDelete: "cascade" }),
  filePath: text("file_path").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: createdAt(),
});

export const categoryRules = pgTable(
  "category_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    matchType: text("match_type", { enum: ["contains", "equals", "starts_with"] })
      .notNull()
      .default("contains"),
    directionFilter: text("direction_filter", { enum: ["any", "income", "expense"] })
      .notNull()
      .default("any"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    priority: integer("priority").notNull().default(100),
    source: text("source", { enum: ["default", "user", "learned"] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("category_rules_workspace_idx").on(t.workspaceId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id"),
    userId: text("user_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_logs_workspace_idx").on(t.workspaceId, t.createdAt),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  ],
);

/* ------------------------------------------------------------------ */
/* Fase 2: kontak, hutang piutang                                      */
/* ------------------------------------------------------------------ */

/** Orang/toko yang berhutang atau dihutangi (pelanggan, supplier, teman). */
export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("contacts_name_unique").on(t.workspaceId, sql`lower(${t.name})`)],
);

/**
 * Hutang (payable: kita berhutang) dan piutang (receivable: orang lain berhutang ke kita).
 * Membuat hutang/piutang TIDAK mengubah saldo. Sisa dihitung dari pembayaran yang
 * transaksinya masih aktif, jadi tidak ada kolom "sisa" yang bisa salah (Blueprint F.9).
 */
export const debts = pgTable(
  "debts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id),
    kind: text("kind", { enum: ["receivable", "payable"] }).notNull(),
    amount: money("amount").notNull(),
    description: text("description"),
    issuedOn: date("issued_on", { mode: "string" }).notNull(),
    dueOn: date("due_on", { mode: "string" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check("debts_amount_positive", sql`${t.amount} > 0`),
    check("debts_amount_max", sql`${t.amount} <= 999999999999`),
    index("debts_workspace_idx").on(t.workspaceId),
  ],
);

/** Satu pembayaran = satu transaksi nyata (income/expense) di wallet. */
export const debtPayments = pgTable(
  "debt_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    debtId: uuid("debt_id")
      .notNull()
      .references(() => debts.id, { onDelete: "cascade" }),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("debt_payments_debt_idx").on(t.debtId),
    uniqueIndex("debt_payments_transaction_unique").on(t.transactionId),
  ],
);
