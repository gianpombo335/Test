# Stockroom

A lightweight, responsive inventory app prototype. It runs without a build step or third-party JavaScript packages.

## Run it

Open `index.html` in a modern browser. For consistent local storage behavior, you can instead serve this folder:

```sh
python -m http.server 8000
```

Then visit <http://localhost:8000>.

## Included

- Overview dashboard with inventory metrics, stock health, movement chart, and recent activity
- Product catalog with search, category/location/status filters, create/edit flows, and CSV export
- Receive, remove, adjust, and transfer stock workflows with validation and activity history
- Multiple locations, low-stock indicators, and category/stock-health reports
- Responsive layouts and browser-local persistence

The starter data is a demo workspace. Changes are saved in the current browser using `localStorage`; this prototype does not yet include accounts, a shared database, or cloud synchronization.
