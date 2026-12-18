
# Invoice Management API

**Base URL:** `/api/invoices`

**Module:** Invoice Management

**Project:** StockManager**Sprint:** SCRUM-30

This API provides invoice creation, retrieval, modification, filtering and controlled archiving.

Invoices support two types:
- `PURCHASE`: Purchase invoice associated with a supplier.
- `SALE`: Sales invoice associated with a customer.

---

## 1. List invoices

**GET** `/api/invoices`

Returns invoices ordered by invoice date (descending).

Archived invoices are excluded by default.

### Query parameters

| Parameter | Type | Description |
|---|---|---|
| `startDate` | Date / ISO 8601 | Inclusive start date |
| `endDate` | Date / ISO 8601 | Inclusive end date |
| `type` | String | `PURCHASE` or `SALE` |
| `source` | String | `MANUAL`, `SCAN` or `IMPORT` |
| `status` | String | Invoice status |
| `includeArchived` | Boolean | Set to `true` to include archived invoices |

### Supported statuses

- `DRAFT`
- `UNPAID`
- `PARTIALLY_PAID`
- `PAID`
- `CANCELLED`

### Example

```http
GET /api/invoices?type=PURCHASE&status=UNPAID&startDate=2026-12-01&endDate=2026-12-31
```

### Include archived invoices

```http
GET /api/invoices?includeArchived=true
```

### Success response

HTTP `200 OK`

```json
{
  "status": "success",
  "results": 1,
  "data": [
    {
      "id": "invoice_id",
      "invoiceNumber": "PUR-2026-001",
      "type": "PURCHASE",
      "source": "MANUAL",
      "totalAmount": 200,
      "paidAmount": 0,
      "status": "UNPAID",
      "archivedAt": null
    }
  ]
}
```

---

## 2. Get invoice details

**GET** `/api/invoices/:id`

Returns a complete invoice with its associated data:

- Supplier or customer.
- Invoice items.
- Products associated with each item.
- Related debt and payments.
- Related stock movements.

Archived invoices remain accessible through this endpoint.

### Example

```http
GET /api/invoices/invoice_id
```

### Success response

HTTP `200 OK`

```json
{
  "status": "success",
  "data": {
    "id": "invoice_id",
    "invoiceNumber": "PUR-2026-001",
    "type": "PURCHASE",
    "source": "MANUAL",
    "invoiceDate": "2026-12-18T10:00:00.000Z",
    "dueDate": "2027-01-18T00:00:00.000Z",
    "totalAmount": 200,
    "paidAmount": 0,
    "status": "UNPAID",
    "archivedAt": null,
    "supplier": {},
    "customer": null,
    "items": [],
    "debt": null,
    "stockMovements": []
  }
}
```

---

## 3. Create invoice

**POST** `/api/invoices`

Creates an invoice and its associated items in a single database transaction.

### Purchase invoice example

```json
{
  "invoiceNumber": "PUR-2026-001",
  "type": "PURCHASE",
  "source": "MANUAL",
  "status": "UNPAID",
  "supplierId": "SUPPLIER_ID",
  "invoiceDate": "2026-12-18T10:00:00.000Z",
  "dueDate": "2027-01-18T00:00:00.000Z",
  "notes": "Purchase invoice",
  "items": [
    {
      "productId": "PRODUCT_ID",
      "quantity": 2,
      "unitPrice": 100
    }
  ]
}
```

### Sales invoice example

```json
{
  "invoiceNumber": "SALE-2026-001",
  "type": "SALE",
  "source": "MANUAL",
  "status": "DRAFT",
  "customerId": "CUSTOMER_ID",
  "items": [
    {
      "productId": "PRODUCT_ID",
      "quantity": 1,
      "unitPrice": 150
    }
  ]
}
```

### Business rules

- `invoiceNumber` is mandatory.
- `type` must be `PURCHASE` or `SALE`.
- `source` must be `MANUAL`, `SCAN` or `IMPORT`.
- A purchase invoice requires a valid supplier and no customer.
- A sales invoice requires a valid customer and no supplier.
- At least one invoice item is required.
- A maximum of 500 items is allowed.
- Product references must exist in the database.
- Each product can appear only once per invoice.
- Quantity must be a positive integer.
- Unit price must be a non-negative number.
- Subtotals are calculated by the backend.
- The invoice total is calculated by the backend.
- `paidAmount` is initialized to zero.
- The client cannot set the total or paid amount directly.
- Creating an invoice does not automatically modify stock.

### Calculations

For each item:

`subtotal = quantity × unitPrice`

For the invoice:

`totalAmount = sum of all item subtotals`

### Success response

HTTP `201 Created`

```json
{
  "status": "success",
  "message": "Facture creee avec succes.",
  "data": {
    "id": "invoice_id",
    "invoiceNumber": "PUR-2026-001",
    "type": "PURCHASE",
    "totalAmount": 200,
    "paidAmount": 0,
    "status": "UNPAID",
    "items": []
  }
}
```

---

## 4. Update invoice

**PUT** `/api/invoices/:id`

Updates invoice information.

The endpoint supports partial updates of invoice metadata.

The `items` property is optional. When supplied, it replaces the complete list of existing invoice items.

### Example

```json
{
  "invoiceNumber": "PUR-2026-002",
  "notes": "Updated purchase invoice",
  "items": [
    {
      "productId": "PRODUCT_ID",
      "quantity": 3,
      "unitPrice": 110
    }
  ]
}
```

### Business rules

- The invoice must exist.
- Archived invoices cannot be modified.
- `paidAmount` cannot be modified through this endpoint.
- Invoice totals are recalculated when items are replaced.
- Product and third-party references must be valid.
- An invoice with an existing debt, recorded payments or stock movements cannot have its items or associated third party modified.
- An invoice cannot be cancelled if it already has payments, an associated remaining debt or stock movements.
- The endpoint allows the statuses `DRAFT`, `UNPAID` and `CANCELLED`.
- Payment-related status transitions must be handled by the payment workflow.

### Success response

HTTP `200 OK`

```json
{
  "status": "success",
  "message": "Facture modifiee avec succes.",
  "data": {}
}
```

---

## 5. Archive invoice

**PATCH** `/api/invoices/:id/archive`

Performs a logical archive operation.

The invoice is not physically deleted from the database. Instead, the `archivedAt` field is populated with the archive date.

### Business rules

- The invoice must exist.
- Only `PAID` or `CANCELLED` invoices can be archived.
- A `PAID` invoice must have its total amount fully paid.
- An invoice with a remaining debt balance cannot be archived.
- An already archived invoice cannot be archived again.
- Archived invoices cannot be modified.
- Invoice items and related historical records are preserved.
- Archived invoices are excluded from the default invoice list.
- Archived invoices remain accessible by their ID.
- Set `includeArchived=true` to include archived invoices in the list.

### Example

```http
PATCH /api/invoices/invoice_id/archive
```

### Success response

HTTP `200 OK`

```json
{
  "status": "success",
  "message": "Facture archivee avec succes.",
  "data": {
    "id": "invoice_id",
    "status": "CANCELLED",
    "archivedAt": "2026-12-18T10:30:00.000Z"
  }
}
```

---

## 6. Error handling

All errors use a centralized response format.

### Error response

```json
{
  "status": "error",
  "message": "Validation error"
}
```

Some validation errors also include a `details` property.

### HTTP status codes

| Code | Meaning |
|---|---|
| `200` | Request successful |
| `201` | Invoice successfully created |
| `400` | Invalid request data or business rule violation |
| `404` | Invoice, product, supplier or customer not found |
| `409` | Conflict with an existing invoice, debt or financial history |
| `500` | Internal server error |

### Examples

**400 Bad Request**

Invalid invoice type, missing items or invalid quantities.

**404 Not Found**

Unknown invoice or product identifier.

**409 Conflict**

Duplicate invoice number, attempt to archive an unpaid invoice or attempt to modify an archived invoice.

---

## 7. API endpoints summary

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/invoices` | List invoices and apply filters |
| GET | `/api/invoices/:id` | Get invoice details |
| POST | `/api/invoices` | Create an invoice |
| PUT | `/api/invoices/:id` | Update an invoice |
| PATCH | `/api/invoices/:id/archive` | Archive an invoice |

---

## 8. Technical implementation

The invoice module follows the existing backend architecture:

```text
src/modules/invoices/
├── invoice.routes.js
├── invoice.controller.js
└── invoice.service.js
```

Responsibilities:

- **Routes:** Define HTTP endpoints.
- **Controller:** Handle HTTP requests and responses.
- **Service:** Implement business rules, data validation and database operations.

Technologies:

- Node.js
- Express.js
- Prisma ORM
- SQLite
- Prisma transactions
- ApiError
- asyncHandler

Invoice creation and modification use database transactions to maintain consistency between invoices and invoice items.

Stock movements and payment operations remain separate business processes.
