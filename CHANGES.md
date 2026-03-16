Fixes applied to resolve package/install/build issues

What I ran:

- npm install
- npm run build

Changes made:

1) Fixed CSS @import order
   - File: src/index.css
   - Moved the Google fonts @import to the very top of the file so that `@import` precedes other rules (@tailwind directives). This resolves the build-time error: `@import must precede all other statements`.

2) Fixed missing image asset import
   - File: src/components/contracts/ContractPhotoPreviewDialog.tsx
   - The component imported `@/assets/contract-template.png`, which did not exist in the repository. Updated the import to use the present file `@/assets/contract-template-source.png`.

Verification steps:

1) Install dependencies:

   npm install

2) Build the app:

   npm run build

Notes:

- npm install completed successfully in my run. `npm ci` was attempted but did not produce output here; `npm install` succeeded.
- The build now completes. There is a warning about large bundle sizes and an outdated browserslist database. You can update browserslist data with:

  npx update-browserslist-db@latest

- If you prefer a different file name or want me to add a small test that covers the ContractPhotoPreviewDialog import, I can add that next.
