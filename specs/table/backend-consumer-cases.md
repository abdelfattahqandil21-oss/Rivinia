# Table V2 — Backend Consumer Cases (easy → complex)

Status: consumer integration examples and response-shape reference. These are not new library dependencies.

## Why these APIs

Use **DummyJSON** as the main response-shape laboratory: it exposes products, users, carts, recipes, posts, comments and todos; list endpoints use envelopes with `total`, `skip` and `limit`; several endpoints support search, sorting and filtering; the API can simulate latency and HTTP status responses. Its POST/PUT/PATCH/DELETE examples are simulations and do not persist mutations.

Use **JSONPlaceholder** as a second source for the simplest raw-array response shape and related resources.

- DummyJSON docs: https://dummyjson.com/docs
- Products: https://dummyjson.com/docs/products
- Users: https://dummyjson.com/docs/users
- Carts: https://dummyjson.com/docs/carts
- Recipes: https://dummyjson.com/docs/recipes
- Posts: https://dummyjson.com/docs/posts
- Comments: https://dummyjson.com/docs/comments
- Mock HTTP: https://dummyjson.com/docs/http
- JSONPlaceholder: https://jsonplaceholder.typicode.com/

## Core consumer rule

The consumer defines the schema. The Table must not infer visible columns from the keys in the first row. The API response supplies row data and metadata; the consumer owns the selected columns, translation, formatting, authorization decisions and any mapping from transport DTOs to view models.

The Table's remote contract is transport-neutral:

```ts
interface DummyJsonPage<TRow> {
  readonly total: number;
  readonly skip: number;
  readonly limit: number;
  readonly rows: readonly TRow[];
}

function commitPage<TRow>(
  request: TableQueryContext<TRow>,
  page: DummyJsonPage<TRow>,
): void {
  request.commit({ kind: 'page', rows: page.rows, total: page.total });
}
```

`TableQueryContext` is supplied by `@rivinia/table`. The consumer maps its query to its own backend protocol and commits the already-paginated page. Do not send a paginated response as `kind: 'rows'`; that variant is for a complete result that still needs the Table's local slicing pipeline.

## Consumer-owned business filters and toolbar

For business-specific filters, the consumer can own the entire query flow and
pass the returned rows to Table. This is the preferred shape when the page
needs a particular combination of date range, inspector, phone number,
governorate, status, or other domain fields.

```html
<rv-table
  [rows]="rows()"
  [columns]="columns"
  rowKey="id"
  caption="Missions"
  [loading]="loading()"
  [dataError]="error()"
>
  <ng-template rvToolbar>
    <div class="mission-filters">
      <div class="filter-row">
        <label>From date <input type="date" /></label>
        <label>To date <input type="date" /></label>
      </div>
      <div class="filter-row">
        <label>Inspector <select><option>All</option></select></label>
        <label>Mobile number <input type="tel" /></label>
        <label>Governorate <select><option>All</option></select></label>
      </div>
      <div class="filter-actions">
        <button type="button">Search</button>
        <button type="button">Reset</button>
        <button type="button">Export</button>
      </div>
    </div>
  </ng-template>
</rv-table>
```

The example controls are illustrative; the consumer binds them to its own
form/signals and service. It may fetch on submit, debounce changes, send only
the selected fields, or combine all fields. No fixed debounce duration or
filter shape is imposed. The consumer validates values, cancels/supersedes
requests, maps the response and replaces `rows`. Table only presents the
accepted rows and the supplied loading/error state. The slot is outside the
native table, accepts multiple rows, and suppresses the built-in search.
Import `RiviniaTableToolbarDirective` from `@rivinia/table/ui`.

This path is separate from the optional managed `load` integration described
below. Choose one request owner for a given table; do not run both paths for
the same query. If the API returns a partial page, do not enable local paging
over that partial page as though it were the complete dataset.

## Case 1 — Plain array (easiest)

Endpoint:

```text
GET https://jsonplaceholder.typicode.com/todos
```

Shape:

```json
[
  { "userId": 1, "id": 1, "title": "...", "completed": false },
  { "userId": 1, "id": 2, "title": "...", "completed": true }
]
```

Use when the endpoint returns the complete small collection. Map to a stable row type, then either supply it as `rows` for local filtering/sorting/pagination or commit it as a complete `kind: 'rows'` result. Do not claim server pagination if the endpoint did not return page metadata.

Suggested columns: `id`, `title`, `completed`, `userId`. `rowKey="id"`.

## Case 2 — Standard paged envelope

Endpoint:

```text
GET https://dummyjson.com/products?limit=10&skip=0
```

Shape:

```json
{
  "products": [
    {
      "id": 1,
      "title": "...",
      "price": 9.99,
      "category": "...",
      "dimensions": { "width": 23.17, "height": 14.43, "depth": 28.01 },
      "tags": ["..."],
      "reviews": [{ "rating": 5, "comment": "..." }],
      "meta": { "createdAt": "...", "updatedAt": "..." }
    }
  ],
  "total": 194,
  "skip": 0,
  "limit": 10
}
```

Mapping:

```ts
const pageIndex = request.query.pagination?.pageIndex ?? 0;
const pageSize = request.query.pagination?.pageSize ?? 10;
const params = new URLSearchParams({
  limit: String(pageSize),
  skip: String(pageIndex * pageSize),
});

const response = await fetch(`https://dummyjson.com/products?${params}`, {
  signal: request.signal,
});
if (!response.ok) throw new Error(`Products request failed: ${response.status}`);
const payload: unknown = await response.json();
// Validate the envelope before narrowing it to the DTO type.
const page = parseDummyJsonPage<ProductDto>(payload, 'products');
request.commit({ kind: 'page', rows: page.rows, total: page.total });
```

`parseDummyJsonPage` should check that the payload is an object, the named collection is an array, and `total`/`skip`/`limit` are finite non-negative numbers. Keep this adapter in the consumer/API layer, not in Rivinia Core.

## Case 3 — Search, sort and supported filters

Examples:

```text
GET https://dummyjson.com/products/search?q=phone&limit=10&skip=0
GET https://dummyjson.com/products?sortBy=price&order=asc&limit=10&skip=0
GET https://dummyjson.com/products/category/smartphones?limit=10&skip=0
```

Map only known Table column IDs to backend field names:

```ts
const sortFields: Readonly<Record<string, string>> = {
  name: 'title',
  price: 'price',
  stock: 'stock',
};

const sort = request.query.sorting[0];
if (sort) {
  const field = sortFields[sort.columnId];
  if (!field) throw new Error(`Unsupported sort column: ${sort.columnId}`);
  params.set('sortBy', field);
  params.set('order', sort.direction);
}
```

Never forward arbitrary `columnId` values as database property names. The example API's category route is a narrow filter case; it does not prove every nested `and`/`or` filter expression is supported. For a real backend, explicitly translate the supported filter AST or reject unsupported filters rather than silently ignoring them.

## Case 4 — Nested objects (medium)

Endpoint:

```text
GET https://dummyjson.com/users?limit=10&skip=0
```

Rows contain nested `address`, `hair`, `company`, `bank` and `crypto` objects. Keep the DTO shape and define the visible schema explicitly. Project nested values with computed columns, for example:

```ts
const user = tableColumn<UserDto>();
const userColumns = [
  user.accessor('firstName', { header: () => translate('users.firstName') }),
  user.accessor('lastName', { header: () => translate('users.lastName') }),
  user.computed('city', {
    header: () => translate('users.city'),
    accessor: (row) => row.address.city,
  }),
  user.computed('department', {
    header: () => translate('users.department'),
    accessor: (row) => row.company.department,
  }),
];
```

The translation function belongs to the consumer. A signal/computed header can re-evaluate when the consumer's language changes. Raw values remain available for sorting/filtering/export; translated headers and formatted values are presentation only.

## Case 5 — Nested arrays (harder)

Endpoint:

```text
GET https://dummyjson.com/carts?limit=10&skip=0
```

Each cart contains `products[]` plus cart-level totals and a `userId`. There are two legitimate table designs:

1. **Cart summary table:** one row per cart; show total, discounted total, product count and quantity. Use `rowDetails` to render a nested Table for `cart.products`.
2. **Cart line table:** flatten each product into a `CartLine` view model. Use a composite stable identity such as `${cartId}:${productId}` because product IDs can repeat across different carts. If the API paginates carts, do not pretend the API's cart `total` is the flattened line count; either fetch/aggregate line totals correctly or keep parent pagination semantics.

## Case 6 — Arrays inside each record and detailed content

Endpoint:

```text
GET https://dummyjson.com/recipes?limit=10&skip=0
```

Recipes contain `ingredients[]`, `instructions[]`, `tags[]` and `mealType[]`. Keep the main table concise (name, cuisine, difficulty, rating, prep/cook time). Render ingredients and instructions in a row-details template or a separate detail view. Do not stringify the entire array into a cell as the default presentation.

## Case 7 — Nested relations and grouped reports (most complex)

Useful endpoints:

```text
GET https://dummyjson.com/posts?limit=10&skip=0
GET https://dummyjson.com/posts/1/comments
GET https://dummyjson.com/comments?limit=10&skip=0
GET https://dummyjson.com/users/1/posts
```

Posts include tags and a `reactions` object; comments include a nested `user`. Use computed columns for scalar projections, row details for child records, and explicit consumer transformations for report rows. If the UI needs grouped headers, footer summaries, row grouping or merged cells, define those in the Table schema (`headerPath`, `footer`, `groupBy`, span declarations); do not infer them from arbitrary response object shape.

For merged reports, the backend should return domain facts and stable row identities. The consumer defines which columns are shown and how the facts are arranged. A grouped/merged report is a presentation model, not a generic JSON flattening algorithm.

## Case 8 — Slow and failed requests

DummyJSON supports response delay and mock HTTP status endpoints:

```text
GET https://dummyjson.com/products?delay=1500&limit=10
GET https://dummyjson.com/http/404/Not_Found
GET https://dummyjson.com/http/500/Temporary_Error
```

The Table consumer should:

- pass `request.signal` to `fetch` so a superseded query can abort transport;
- check `response.ok` before parsing;
- call `request.commit({ kind: 'page', rows, total })` only for a valid page;
- call `request.fail(error)` only when the request was not aborted;
- register non-fetch resources with `request.onCleanup`, e.g. an RxJS subscription;
- preserve the last accepted page during refresh/error according to the current Table contract.

The `commit()` guard is still authoritative: a late result from a stale request must not replace the current page.

## Case 9 — Mutations and backend authority

DummyJSON's add/update/delete examples simulate the response and do not persist the change on the server. Use them to test the shape of a mutation response only. For persistence, concurrency, authorization and conflict handling, use a local mock backend or the real application API.

The Table emits edit/action intent; the consumer calls its API, handles success/conflict/validation, then updates its authoritative rows or invalidates/refreshes the managed page. UI column visibility and `canEdit` are not server authorization. The backend must authorize every row, field and mutation independently.

## Response-shape matrix

| Level | Resource | Response shape | Table technique |
|---|---|---|---|
| 1 | JSONPlaceholder todos | raw array | local rows / complete `kind: 'rows'` |
| 2 | DummyJSON products | `{ products, total, skip, limit }` | remote `kind: 'page'` |
| 3 | Products search/sort/category | envelope plus query params | explicit query-to-API adapter |
| 4 | Users | nested objects | computed columns + translated headers |
| 5 | Carts | parent rows with nested product arrays | row details or deliberate flattening |
| 6 | Recipes | multiple nested arrays | detail template / child table |
| 7 | Posts/comments/users | related resources and nested objects | master-detail / nested Table / grouped report |
| 8 | HTTP delay/error | slow or non-2xx response | cancellation, loading, fail, retry |

## Final integration acceptance

- [ ] At least one real paged envelope maps to `kind: 'page'` without a second client-side slice.
- [ ] Search and sorting map only whitelisted column IDs.
- [ ] A superseded request aborts and cannot commit stale rows.
- [ ] Non-2xx responses reach the error state and retry path.
- [ ] Nested object columns are explicitly declared and typed.
- [ ] Nested arrays use row details or a deliberate stable flattened identity.
- [ ] Columns remain consumer-defined; no runtime inference from row keys.
- [ ] A successful mutation updates the authoritative consumer data or invalidates the page cache.
- [ ] Dataset/tenant changes update `datasetKey` and isolate cached/selected/edit state.


## Recommended external-page integration

For a server-paged endpoint, bind `rows` plus `externalPage` and consume
`pageChange`/`sortChange`. Keep form filters and request cancellation in the
application. For endpoints returning the entire collection, use only `rows`
and optionally enable local operations. Managed query examples remain advanced
opt-in examples, not the default HTTP integration.
