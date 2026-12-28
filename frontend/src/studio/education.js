import library from "./library.json";
export const findLesson = (id) => library.find((x) => x.id === id);
export function study(
  progress,
  { choice, answers, ref, track = "base" },
  today,
) {
  const original = findLesson(choice);
  const lesson = original?.[track] || original;
  if (
    !lesson ||
    !["practice", "prove", "finish"].includes(ref) ||
    answers.length !== (ref === "practice" ? 1 : 2)
  )
    throw Error("Choose an exercise");
  const tasks = [lesson.practice, lesson.prove];
  if (answers.some((v, i) => !tasks[i].slice(1).includes(v)))
    throw Error("Unknown answer");
  const good = answers.every((v, i) => tasks[i][1] === v);
  const item = { misses: 0, ...progress?.[choice] };
  if (ref === "finish") {
    if (!good || !item.proved || item.track !== track)
      throw Error("Try both examples first");
    item.completed = today;
  } else if (good && ref === "prove") {
    item.track = track;
    item.proved = true;
    item.practice = false;
  } else if (!good) {
    item.misses++;
    item.practice = true;
  }
  return { ...progress, [choice]: item };
}
