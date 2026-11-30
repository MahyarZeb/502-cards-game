# Developers
Muhammad Mahyar Zeb 23i2031
Muhammad Yasim Malik 23i3001
# 502 Card Game

A 502 shedding-card game built with Expo and React Native. Play against 1–5 AI opponents, view the rules, and browse saved match results.

## Features

- Choose a player name and the number of AI opponents.
- Play cards that match the discard pile by suit or value.
- Use special cards: 2s pass draw penalties, the Ace of Spades gives a five-card penalty, 8s skip a turn, and Jacks let you choose a suit.
- Empty your hand to win a round. Avoid reaching 502 points; the last player remaining wins.
- View match history saved in Firebase Firestore.

## Requirements

- Node.js and npm
- Expo-compatible device/emulator, or a browser for web

## Getting started

1. Install dependencies:

   ```sh
   npm install
   ```

2. Start the Expo development server:

   ```sh
   npm start
   ```

3. Use the Expo CLI prompts to open the app on a device or emulator. You can also start a platform directly:

   ```sh
   npm run android
   npm run ios
   npm run web
   ```

## Firebase

Match history is stored in the `game_history` Firestore collection. The Firebase app configuration is in `firebase/config.ts`. To use a different Firebase project, replace that configuration and enable Cloud Firestore for the project.
