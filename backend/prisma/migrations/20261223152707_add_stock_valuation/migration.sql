-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN "stockValueAfterMillimes" INTEGER;
ALTER TABLE "StockMovement" ADD COLUMN "stockValueBeforeMillimes" INTEGER;
ALTER TABLE "StockMovement" ADD COLUMN "unitCostMillimes" INTEGER;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reference" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "brand" TEXT,
    "purchasePrice" REAL NOT NULL DEFAULT 0,
    "sellingPrice" REAL NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minQuantity" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT,
    "image" TEXT,
    "categoryId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "stockValueMillimes" INTEGER NOT NULL DEFAULT 0,
    "averageCostMillimes" INTEGER NOT NULL DEFAULT 0,
    "valuationStartedAt" DATETIME,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("brand", "categoryId", "createdAt", "description", "id", "image", "location", "minQuantity", "name", "purchasePrice", "quantity", "reference", "sellingPrice", "updatedAt") SELECT "brand", "categoryId", "createdAt", "description", "id", "image", "location", "minQuantity", "name", "purchasePrice", "quantity", "reference", "sellingPrice", "updatedAt" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE UNIQUE INDEX "Product_reference_key" ON "Product"("reference");
CREATE INDEX "Product_name_idx" ON "Product"("name");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
