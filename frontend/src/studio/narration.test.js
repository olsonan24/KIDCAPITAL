import fs from "fs";
import path from "path";
import library from "./library.json";
import films from "./films.json";
import recordings from "./recordings.json";
import ideas from "./ideas.json";
import { cases } from "./lessons";
import { chooseVoice, recording, spokenWords } from "./narration";

test("each lesson has one ready-to-play track and four timed captions", () => {
  expect(Object.keys(films)).toHaveLength(library.length);
  for (const item of library) {
    const cues = films[item.id];
    expect(cues).toHaveLength(4);
    expect(cues[0][1]).toBe(0);
    expect(
      cues.every(([line, start], i) => line && (!i || start > cues[i - 1][1])),
    ).toBeTruthy();
    expect(
      fs.existsSync(path.resolve("public/static/voice", item.id + ".mp3")),
    ).toBe(true);
  }
});

test("each definition, reflection, exercise and both answer orders have a clip", () => {
  for (const item of library) {
    expect(recording(item.definition + " " + item.example)).toBeTruthy();
    expect(recording(item.reflect)).toBeTruthy();
    for (const track of [item, item.young, item.advanced].filter(Boolean)) {
      for (const [question, a, b] of [track.practice, track.prove]) {
        for (const answer of [a + " or " + b, b + " or " + a]) {
          expect(recording(question + " " + answer)).toBeTruthy();
        }
      }
    }
  }
  for (const idea of ideas)
    expect(
      recording([idea.what, idea.safety, idea.test].join(". ")),
    ).toBeTruthy();
  for (const c of cases) {
    for (const values of [c.example, c.transfer])
      expect(recording(c.question(values)[0])).toBeTruthy();
  }
});

test("clips are contiguous, bounded and reference known public media", () => {
  const groups = {};
  for (const [text, [file, start, end]] of Object.entries(recordings)) {
    expect(recording(text)).toBeTruthy();
    expect(file).toMatch(/^[a-z0-9-]+$/);
    expect(
      fs.existsSync(path.resolve("public/static/voice", file + ".mp3")),
    ).toBe(true);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    (groups[file] ||= []).push([start, end]);
  }
  for (const rows of Object.values(groups)) {
    rows.sort((a, b) => a[0] - b[0]);
    rows.forEach(([s], i) => expect(s).toBe(i ? rows[i - 1][1] : 0));
  }
});

test("dynamic values use only on-device English voices and speak money clearly", () => {
  const local = { lang: "en-US", localService: true, name: "Ava Enhanced" };
  expect(
    chooseVoice([
      { ...local, name: "Fred", default: true },
      local,
      { ...local, localService: false },
    ]),
  ).toBe(local);
  expect(
    chooseVoice([
      { ...local, localService: false },
      { ...local, lang: "it-IT" },
    ]),
  ).toBeUndefined();
  expect(spokenWords("You have $0.01, $1.25 and $6.")).toBe(
    "You have 1 cent, 1 dollar and 25 cents and 6 dollars.",
  );
  expect(spokenWords("3 × $2")).toBe("3 times 2 dollars");
  expect(recording("Your shop made $49.50.")).toBeNull();
  expect(recording("constructor")).toBeNull();
});
