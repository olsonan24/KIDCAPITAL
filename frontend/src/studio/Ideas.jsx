import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import ideas from "./ideas.json";
import { usd } from "./numbers";
import { takeFocus, stopVoice } from "./narration";
import { Listen } from "./Guide";

export function startPath(user) {
  return !user
    ? "/register/parent"
    : user.role === "kid"
      ? "/dashboard/kid"
      : "/dashboard/parent/setup";
}
const stories = [
  [
    "Pia tries a smaller batch",
    "I'm Pia. I run a lemonade stand. My first pitcher was too big. I asked my aunt to help me measure. We made a small batch instead. I counted leftovers to check waste.",
  ],
  [
    "Eli tests a bookmark",
    "I'm Eli. I sell printed bookmarks. My first design covered the words. I cut a thinner paper sample. A reader asked for a bright tab. Now I test one change at a time.",
  ],
];
export function Ideas() {
  const { user } = useAuth();
  const [all, expand] = useState(false);
  const [interest, filter] = useState("All"),
    [idea, choose] = useState(null);
  const ref = useRef(null);
  return (
    <section className="wrap ideaZone" id="ideas">
      <div className="welcomeKicker">From the business idea book</div>
      <h2>What would you like to sell?</h2>
      <p>Pick an interest. Explore one small test before buying supplies.</p>
      <div className="interests">
        {["All", ...new Set(ideas.map((x) => x.interest))].map((x) => (
          <button
            type="button"
            key={x}
            aria-pressed={interest === x}
            onClick={() => {
              filter(x);
              expand(false);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="exploreGrid">
        {ideas
          .filter((x) => interest === "All" || interest === x.interest)
          .slice(0, interest === "All" && !all ? 6 : ideas.length)
          .map((x) => (
            <button
              type="button"
              key={x.id}
              onClick={() => {
                choose(x);
                ref.current.showModal();
                ref.current.scrollTop = 0;
              }}
            >
              <span aria-hidden="true">{x.emoji}</span>
              <strong>{x.name}</strong>
              <small>
                {usd(x.price * 100)} per {x.unit} · Explore →
              </small>
            </button>
          ))}
      </div>
      {interest === "All" && (
        <button
          className="otherPath moreIdeas"
          aria-expanded={all}
          onClick={() => expand(!all)}
        >
          {all ? "Show fewer ideas" : "Show all " + ideas.length + " ideas"}
        </button>
      )}
      {user?.role !== "kid" && (
        <Link className="otherPath" to={startPath(user) + "?idea=custom"}>
          Start a custom business →
        </Link>
      )}
      {createPortal(
        <dialog
          onClose={stopVoice}
          className="academyModal desk ideaInfo"
          ref={ref}
        >
          {idea && (
            <div className="pile">
              <div className="head">
                <h2>
                  {idea.emoji} {idea.name}
                </h2>
                <button className="sub" onClick={() => ref.current.close()}>
                  Close
                </button>
              </div>
              <p>{idea.what}.</p>
              <div className="memo">
                Example price · {usd(idea.price * 100)} per {idea.unit}
                <br />
                Startup estimate · ${idea.range}
                <br />
                About {idea.minutes} minutes for a first test
              </div>
              <small>
                Assumes access to major tools. Check local prices and rules with
                a grown-up.
              </small>
              <p>
                <b>Gather</b> · {idea.supplies}
              </p>
              <p>
                <b>Challenge</b> · {idea.challenge}
              </p>
              <p>
                <b>Grown-up help</b> · {idea.safety}.
              </p>
              <p>
                <b>First test</b> · {idea.test}.
              </p>
              <p>
                <b>Career connection</b> · {idea.career}
              </p>
              <Listen text={[idea.what, idea.safety, idea.test].join(". ")} />
              {user?.role === "kid" ? (
                <p>
                  Show your grown-up this idea. They can choose {idea.name} when
                  adding a business.
                </p>
              ) : (
                <Link className="act" to={startPath(user) + "?idea=" + idea.id}>
                  Start This Business
                </Link>
              )}
            </div>
          )}
        </dialog>,
        document.body,
      )}
      <div className="storyShelf" id="founders">
        <h2>Young founders in action</h2>
        <p>
          Two narrated stories with captions. Tap play to meet these fictional
          founders.
        </p>
        <div>
          {stories.map(([title, story], i) => (
            <article key={title}>
              <h3>{title}</h3>
              <video
                onPlay={(e) => {
                  if (!e.currentTarget.paused) takeFocus(e.currentTarget);
                }}
                aria-label={title}
                controls
                playsInline
                preload="metadata"
                src={"/static/stories/story" + i + ".mp4?spoken=1"}
              />
              <details>
                <summary>Read the story</summary>
                {story}
              </details>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
