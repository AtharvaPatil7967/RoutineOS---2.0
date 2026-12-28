# Voice Intelligence · M20

[Voice and playback controls](../../src/app/assistant/Controls.tsx) live in the conversation workspace. Recognition requires a secure browser context, speech-recognition support, a per-recording checkbox and a button press. The browser may use an external service and may also ask for microphone permission. Declining leaves the text composer available. There is no audio upload route or audio archive in RoutineOS.

A one-shot English recognition session has continuous mode and interim transcription off. The app stops listening on user request, aborts on dismissal or unmount, and limits each capture to twenty seconds. The user can edit up to 2,000 characters, transfer the transcript into the composer and edit again. Transferring a transcript switches off optional external text processing. Submitting the text records a normal chat turn. A proposed mutation still requires a separate exact approval.

The latest reply can be played, paused, resumed or stopped if the browser exposes a voice marked local. The app never automatically speaks a reply. Local voice metadata alone cannot establish offline handling. No live speech, microphone accuracy or third-party privacy behavior is certified. The test fixture supplies synthetic transcript events only.
