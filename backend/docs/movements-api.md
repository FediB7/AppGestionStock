

\# Stock Movements API — StockManager



\## Base URL



`http://localhost:5000/api/movements`



\## 1. Register stock entry



\- Method: POST

\- Endpoint: `/api/movements/in`

\- Success: 201 Created



Request body:



```json

{

&#x20; "productId": "product-id",

&#x20; "quantity": 10,

&#x20; "reason": "Stock replenishment",

&#x20; "source": "MANUAL",

&#x20; "reference": "ENTRY-001"

}

```



Increases the product quantity and records an IN movement in a single transaction.



\## 2. Register stock exit



\- Method: POST

\- Endpoint: `/api/movements/out`

\- Success: 201 Created



Uses the same request structure as stock entry.



Decreases the product quantity only when sufficient stock is available.



\## 3. Get movement history



\- Method: GET

\- Endpoint: `/api/movements`

\- Success: 200 OK



Optional query parameters:



\- `type`: IN or OUT

\- `productId`: filter by product

\- `startDate`: inclusive start date

\- `endDate`: inclusive end date



Example:



`GET /api/movements?type=IN\&startDate=2026-12-01\&endDate=2026-12-31`



\## 4. Get movement details



\- Method: GET

\- Endpoint: `/api/movements/:id`

\- Success: 200 OK

\- Error: 404 Not Found



Returns movement details, product information and associated invoice information.



\## 5. Get movements by product



\- Method: GET

\- Endpoint: `/api/movements/product/:productId`

\- Success: 200 OK



Supports the same date and type filters.



Example:



`GET /api/movements/product/product-id?startDate=2026-12-01\&endDate=2026-12-31`



\## Business rules



\- Movement type is IN or OUT.

\- Quantity must be a positive integer.

\- Product must exist.

\- An OUT movement cannot exceed available stock.

\- The stock update and movement creation use the same Prisma transaction.

\- Failed transactions roll back both operations.

\- Source defaults to MANUAL.

\- Invoice association is optional.



\## HTTP status codes



| Code | Meaning |

|---|---|

| 200 | Request successful |

| 201 | Movement created |

| 400 | Invalid input or filters |

| 404 | Product or movement not found |

| 409 | Insufficient stock |

| 500 | Internal server error |



\## Tests performed



\- Stock entry

\- Stock exit

\- Insufficient stock rejection

\- Global movement history

\- Product movement history

\- Date filtering

\- Type filtering

\- Invalid type rejection

\- Invalid date rejection

\- Inconsistent date period rejection



