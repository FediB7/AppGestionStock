# Categories API — StockManager
## Base URL
`http://localhost:5000/api/categories`
## 1. List categories
- Method: GET
- Endpoint: `/api/categories`
- Success: 200 OK
Returns all categories ordered by name, including the number of associated products.
## 2. Get category by ID
- Method: GET
- Endpoint: `/api/categories/:id`
- Success: 200 OK
- Error: 404 Not Found
## 3. Create category
- Method: POST
- Endpoint: `/api/categories`
- Success: 201 Created
Request body:
```json
{
  "name": "Lunettes de soleil",
  "description": "Collection de lunettes solaires"
}
```
Validation:
- Name is required.
- Name must not be empty.
- Maximum name length: 100 characters.
- Description is optional.
- Maximum description length: 500 characters.
- Category names must be unique.
Possible errors:
- 400 Bad Request: invalid data.
- 409 Conflict: category name already exists.
## 4. Update category
- Method: PUT
- Endpoint: `/api/categories/:id`
- Success: 200 OK
- Error: 400 Bad Request, 404 Not Found or 409 Conflict.
Request body:
```json
{
  "name": "Lunettes optiques",
  "description": "Collection optique"
}
```
## 5. Delete category
- Method: DELETE
- Endpoint: `/api/categories/:id`
- Success: 200 OK
- Error: 404 Not Found or 409 Conflict.
Business rule:
A category associated with one or more products cannot be deleted.
The API returns HTTP 409 Conflict and the number of associated products.
## HTTP status codes
| Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Category created |
| 400 | Invalid request data |
| 404 | Category not found |
| 409 | Duplicate name or category in use |
| 500 | Internal server error |
## Implementation
- Express.js REST API
- Prisma ORM
- SQLite database
- Separate routes, controllers and services
- Centralized error handling
## Tests performed
- Create category
- List categories
- Retrieve category by ID
- Update category
- Reject duplicate category name
- Reject deletion of category associated with a product
- Successfully delete unused category
- Return 404 after deletion
- Validate missing and empty category names
