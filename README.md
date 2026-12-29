# BanjirWatch — Malaysia Flood Warning, Live Weather & Community Relief Hub

**Course:** BCI2323 Web Development · Universiti Malaysia Pahang Al-Sultan Abdullah (UMPSA)  
**UN Sustainable Development Goals:** **SDG 13 (Climate Action — Target 13.1)** & **SDG 11 (Sustainable Cities & Communities)**

BanjirWatch is a responsive web application built with **HTML5, CSS3 (Bootstrap 5.3 + modular external stylesheets), JavaScript (ES6 + MapLibre GL JS), PHP 8 (PDO prepared statements), and MySQL** (plus an optional Java Servlet risk-scoring module for XAMPP Tomcat).

It addresses fragmented monsoon flood information in Malaysia—where residents often rely on unverified chat forwards and paper shelter logs—by unifying live meteorological alerts, JPS river water-level gauges, verified community ground reports, and structured relief request coordination in a single platform.

---

## Target Users

- **Residents & Commuters** in flood-prone Malaysian states (Pahang, Terengganu, Kelantan, Selangor, Johor, Sabah, Sarawak) checking road passability, rainfall, and nearby PPS shelters.
- **Community Volunteers & NGO Coordinators (`admin`)** verifying ground flood reports, prioritizing critical alerts, dispatching relief aid, and managing platform users.

---

## Live Deployment & Demo Accounts

- **Live Hosted URL:** *(Update this line with your deployed PHP/MySQL hosting URL before submission)*
- **GitHub Repository:** `https://github.com/manhah12/banjirwatch`

| Role | Email | Password |
|---|---|---|
| **Administrator (NGO Coordinator)** | `admin@banjirwatch.my` | `password` |
| **Registered User (Member)** | `aisyah@banjirwatch.my` | `password` |
| **Registered User (Member)** | `farid@banjirwatch.my` | `password` |

---

## Key Features & BCI2323 Requirements Coverage

1. **User Authentication & Role-Based Access Control (`login.php`, `register.php`, `logout.php`, `includes/auth.php`)**
   - PHP session authentication with `password_hash()` / `password_verify()`, `session_regenerate_id(true)`, CSRF token validation, and two roles (`admin`, `user`).
   - Protected routes (`require_login()`, `require_admin()`) and record ownership enforcement.
2. **Complete CRUD Operations Across All 3 Core Entities**
   - **Community Flood Reports (`flood_reports`):** Create/Update (`report_form.php`), Read (`reports.php`, `report_detail.php`, `my_activity.php`, `admin.php`), Delete with Bootstrap confirmation modal (`report_delete.php`).
   - **Relief Assistance Requests (`assistance_requests`):** Create (`report_detail.php`), Read (`my_activity.php`, `admin.php`), Full Update (`aid_edit.php`, inline note update in `my_activity.php`, status dispatch/resolve in `admin.php`), Delete with confirmation modal (`my_activity.php`, `admin.php`).
   - **User Accounts (`users`):** Register (`register.php`), Self-Service Profile View/Edit & Account Deletion (`profile.php`), and Admin User Management Create/Read/Update/Delete (`admin.php`).
3. **Search, Filtering & Sorting Across Multiple Views**
   - **Ground Reports (`reports.php` + `api/reports.php`):** Live AJAX keyword search, dynamic district filter, road status filter, severity filter tabs, verification filter, and sorting (newest, severity, deepest water).
   - **My Activity (`my_activity.php`):** Search, filter, and sort on both personal relief requests and submitted flood reports.
   - **Admin Dashboard (`admin.php`):** Search, filter, and sort across Relief Requests, Flood Reports, and User Accounts tabs.
4. **Client-Side & Server-Side Validation + Safe Database Queries**
   - JavaScript validation (`assets/js/validation.js`) paired with strict PHP server-side validation, error feedback, input preservation, duplicate checks, and PDO prepared statements (`PDO::ATTR_EMULATE_PREPARES => false`).
5. **External API Integrations (Server-Side Key Protection)**
   - **Open-Meteo Weather, Geocoding, Marine & GloFAS Flood Discharge APIs** (`api/flood_intel.php`, `api/atmosphere.php`)
   - **Official Malaysia Data.gov.my — MetMalaysia Warnings/Forecasts & JPS Public Infobanjir River Gauges** (`api/flood_intel.php`, `api/rivers.php`)
   - **RainViewer Live Doppler Radar** (`assets/js/map.js`)
   - **DeepSeek AI Assistant & Gemini Google Search Grounding** (`api/ai.php`, `api/web_search.php`) — API keys stored exclusively server-side in gitignored `config.local.php`.
   - **Google News Malaysia Banjir RSS, Esri ArcGIS Geocoder & IP Geolocation** (`api/state_news.php`, `api/address_suggest.php`, `api/geolocate.php`).

---

## Local Setup (XAMPP on Windows)

1. Double-click **`CLICK_ME.bat`** (starts Apache, MySQL, and Tomcat, copies files to `C:\xampp\htdocs\banjirwatch`, imports `database/banjirwatch.sql`, and opens `http://localhost/banjirwatch/`).
2. *(Optional)* Add your own DeepSeek / Gemini API key via **`Ctrl + Shift + K`** in the browser (localhost/admin only) or by running **`set_api_key.bat`**.
3. Double-click **`STOP_SERVERS.bat`** to stop local servers.

---

## Online PHP / MySQL Web Hosting Deployment

1. Provision a **PHP 8.0+ & MySQL** hosting account (e.g., InfinityFree, AwardSpace, Hostinger, or cPanel).
2. Create a MySQL database and import **`database/banjirwatch_hosting.sql`** via phpMyAdmin (this file omits `CREATE DATABASE` / `USE` statements for shared-hosting compatibility).
3. Copy `config.example.php` to **`config.local.php`** on the server (keep it out of Git) and fill in your host's `db_host`, `db_name`, `db_user`, `db_pass`, and optional `deepseek_api_key` / `gemini_api_key`.
4. Upload all project files (excluding `CLICK_ME.bat`, `STOP_SERVERS.bat`, `setup_teammate.ps1`, and `servlet/` if Tomcat is not used) to `public_html` or `htdocs`.
5. Verify online: homepage map & live APIs, user registration/login/logout, report & aid CRUD, search/filtering, profile management, and admin dashboard.
