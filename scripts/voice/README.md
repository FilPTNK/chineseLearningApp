# The recorded Chinese voice

Devices without a Chinese voice play `public/sounds/*.m4a`, made here with Kokoro (Apache License 2.0), speaker 32,
the voice the user chose. `src/lib/clips.ts` plays them; `src/data/chinese-voice.json` says which file reads which text.

After adding a syllable to `src/lib/sounds.ts`, or a word to HSK 1:

1. Get `kokoro-multi-lang-v1_1` from the `tts-models` release of `k2-fsa/sherpa-onnx` on GitHub (365 MB) and unpack it outside the repo.
2. `npm run course`, then `node scripts/voice/list.mjs > scripts/voice/list.json` (use Git Bash: PowerShell changes the encoding).
3. `python -X utf8 scripts/voice/make.py <model folder> <ffmpeg>` (needs `numpy` and `onnxruntime`; one process only, it takes about 1 GB of memory and 4 seconds a syllable).
4. Listen to the ones it names, and to anything new.

It checks what can be measured: the pitch of each tone, that m and n hum and sh, x, z… hiss before the vowel, and the length.
No native speaker has listened to them yet.
