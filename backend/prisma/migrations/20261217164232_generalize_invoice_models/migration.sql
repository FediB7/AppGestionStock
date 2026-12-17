-- ==========================================================
-- SCRUM-29: Generalize PurchaseInvoice into Invoice
-- Preserve existing invoices, invoice items, debts and movements
-- ==========================================================

PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

-- 1. Rename existing invoice tables to temporary names.
-- SQLite updates the foreign key references when tables are renamed.
ALTER TABLE "PurchaseInvoice" RENAME TO "Invoice_old";
ALTER TABLE "PurchaseInvoiceItem" RENAME TO "InvoiceItem_old";

-- 2. Create the new generic Invoice table.
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceNumber" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PURCHASE',
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "invoiceDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" DATETIME,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "paidAmount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "notes" TEXT,
    "supplierId" TEXT,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Invoice_supplierId_fkey"
        FOREIGN KEY ("supplierId")
        REFERENCES "Supplier" ("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Invoice_customerId_fkey"
        FOREIGN KEY ("customerId")
        REFERENCES "Customer" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

-- 3. Migrate existing purchase invoices.
INSERT INTO "Invoice" (
    "id",
    "invoiceNumber",
    "type",
    "source",
    "invoiceDate",
    "dueDate",
    "totalAmount",
    "paidAmount",
    "status",
    "notes",
    "supplierId",
    "customerId",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "invoiceNumber",
    'PURCHASE',
    'MANUAL',
    "invoiceDate",
    NULL,
    "totalAmount",
    "paidAmount",
    "status",
    "notes",
    "supplierId",
    NULL,
    "createdAt",
    "updatedAt"
FROM "Invoice_old";

-- 4. Create the new generic InvoiceItem table.
CREATE TABLE "InvoiceItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quantity" INTEGER NOT NULL,
    "unitPrice" REAL NOT NULL,
    "subtotal" REAL NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvoiceItem_invoiceId_fkey"
        FOREIGN KEY ("invoiceId")
        REFERENCES "Invoice" ("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InvoiceItem_productId_fkey"
        FOREIGN KEY ("productId")
        REFERENCES "Product" ("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 5. Migrate existing invoice items.
INSERT INTO "InvoiceItem" (
    "id",
    "quantity",
    "unitPrice",
    "subtotal",
    "invoiceId",
    "productId",
    "createdAt"
)
SELECT
    "id",
    "quantity",
    "unitPrice",
    "subtotal",
    "invoiceId",
    "productId",
    "createdAt"
FROM "InvoiceItem_old";

-- 6. Recreate Debt with its foreign key pointing to Invoice.
-- Keep the existing SQLite column name purchaseInvoiceId.
CREATE TABLE "new_Debt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entityType" TEXT NOT NULL,
    "description" TEXT,
    "initialAmount" REAL NOT NULL,
    "remainingAmount" REAL NOT NULL,
    "dueDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "customerId" TEXT,
    "supplierId" TEXT,
    "purchaseInvoiceId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Debt_customerId_fkey"
        FOREIGN KEY ("customerId")
        REFERENCES "Customer" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Debt_supplierId_fkey"
        FOREIGN KEY ("supplierId")
        REFERENCES "Supplier" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Debt_purchaseInvoiceId_fkey"
        FOREIGN KEY ("purchaseInvoiceId")
        REFERENCES "Invoice" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_Debt" (
    "id",
    "entityType",
    "description",
    "initialAmount",
    "remainingAmount",
    "dueDate",
    "status",
    "customerId",
    "supplierId",
    "purchaseInvoiceId",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "entityType",
    "description",
    "initialAmount",
    "remainingAmount",
    "dueDate",
    "status",
    "customerId",
    "supplierId",
    "purchaseInvoiceId",
    "createdAt",
    "updatedAt"
FROM "Debt";

DROP TABLE "Debt";
ALTER TABLE "new_Debt" RENAME TO "Debt";

-- 7. Recreate StockMovement with its foreign key pointing to Invoice.
CREATE TABLE "new_StockMovement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT,
    "reference" TEXT,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "productId" TEXT NOT NULL,
    "invoiceId" TEXT,
    CONSTRAINT "StockMovement_productId_fkey"
        FOREIGN KEY ("productId")
        REFERENCES "Product" ("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StockMovement_invoiceId_fkey"
        FOREIGN KEY ("invoiceId")
        REFERENCES "Invoice" ("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_StockMovement" (
    "id",
    "type",
    "quantity",
    "reason",
    "reference",
    "source",
    "createdAt",
    "productId",
    "invoiceId"
)
SELECT
    "id",
    "type",
    "quantity",
    "reason",
    "reference",
    "source",
    "createdAt",
    "productId",
    "invoiceId"
FROM "StockMovement";

DROP TABLE "StockMovement";
ALTER TABLE "new_StockMovement" RENAME TO "StockMovement";

-- 8. Remove old temporary tables after migrating their data and relations.
DROP TABLE "InvoiceItem_old";
DROP TABLE "Invoice_old";

-- 9. Recreate indexes.
CREATE INDEX "Invoice_invoiceDate_idx" ON "Invoice"("invoiceDate");
CREATE INDEX "Invoice_type_idx" ON "Invoice"("type");
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

CREATE UNIQUE INDEX "Invoice_supplierId_invoiceNumber_key"
ON "Invoice"("supplierId", "invoiceNumber");

CREATE UNIQUE INDEX "Invoice_customerId_invoiceNumber_key"
ON "Invoice"("customerId", "invoiceNumber");

CREATE INDEX "InvoiceItem_invoiceId_idx"
ON "InvoiceItem"("invoiceId");

CREATE INDEX "InvoiceItem_productId_idx"
ON "InvoiceItem"("productId");

CREATE UNIQUE INDEX "Debt_purchaseInvoiceId_key"
ON "Debt"("purchaseInvoiceId");

CREATE INDEX "Debt_customerId_idx" ON "Debt"("customerId");
CREATE INDEX "Debt_supplierId_idx" ON "Debt"("supplierId");
CREATE INDEX "Debt_status_idx" ON "Debt"("status");

CREATE INDEX "StockMovement_productId_idx"
ON "StockMovement"("productId");

CREATE INDEX "StockMovement_createdAt_idx"
ON "StockMovement"("createdAt");

CREATE INDEX "StockMovement_invoiceId_idx"
ON "StockMovement"("invoiceId");

-- 10. Restore foreign key enforcement.
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;