# PlayWithPet — Google Play Console Submission Kit (Kaif x Ahamed Studios)

Aligned to the PlayWithPet codebase (`com.playwithpet.app`, version `1.3.0`, `versionCode: 6`, **Target Android API 36 / Android 16**).

---

## 1. Pre-Creation Checklist

### A. App Build (`.aab`)
- **Format:** Android App Bundle (`.aab`), configured in `eas.json` under `build.production` (`distribution: "store"`, `android.buildType: "app-bundle"`).
- **Target API Level:** `36` (Android 16) configured by Expo SDK (`rootProject.ext.targetSdkVersion = 36` in Gradle; `LEGAL_CONFIG.targetAndroidApiLevel = 36`).
- **Upload Key (`.jks` / keystore):**
  - Managed via Expo EAS remote credentials when building with `eas build --platform android --profile production` (or local release keystore if building offline — **never lose or overwrite your production keystore/credentials**).
  - After uploading the first `.aab` to Google Play, copy the **App signing key certificate SHA-1 & SHA-256** from **Play Console → Setup → App signing** into Firebase Console → Project Settings → Android app (`com.playwithpet.app`) so Google Sign-In works on Play-signed builds.

### B. Store Listing Text
- **App title** *(11 / 30 chars)*:
  `PlayWithPet`
- **Short description** *(73 / 80 chars)*:
  `Track pet health, reminders, local vets, adoption & lost pets in one app.`
- **Full description** *(1,341 / 4,000 chars)*:
  ```text
  PlayWithPet by Kaif x Ahamed Studios is your all-in-one pet care companion for organizing pet profiles, health records, local pet services, adoption workflows, lost & found alerts, and community connections.

  KEY FEATURES
  • Digital Pet Profiles & Offline Health Records
    Keep pets, vet visits, medical notes, medications, and vaccination logs privately on your device using local SQLite storage—available even without internet.

  • Smart Local Care Reminders
    Receive local device reminders for upcoming vaccinations, active medications, and scheduled vet appointments.

  • Optional Cloud Backup & Sync
    Sign in with Google and back up your pet text records to your private Cloud Firestore space while keeping pet photos on your device.

  • Global Local Pet Services Discovery
    Search veterinary clinics, groomers, boarding, trainers, pet shops, and emergency care by city worldwide or nearby GPS location (foreground-only when requested).

  • Pet Adoption & Lost/Found Workflows
    Browse genuine adoption listings, submit and track adoption applications, and publish or browse local lost & found pet alerts.

  • Moderated Pet Parent Community
    Join pet groups, share care tips, send 1:1 messages, and use built-in Report & Block tools for community safety.

  • No Ads & Full Account Deletion
    PlayWithPet contains zero third-party ads and lets you permanently delete your account and cloud data anytime from Profile → Delete Account.
  ```

### C. Graphics & Media
- **App icon (`512 × 512 px`, 32-bit PNG with alpha, ≤ 1,024 KB):**
  Generated at `docs/play-store/assets/app-icon-512x512.png`
- **Feature graphic (`1,024 × 500 px`, 24-bit PNG, no alpha):**
  Generated at `docs/play-store/assets/feature-graphic-1024x500.png`
- **Phone screenshots (Required manually from live device/emulator):**
  Capture **2 to 8** genuine portrait screenshots (`1080 × 1920 px`, JPEG or 24-bit PNG with no alpha, ≤ 8 MB each) showing Dashboard, Pet Profile, Local Pet Services, Community, and Adoption.

### D. Live Privacy Policy URL
- Configured in `src/config/legal.ts` (`LEGAL_CONFIG.privacyPolicyUrl`):
  `https://kaif-dev-agency.vercel.app/privacy-policy`
- Ready-to-deploy Next.js route snippet provided at:
  `docs/play-store/privacy-policy-nextjs-page.tsx.txt` (copy into `app/privacy-policy/page.tsx` in your Vercel project)
- Static HTML policy pages also maintained in `docs/legal/` (`privacy-policy.html`, `terms-of-service.html`, `community-guidelines.html`, `account-deletion.html`).
- Ensure `https://kaif-dev-agency.vercel.app/privacy-policy` (and optionally `/account-deletion`) returns HTTP 200 publicly before submitting in Play Console.

---

## 2. Step-by-Step in Google Play Console (+ Create App)

1. **Basic Details**
   - App name: `PlayWithPet`
   - Default language: `English (United States)`
   - App or game: `App`
   - Free or paid: `Free`

2. **App Content Declarations**
   - **Privacy Policy:** `https://kaif-dev-agency.vercel.app/privacy-policy`
   - **Ads:** Select **"No, my app does not contain ads"** (verified: no ad SDKs in `package.json`).
   - **Content Rating (IARC):** Declare User-Generated Content / social sharing with built-in **Report** & **Block** moderation (`communityPosts`, `contentReports`, `userBlocks`).
   - **Target Audience:** `13–15, 16–17, 18 and over` (or `18+` — do **not** declare as designed primarily for children under 13).
   - **Data Safety:**
     - Collects personal info (**Name**, **Email address**, **User IDs**) via Google Sign-In / Firebase Auth (`users/{uid}`) and optional **Approximate/Precise Location** (foreground-only when user taps *Use Location* / *Use GPS*, sent to OpenStreetMap Nominatim/Overpass APIs).
     - User-generated app content (community posts, adoption listings, lost/found reports, bookings).
     - Pet photos stay local in app storage (never uploaded to Firebase Storage).
     - Data encrypted in transit (HTTPS/TLS).
     - Account deletion supported both in-app (**Profile → Delete Account**) and externally (`https://kaif-dev-agency.vercel.app/account-deletion` / email).

3. **Closed Testing & 14-Day Continuous Opt-In Rule**
   - Go to **Testing → Closed testing**, create a release, upload the production `.aab` (`eas build --platform android --profile production`).
   - Add **15–20 testers** (friends, family, classmates) to ensure at least **12 testers** opt in and keep PlayWithPet installed for **14 continuous days** before **Apply for production** unlocks.
