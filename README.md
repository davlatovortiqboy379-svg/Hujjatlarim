# 📁 Hujjatlarim

**Hujjatlarim** is a modern web and installable mobile app (PWA) for securely storing and organizing personal and family documents, sharing selected files with family members through explicit permissions, and creating passport/visa photos right inside the browser.

---

## ✨ Key Features

- **Personal Document Vault**
  - Organize documents into 7 dedicated categories: *Passports, Birth Certificates, Marriage Certificates, Diplomas, Property Documents, Photos, and Other*.
  - Automatic client-side image compression to JPEG with local device caching.
  - Grid and List views, instant search, and fullscreen preview.

- **Personal & Family Workspaces**
  - Switch effortlessly between your **Personal Vault** and **Family Group** anytime.
  - Invite family members with single-use invite links/codes and ready-to-send messages via **Telegram, WhatsApp, SMS, Email**, or the native device share sheet.
  - Grant time-limited or unlimited access per document or per category, and revoke access anytime.
  - One-tap **“Share all folders”** action to quickly grant a family member access to every category.
  - Immutable **Access History** logging who viewed which document and when.

- **ID & Passport Photo Studio (100% Free & Client-Side)**
  - Automatic background removal powered by `MediaPipe` with manual brush refinement and Undo support.
  - Ready-made presets including Passport, ID card, and **2×2 (US Visa / Green Card)**.
  - 16 studio-cutout outfits for Men and Women split into **Formal** and **Casual** sections.
  - Color adjustments, studio vignette, JPG quality slider with live file-size estimate (KB), and printable `10×15` sheet with optional cutting guides.

- **Security & Privacy**
  - **Google Sign-In** authentication.
  - Optional per-user **app lock password** (PBKDF2-SHA256) with configurable auto-lock timeout.
  - Default-deny **Firestore Security Rules**: documents stay private unless the owner explicitly grants permission.
  - Sensitive user fields (email, contact) are isolated from public profile records, and image payloads are stored separately from document metadata.

- **Installable PWA & Bilingual UI**
  - Installable as a standalone app on Android, iOS Safari, and Desktop.
  - Automatic install invitation on entry with platform-specific setup guides (including in-app browsers such as Telegram/Instagram).
  - Offline indicator and cached asset support.
  - Full **Uzbek (`UZ`)** and **English (`EN`)** language support with light and dark modes.

---

## 🛠 Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend / Cloud:** Firebase Authentication (Google Sign-In), Cloud Firestore (real-time `onSnapshot`)
- **On-Device Computer Vision:** `@mediapipe/tasks-vision`
- **PWA:** `vite-plugin-pwa` (Workbox offline caching & Web App Manifest)

---

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Run TypeScript type check
npm run lint
```

> **Note:** Make sure your Firebase configuration file (`firebase-applet-config.json`) and `firestore.rules` are connected to your own Firebase project before deploying.

---

## 🔐 Security Notes

- Never commit secret API keys, tokens, or `.env` files to a public repository.
- Review and verify `firestore.rules` in your Firebase Console before sharing the app broadly.

---

## 📄 License

Created for personal and family use.
