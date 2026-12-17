# Café Angular frontend

The Angular app contains the menu, ordering, tracking, customer account, cashier and admin screens. It uses JavaScript components, HTML templates, CSS, Angular Router, template-driven forms and HttpClient. ASP.NET Core provides the JSON API, secure Identity cookies and SQL Server access.

From the repository root, using Node.js 24 and npm:

```powershell
npm --prefix CafeManagement.Web ci
npm --prefix CafeManagement.Web run build
dotnet run --project CafeManagement.Api --launch-profile https
```

Open `https://localhost:7128/`. The Angular build writes generated files to `CafeManagement.Api/wwwroot/app` and ASP.NET serves the Angular page for direct links. Complete the [database and HTTPS setup](../RUN-RESTAURANT.md) first on a fresh machine. Build Angular before publishing ASP.NET so the publish includes the generated assets.

For Angular development with live reload, keep ASP.NET running on port 7128. In another PowerShell terminal, run:

```powershell
$env:NODE_USE_SYSTEM_CA = '1'
npm --prefix CafeManagement.Web start
```

Open `https://localhost:4200/`. The proxy sends API and image requests to ASP.NET. Windows must trust its development certificate. Supply a trusted Angular certificate with `npm --prefix CafeManagement.Web start -- --ssl-cert <path> --ssl-key <path>` if needed. Table QR links use ASP.NET’s configured `PublicWebBaseUrl`.

Look in `src/app` for the routes, page components, templates and shared HTTP service. Global styles are in `src/styles.css`.

The Angular CLI uses TypeScript tooling internally to build JavaScript source. The application code in src is JavaScript.
