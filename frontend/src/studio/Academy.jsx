import {
  useCallback,
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { BookOpen, Play, Check, Volume2 } from "lucide-react";
import library from "./library.json";
import { findLesson } from "./education";
import { Listen } from "./Guide";
import films from "./films.json";
import { voice, stopVoice, takeFocus, trackURL } from "./narration";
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
    takeFocus();
    set({ id, lesson });
  }
  const item = findLesson(popup?.id);
  useEffect(() => {
    if (item) {
      ref.current.showModal();
      ref.current.scrollTop = 0;
    }
  }, [item, popup?.lesson]);
  const close = () => {
    stopVoice();
    set(null);
  };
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

// Written arithmetic stays visible while the narrator speaks the numbers.
const figures = {
  money: [null, "$2"],
  coins: ["$1", "25¢", "4 × 25¢ = $1"],
  change: ["$3", "$5 − $3", "$2"],
  job: ["$4", null, "$4"],
  earning: ["$3", "2 × $3 = $6"],
  sales: ["5 × $2", "$10"],
  expenses: [null, "$3 + $2", "$5"],
  profit: ["$20", "$20 − $8 = $12"],
  startup: [null, "$12"],
  gross: ["$10", "−$2", "$8"],
  fixed: ["$5", "10¢"],
  unit: ["$6", "$6 ÷ 3", "$2"],
  margin: ["$2 of $10", "20%"],
  break: ["$10", "$3 − $1 = $2", "5 × $2 = $10"],
  flow: ["$5", "$8"],
  report: ["$15", "−$2 − $4", "$9"],
  saving: ["$5", "$2", "$3"],
  spending: [null, "$6 − $2", "$4"],
  budget: [null, "$5", "$3 + $2"],
  goals: [null, "$10", "$10 − $4 = $6"],
  giving: ["$5", "$1"],
  emergency: [null, "$4"],
  wait: ["$6", "$2"],
  price: [null, "$3 − $1", "$2"],
  supplier: [null, "$5 + $2", "$7 vs. $6"],
  growth: ["3 × $3", "4 × $3 = $12"],
  repeat: ["3 of 10"],
  ads: ["$2"],
  inventory: ["8 cards", "8 − 3", "5 cards"],
  bank: ["$10"],
  interest: [null, "5% of $100", "$5"],
  inflation: ["$10", "$11  (+10%)"],
  debt: [null, "$5", "$5 − $2 = $3"],
  stock: [null, "10 shares", "1 of 10 = 10%"],
};
function Film({ item }) {
  const slides = films[item.id];
  const player = useRef(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [missing, setMissing] = useState(false);
  // Give a stalled connection an exit so the lesson always remains readable.
  useEffect(() => {
    if (missing || !playing) return;
    const audio = player.current;
    let timeout;
    function clear() {
      clearTimeout(timeout);
    }
    function waiting() {
      clear();
      timeout = setTimeout(() => {
        if (audio.readyState < 3) setMissing(true);
      }, 12000);
    }
    audio.addEventListener("waiting", waiting);
    audio.addEventListener("playing", clear);
    if (audio.readyState < 3) waiting();
    return () => {
      clear();
      audio.removeEventListener("waiting", waiting);
      audio.removeEventListener("playing", clear);
    };
  }, [missing, playing]);
  const [blocked, setBlocked] = useState(false);
  const text = slides[frame][0];
  const sync = () => {
    const pos = player.current.currentTime;
    setFrame(
      slides.reduce((prev, [, start], i) => (pos >= start ? i : prev), 0),
    );
  };
  const start = useCallback(() => {
    const audio = player.current;
    takeFocus(audio);
    setBlocked(false);
    setEnded(false);
    setPlaying(true);
    if (missing) return;
    audio.play().catch((err) => {
      if (player.current !== audio || err.name === "AbortError") return;
      if (err.name === "NotAllowedError") {
        setPlaying(false);
        setBlocked(true);
      } else setMissing(true);
    });
  }, [missing]);
  useEffect(() => {
    const audio = player.current;
    if (!missing) start();
    return () => audio.pause();
  }, [start, missing]);
  useEffect(() => {
    if (!playing || !missing) return;
    const timer = setTimeout(
      () => {
        if (frame < 3) setFrame(frame + 1);
        else {
          setPlaying(false);
          setEnded(true);
        }
      },
      Math.max(7000, text.split(" ").length * 475),
    );
    return () => clearTimeout(timer);
  }, [playing, missing, frame, text]);
  const restart = () => {
    player.current.currentTime = 0;
    setFrame(0);
    start();
  };
  const icon = [item.icon, item.icon, "💭", "🔎"][frame];
  const figure = figures[item.id]?.[frame];
  return (
    <div className="pile">
      <audio
        ref={player}
        src={trackURL(item.id)}
        muted={muted}
        preload="auto"
        onPlay={() => {
          if (!player.current || player.current.paused) return;
          takeFocus(player.current);
          setPlaying(true);
        }}
        onTimeUpdate={sync}
        onSeeked={sync}
        onPause={(e) => {
          if (!missing && e.currentTarget.paused && !e.currentTarget.error)
            setPlaying(false);
        }}
        onEnded={() => {
          setPlaying(false);
          setEnded(true);
          setFrame(3);
        }}
        onError={() => setMissing(true)}
      />
      <div
        className={"movie " + (playing ? "" : "paused")}
        key={frame}
        aria-hidden="true"
      >
        <div>{frame === 1 && item.id === "coins" ? "🪙🪙🪙🪙" : icon}</div>
        <div>
          <b>
            {figure ||
              [
                "Meet the idea",
                "See it in action",
                "Take a closer look",
                "Think it through",
              ][frame]}
          </b>
        </div>
      </div>
      <p aria-live="polite">{text}</p>
      <progress max="4" value={frame + 1} aria-label="Animation progress" />
      {blocked && <small>Tap Play to hear this lesson.</small>}
      {missing && (
        <small>Audio unavailable. Follow the captions or use Read aloud.</small>
      )}
      <div className="line">
        <button
          className="sub"
          onClick={() => {
            if (playing) {
              player.current.pause();
              setPlaying(false);
            } else if (ended) restart();
            else start();
          }}
        >
          {playing ? "Pause" : ended ? "Replay" : "Play"}
        </button>
        <button className="sub" onClick={restart}>
          Restart
        </button>
        {missing ? (
          <Listen text={text} />
        ) : (
          <button className="sub" onClick={() => setMuted(!muted)}>
            <Volume2 size={18} />
            {muted ? "Unmute" : "Mute"}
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
  const replyVoice = useRef(null);
  useEffect(() => () => replyVoice.current?.(), [page]);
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
    if (speak && heading.current)
      replyVoice.current = voice(correct ? "That’s right!" : "Try again.");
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
        <Film item={item} />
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
