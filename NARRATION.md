# KidCapital narration

Try [Pia and Eli](https://kidcapital.vercel.app/#founders) or the [Learning Center](https://kidcapital.vercel.app/practice?tab=Learn). The public lessons need no account. Narration is AI-generated with Sound. The two stories use separate character performances. The lesson scripts use conversational examples with pauses after questions. The 56 animated lesson introductions have their own audio tracks and four timed captions each. The age-specific practice questions, learning levels and accounting rules are unchanged.

## Playback

- Stories have AAC tracks embedded in the 25-second MP4s. The captions in each original animation and the transcript beneath the video follow the spoken lines.
- Lesson playback follows the audio clock. The four panels in films.json use seconds from the beginning of the corresponding MP3. Mute, pause, restart and replay use the same player. If playback needs a gesture, tap Play. Captions can run independently if the file is unavailable.
- Read aloud uses recordings.json to resolve fixed English prompts to a file and time range. The 579 clips cover dictionary definitions and examples, shuffled questions in both answer orders, reflection prompts, original challenges, business ideas, careers, quick registration, daily recording, common feedback and introductory simulator instructions. A recording is requested on demand. One decoded chapter is kept in memory, and the Web Audio clock limits playback to the requested segment.
- Dynamic reports and coaching, the optional tour, detailed registration, prompts without recordings and playback failures use installed English voices. Enhanced and natural local voices are preferred. The app never submits a family name, amount or a text prompt to an external voice service. Without a local English voice these screens still have text. Device voice availability and autoplay rules vary.
- The service worker caches public lesson audio on demand, with support for byte-range playback. The story videos require a connection. Keep API traffic and private content out of the cache. Increment the lesson cache version when replacing media at existing URLs.

## Maintenance and checks

Use one recording and four timed lines per new film. Match the caption script to the audio and leave room to finish each thought. Check numbers against the learning material. For new read-aloud text, add its public script and exact cue boundaries. Preserve the spacing and use straight apostrophes in lookup keys. Avoid real family examples and keep private audio production files out of the repository.

Run the frontend test suite and optimized build. Then launch backend/family_preview.py on port 8737 and run backend/tests/voice_browser.py with CHROMIUM_BIN pointing to Chromium. This exercises video sound, clip controls, synchronized captions, shuffled questions, offline replay and missing media. KC_PUBLIC_URL selects an existing public site for the read-only checks. The public check skips outage simulation. A physical phone and a family listening session are useful follow-ups.
