# Products API — StockManager

## Base URL

`http://localhost:5000/api/products`

## 1. List products

- Method: GET
- Endpoint: `/api/products`
- Success: 200 OK

Returns all products, including their associated category and relation counts.

## 2. Get product details

- Method: GET
- Endpoint: `/api/products/:id`
- Success: 200 OK
- Error: 404 Not Found

Returns product details, category information, invoice item count and stock movement count.

## 3. Create product

- Method: POST
- Endpoint: `/api/products`
- Success: 201 Created

Request body:

```json
{
  "reference": "PROD-001",
  "name": "Sunglasses",
  "description": "Polarized sunglasses",
  "brand": "Example Brand",
  "purchasePrice": 12.5,
  "sellingPrice": 18.9,
  "quantity": 20,
  "minQuantity": 5,
  "location": "Shelf A",
  "categoryId": "category-id"
}
```powershell
