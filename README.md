# Da Lat Trip Planner

React + Vite travel planner with vintage brown responsive UI.

## Run locally
1. Install Node.js LTS.
2. Copy `.env.example` to `.env.local` and fill Firebase + Google Maps settings (instructions below).
3. Run `npm install`.
4. Run `npm run dev`.

## Firebase cloud database + accounts
1. Create a Firebase project at https://console.firebase.google.com/ and add a Web app.
2. In Authentication > Sign-in method, enable **Email/Password**.
3. Create a Cloud Firestore database.
4. Publish the rules in `firestore.rules` in Firestore > Rules.
5. Copy the Web app config into `.env.local` (the VITE_FIREBASE_* values).
6. Restart the Vite server. Visitors can create their own accounts. Each account's itinerary is stored in `users/{uid}/trips/main` and is private to that account under the supplied rules.

## Google Maps
1. Create/select a Google Cloud project and attach billing.
2. Enable **Maps JavaScript API** and **Routes API**.
3. Create an API key and set it as `VITE_GOOGLE_MAPS_API_KEY`.
4. Restrict the key by HTTP referrer to localhost during development and your production domain after deployment. Restrict API access to Maps JavaScript API and Routes API.
5. The map shows selected places for the selected day, computes a route and displays distance/time per leg. Add a specific address to each location for accurate geocoding.

Google Maps Platform usage can incur charges. Configure quotas, budget alerts and API restrictions in Google Cloud before sharing publicly.

## Deploy publicly on Vercel
1. Push the project to a GitHub repository (do not commit `.env.local`).
2. Import the repository at https://vercel.com/new.
3. Keep Build Command `npm run build` and Output Directory `dist`.
4. Add the same `VITE_FIREBASE_*` and `VITE_GOOGLE_MAPS_API_KEY` variables in Vercel Project Settings > Environment Variables for Production, Preview and Development as needed.
5. Deploy. Add the deployed domain to Firebase Authentication > Settings > Authorized domains and to the Google Maps API key's HTTP referrer restrictions.
6. Every visitor can register and use their own private itinerary. Share the Vercel URL with them.

## Notes
- Firebase Web configuration and a browser-restricted Google Maps key are client-side configuration; never put service-account credentials or private server keys in VITE_ variables.
- Existing local browser data is migrated to the first Firebase account on first sign-in if that account has no saved trip.
- `vercel.json` provides SPA fallback routing.
