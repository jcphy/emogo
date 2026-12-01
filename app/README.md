# EmoGo app (Expo / React Native)

Three data types, all saved on the phone first and uploaded in the background:
- Check-in tab: mood (1-5 + note) and the current GPS position
- Vlog tab: a video of up to 10 s (480p) from the front or back camera
- Status tab: upload progress, "Sync now", participant id, daily reminders (10:00 / 14:00 / 18:00 / 21:00), link to the export page

Try it on a phone with Expo Go
    npm install
    cp .env.example .env      # then put your Render URL in it
    npx expo start            # scan the QR code (iPhone camera app / Expo Go on Android)
`EXPO_PUBLIC_API_URL` is read when the app is built or started, so restart `expo start` after changing it.

Android APK (EAS Build)
    npm install -g eas-cli
    eas login
    eas init                                   # links the project to your Expo account
    # put your Render URL into eas.json (build.preview.env.EXPO_PUBLIC_API_URL)
    eas build -p android --profile preview     # answer "yes" when asked to generate a keystore
The build page URL (https://expo.dev/accounts/<you>/projects/emogo/builds/<id>) is the link to submit.
