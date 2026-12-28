import { createContext, useContext, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Play, Check, Volume2 } from "lucide-react";
import library from "./library.json";
import { findLesson } from "./education";
import { voice, Listen } from "./Guide";
import { usd } from "./numbers";
import { series } from "./finance";
import "./round.css";

const Study = createContext(null);
const groups = [...new Set(library.map((l) => l.topic))];
const symbols = ["🪙", "🧰", "🧾", "🐷", "🌱", "🏦"];
const steps = [
  "Watch",
  "Understand",
  "Practice",
  "Prove it",
  "Apply it",
  "Reflect",
];
const aliases = {
  revenue: "sales",
  loss: "profit",
  savings: "saving",
  refunds: "gross",
  "profit margin": "margin",
  "units sold": "unit",
  "startup costs": "startup",
  "tax reserve": "tax",
  reinvestment: "reinvest",
  "break-even": "break",
  "cash flow": "flow",
};
export function StudyProvider({ children, b, book, send, adult }) {
  const [popup, set] = useState(null);
  const ref = useRef(null);
  function open(id, lesson = false) {
    set({ id, lesson });
  }
  const item = findLesson(popup?.id);
  useEffect(() => {
    if (item) {
      ref.current.showModal();
      ref.current.scrollTop = 0;
    }
  }, [item, popup?.lesson]);
  const close = () => set(null);
  return (
    <Study.Provider value={{ open, book, b, send, adult }}>
      {children}
      {item &&
        createPortal(
          <dialog className="academyModal desk" ref={ref} onCancel={close}>
            <div className="head">
              <b>{popup.lesson ? "Learning Center" : "Money dictionary"}</b>
              <button type="button" className="sub" onClick={close}>
                Close
              </button>
            </div>
            {popup.lesson ? (
              <Lesson key={item.id} item={item} close={close} />
            ) : (
              <div className="pile">
                <h2>
                  {item.icon}{" "}
                  {item.id === "sales" ? "Revenue & sales" : item.title}
                </h2>
                <p>{item.definition}</p>
                <div className="memo">{item.example}</div>
                <Listen text={item.definition + " " + item.example} />
                <button className="act" onClick={() => open(item.id, true)}>
                  Open related lesson
                </button>
              </div>
            )}
          </dialog>,
          document.body,
        )}
    </Study.Provider>
  );
}
export function Term({ name, id }) {
  const ctx = useContext(Study),
    key = id || aliases[name.toLowerCase()] || name.toLowerCase();
  return ctx && findLesson(key) ? (
    <button className="gloss" type="button" onClick={() => ctx.open(key)}>
      {name}
    </button>
  ) : (
    <span>{name}</span>
  );
}
export function Related({ id }) {
  const ctx = useContext(Study);
  return (
    <button className="light" onClick={() => ctx.open(id, true)}>
      <BookOpen size={18} /> {findLesson(id).title}
    </button>
  );
}

function Film({ item, young, advanced }) {
  const [frame, set] = useState(0),
    [playing, play] = useState(true),
    [audio, sound] = useState(true);
  const slides = [
    item.title + ". " + item.definition,
    item.example,
    advanced
      ? item.deep
      : "Imagine this in your shop. " +
        (young && item.young ? item.young.practice[0] : item.practice[0]),
    item.reflect + " Think of one reason for your answer.",
  ];
  const text = slides[frame];
  useEffect(() => {
    if (playing && audio) voice(text);
    return () => window.speechSynthesis?.cancel();
  }, [text, playing, audio]);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => (frame === 3 ? play(false) : set(frame + 1)),
      10000,
    );
    return () => clearTimeout(timer);
  }, [frame, playing]);
  const icon = [item.icon, item.icon, "💭", "🔎"][frame];
  const numbers = text.match(/\$?\d+%?/g) || [];
  return (
    <div className="pile">
      <div
        className={"movie " + (playing ? "" : "paused")}
        key={frame}
        aria-hidden="true"
      >
        <div>{frame === 1 && item.id === "coins" ? "🪙🪙🪙🪙" : icon}</div>
        <div>
          {numbers.length ? (
            numbers.map((n, i) => (
              <b key={i} style={{ animationDelay: i * 0.7 + "s" }}>
                {n}
              </b>
            ))
          ) : (
            <b>
              {
                [
                  "Meet the idea",
                  "See it in action",
                  "Your turn",
                  "Think it through",
                ][frame]
              }
            </b>
          )}
        </div>
      </div>
      <p aria-live="polite">{text}</p>
      <progress max="4" value={frame + 1} aria-label="Animation progress" />
      <div className="line">
        <button
          className="sub"
          onClick={() => {
            if (!playing && frame === 3) set(0);
            play(!playing);
          }}
        >
          {playing ? "Pause" : frame === 3 ? "Replay" : "Play"}
        </button>
        <button
          className="sub"
          onClick={() => {
            set(0);
            play(true);
            voice(slides[0]);
          }}
        >
          Restart
        </button>
        {window.speechSynthesis && (
          <button className="sub" onClick={() => sound(!audio)}>
            <Volume2 size={18} />
            {audio ? "Mute" : "Unmute"}
          </button>
        )}
      </div>
    </div>
  );
}
function application(item, book, b) {
  const recent =
    book.rows &&
    series(book)
      .filter((d) => d.rows.length)
      .at(-1);
  const name = b?.name || "your shop";
  if (!recent) return "Imagine running " + name + ". " + item.reflect;
  const t = book.total;
  if (
    [
      "saving",
      "goals",
      "budget",
      "wait",
      "reinvest",
      "giving",
      "emergency",
    ].includes(item.id)
  )
    return (
      name +
      " has " +
      usd(t.saved) +
      " saved" +
      (book.goal ? " toward " + usd(book.goal) : "") +
      ". Which choice would help your next goal?"
    );
  if (item.topic === groups[2] || item.id === "price")
    return (
      name +
      " · " +
      recent.day +
      ". Sales " +
      usd(recent.paid) +
      ", refunds " +
      usd(recent.refund) +
      ", expenses " +
      usd(recent.cost) +
      ". Explain the " +
      (recent.kept < 0 ? "loss" : "profit") +
      " of " +
      usd(Math.abs(recent.kept)) +
      " using your records."
    );
  return (
    "Think about " +
    name +
    " and the " +
    t.units +
    " paid units in its book. " +
    item.reflect
  );
}
function MatchCoins() {
  const [coins, add] = useState([]);
  const total = coins.reduce((s, n) => s + n, 0);
  return (
    <div className="pile coinGame">
      <h3>Match the dollar bill</h3>
      <div className="bill">💵 $1 = 100¢</div>
      <div className="line">
        {[
          [1, "Penny"],
          [5, "Nickel"],
          [10, "Dime"],
          [25, "Quarter"],
        ].map(([n, label]) => (
          <button
            type="button"
            key={label}
            className="light"
            disabled={total >= 100}
            onClick={() => add([...coins, n])}
          >
            {label} · {n}¢
          </button>
        ))}
      </div>
      <div className="line">
        {coins.map((n, i) => (
          <span key={i}>{n}¢</span>
        ))}
      </div>
      <strong role="status">
        {total}¢ ·{" "}
        {total === 100
          ? "You matched $1!"
          : total > 100
            ? "Over by " + (total - 100) + "¢. Undo a coin."
            : 100 - total + "¢ to go"}
      </strong>
      <div className="line">
        <button className="sub" onClick={() => add(coins.slice(0, -1))}>
          Undo coin
        </button>
        <button className="sub" onClick={() => add([])}>
          Try another way
        </button>
      </div>
    </div>
  );
}
function Lesson({ item, close }) {
  const { book, b, send, adult } = useContext(Study);
  const [page, set] = useState(0),
    [answers, choose] = useState([]),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [reflection, reflect] = useState("");
  const heading = useRef();
  const age = adult ? "16+" : b?.kid_age_range,
    young = age === "4-7",
    advanced = ["12-15", "16+"].includes(age);
  useEffect(() => {
    heading.current?.focus();
    heading.current.closest("dialog").scrollTop = 0;
  }, [page]);
  const track = young ? "young" : advanced ? "advanced" : "base";
  const quiz = item[track] || item;
  const task = page === 2 ? quiz.practice : quiz.prove;
  const answered = answers.length >= page - 1;
  const options = task.slice(1);
  const [flip] = useState(() => Math.random() < 0.5);
  if (flip === (page === 2)) options.reverse();
  const speak = young || b?.assistance === "audio";
  const next = () => {
    say("");
    set(page + 1);
  };
  async function check(v) {
    if (busy) return;
    wait(true);
    const picked = [...answers.slice(0, page - 2), v];
    const ok = await send({
      op: "lesson",
      track,
      choice: item.id,
      ref: page === 2 ? "practice" : "prove",
      answers: picked,
    });
    wait(false);
    if (!ok) return say("Could not save your answer. Try again.");
    const correct = v === task[1];
    if (correct) choose(picked);
    const reply = correct
      ? "That’s right! " + v + "."
      : "Try again. " + item.definition;
    say(reply);
    if (speak) voice(reply);
  }
  async function finish() {
    wait(true);
    if (
      await send({
        op: "lesson",
        track,
        choice: item.id,
        answers,
        ref: "finish",
      })
    )
      close();
    else say("Could not save. Please try again.");
    wait(false);
  }
  const question =
    page === 1
      ? item.definition + " " + item.example
      : page === 4
        ? application(item, book, b)
        : page === 5
          ? item.reflect
          : task[0] + " " + options.join(" or ");
  return (
    <div className="pile">
      <div className="tag">
        {page + 1} of 6 · {steps[page]}
      </div>
      <h2 ref={heading} tabIndex={-1}>
        {item.icon} {item.title}
      </h2>
      {page === 0 ? (
        <Film {...{ item, young, advanced }} />
      ) : (
        <Listen text={question} auto={speak} />
      )}
      {page === 1 && (
        <>
          <p>{item.definition}</p>
          <div className="memo">
            {item.icon} {item.example}
          </div>
          {item.id === "coins" && <MatchCoins />}
          {advanced && <p>{item.deep}</p>}
          {age === "16+" && (
            <p>
              Take a closer look. What assumptions would you check before using
              this example in a financial plan?
            </p>
          )}
        </>
      )}
      {(page === 2 || page === 3) && (
        <>
          <h3>{task[0]}</h3>
          {young && (
            <div className="counting" aria-hidden="true">
              {(task[0].match(/\d+/g) || [])
                .filter((n) => +n <= 10)
                .map((n, i) => (
                  <div key={i}>
                    {(item.id === "coins" ? "🪙" : "🟡").repeat(+n)}
                  </div>
                ))}
              {item.icon}
            </div>
          )}
          {options.map((v) => (
            <button
              className="light"
              disabled={busy || answered}
              key={v}
              onClick={() => check(v)}
            >
              {answered && v === task[1] && "✓ "}
              {v}
            </button>
          ))}
        </>
      )}
      {page === 4 && (
        <>
          <div className="memo">{question}</div>
          <p>
            Point out one example to a grown-up. This activity leaves your book
            unchanged.
          </p>
        </>
      )}
      {page === 5 && (
        <>
          <h3>{item.reflect}</h3>
          <label>
            Share your thinking aloud or write a note here. It stays on this
            screen.
            <textarea
              value={reflection}
              onChange={(e) => reflect(e.target.value)}
              maxLength={300}
            />
          </label>
        </>
      )}
      {message && (
        <p role="status" className="memo">
          {message}
        </p>
      )}
      <div className="pair">
        {page > 0 && (
          <button
            className="sub"
            disabled={busy}
            onClick={() => {
              set(page - 1);
              say("");
              choose(answers.slice(0, Math.max(0, page - 3)));
            }}
          >
            Back
          </button>
        )}
        <button
          className="act"
          disabled={busy || ([2, 3].includes(page) && !answered)}
          onClick={page === 5 ? finish : next}
        >
          {page === 5
            ? "Finish lesson"
            : page === 0
              ? "Understand"
              : steps[page + 1]}
        </button>
      </div>
    </div>
  );
}

export function Library() {
  const { book, open, b, adult } = useContext(Study);
  const [topic, select] = useState(""),
    [q, search] = useState("");
  const progress = book.learning || {};
  const dictionary = topic === "Dictionary";
  const suggested =
    adult || b?.kid_age_range === "16+"
      ? "report"
      : b?.kid_age_range === "12-15"
        ? "margin"
        : b?.kid_age_range === "4-7"
          ? "coins"
          : "money";
  const next =
    library.find((x) => progress[x.id]?.practice) ||
    library.find((x) => x.id === suggested && !progress[x.id]?.completed) ||
    library.find((x) => !progress[x.id]?.completed);
  const list = library.filter(
    (x) =>
      (dictionary || x.topic === topic) &&
      [
        x.title,
        x.definition,
        x.id,
        ...Object.keys(aliases).filter((k) => aliases[k] === x.id),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <section className="box pile academy">
      <span className="tag">
        Learning Center ·{" "}
        {Object.values(progress).filter((x) => x.completed).length} of{" "}
        {library.length} lessons
      </span>
      <div className="head">
        <h2>{topic || "Money explorer"}</h2>
        <button
          className="sub"
          onClick={() => {
            select(topic ? "" : "Dictionary");
            search("");
          }}
        >
          {topic ? "All topics" : "Dictionary"}
        </button>
      </div>
      {!topic ? (
        <>
          {next && (
            <button className="act" onClick={() => open(next.id, true)}>
              <Play size={18} />
              {progress[next.id]?.practice
                ? "Practice again"
                : "Next lesson"} · {next.title}
            </button>
          )}
          <div className="topicGrid">
            {groups.map((g, i) => (
              <button key={g} onClick={() => select(g)}>
                <span>{symbols[i]}</span>
                <b>{g}</b>
                <small>
                  {
                    library.filter(
                      (x) => x.topic === g && progress[x.id]?.completed,
                    ).length
                  }{" "}
                  of {library.filter((x) => x.topic === g).length} complete
                </small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <label>
            Find a term
            <input
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {!list.length && <p>Try another word.</p>}
          {list.map((x) => (
            <button
              key={x.id}
              className="light"
              onClick={() => open(x.id, !dictionary)}
            >
              {x.icon} {x.title} {dictionary ? "" : "· Level " + x.level}{" "}
              {progress[x.id]?.completed && <Check />}
            </button>
          ))}
        </>
      )}
    </section>
  );
}
