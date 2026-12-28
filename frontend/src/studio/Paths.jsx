import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import ideas from "./ideas.json";
import { startPath } from "./Ideas";
import { Listen } from "./Guide";
const paths = {
  Drawing: [
    [
      "✒️",
      "Illustrator",
      "Tell a story in pictures",
      "Sketch emotions",
      "Draw the same face three ways",
      "cards",
    ],
    [
      "📐",
      "Architect",
      "Plan spaces for people",
      "Scale and geometry",
      "Draw a room on a square grid",
      "design",
    ],
    [
      "👟",
      "Fashion designer",
      "Create clothing and shoes",
      "Colors and patterns",
      "Sketch a shoe for rainy weather",
      "shoes",
    ],
    [
      "🎞️",
      "Animator",
      "Make still drawings move",
      "Timing",
      "Make a bouncing ball flipbook",
      "videos",
    ],
    [
      "🔤",
      "Graphic designer",
      "Make messages easy to read",
      "Typography",
      "Design a two-color price sign",
      "art",
    ],
    [
      "🪑",
      "Interior designer",
      "Arrange welcoming rooms",
      "Space planning",
      "Try two layouts with paper furniture",
      "design",
    ],
    [
      "🧊",
      "3D artist",
      "Build digital shapes",
      "Perspective",
      "Sketch a toy from three angles",
      "printing",
    ],
    [
      "🎨",
      "Mural artist",
      "Create art for shared spaces",
      "Composition",
      "Paint a tiny paper mural",
      "art",
    ],
    [
      "🧰",
      "Product designer",
      "Improve everyday objects",
      "Prototyping",
      "Fold a paper phone stand",
      "crafts",
    ],
  ],
  Building: [
    [
      "🌉",
      "Civil engineer",
      "Design bridges and roads",
      "Testing strength",
      "Compare flat and folded paper bridges",
      "printing",
    ],
    [
      "🪵",
      "Carpenter",
      "Build useful objects",
      "Measurement",
      "Draw a shelf with measurements",
      "crafts",
    ],
  ],
  "Helping people": [
    [
      "📚",
      "Teacher",
      "Help someone learn",
      "Explanation",
      "Teach a friend a math trick",
      "tutor",
    ],
    [
      "🤝",
      "Community organizer",
      "Connect neighbors with help",
      "Planning",
      "Make a family help calendar",
      "helper",
    ],
  ],
  Cooking: [
    [
      "🥖",
      "Baker",
      "Create consistent batches",
      "Fractions",
      "Halve a recipe with an adult",
      "bakery",
    ],
    [
      "🍓",
      "Food scientist",
      "Study flavor and texture",
      "Observation",
      "Compare two safe fruit textures with an adult",
      "cookies",
    ],
  ],
  Technology: [
    [
      "💻",
      "Software developer",
      "Build tools for people",
      "Logic",
      "Write instructions for a pretend robot",
      "techhelp",
    ],
    [
      "🖨️",
      "Fabrication technician",
      "Turn digital models into parts",
      "Spatial reasoning",
      "Measure a replacement game piece",
      "letters",
    ],
  ],
  Animals: [
    [
      "🐕",
      "Dog trainer",
      "Teach safe routines",
      "Patience",
      "Design a pet routine with an adult",
      "dog",
    ],
    [
      "🐈",
      "Animal care technician",
      "Track eating and movement",
      "Observation",
      "Draw a pet care checklist",
      "petsit",
    ],
  ],
  Sports: [
    [
      "🏃",
      "Coach",
      "Plan safe practice drills",
      "Communication",
      "Sketch a simple warm-up",
      "tutor",
    ],
    [
      "🏀",
      "Sports analyst",
      "Study performance data",
      "Ratios",
      "Count baskets in ten tries",
      "videos",
    ],
  ],
  Photography: [
    [
      "📷",
      "Portrait photographer",
      "Capture expressions",
      "Lighting",
      "Photograph a toy beside a window",
      "photo",
    ],
    [
      "🎬",
      "Film editor",
      "Arrange scenes into stories",
      "Sequencing",
      "Tell a story with three stills",
      "videos",
    ],
  ],
  "Creating things": [
    [
      "💍",
      "Jewelry designer",
      "Make wearable patterns",
      "Symmetry",
      "Draw a repeating bracelet pattern",
      "jewelry",
    ],
    [
      "🌻",
      "Floral designer",
      "Arrange flowers",
      "Color balance",
      "Make a paper bouquet",
      "flowers",
    ],
  ],
  "Solving problems": [
    [
      "🔎",
      "Researcher",
      "Test ideas fairly",
      "Comparing evidence",
      "Time two paper airplane shapes",
      "design",
    ],
    [
      "🧮",
      "Accountant",
      "Check where money goes",
      "Arithmetic",
      "Balance a pretend shop receipt",
      "helper",
    ],
  ],
};
export default function Paths() {
  const [interest, pick] = useState("Drawing"),
    { user } = useAuth();
  return (
    <details className="box extra">
      <summary>Explore careers & business ideas</summary>
      <div className="pile">
        <h2>What do you enjoy doing?</h2>
        <div className="tabs">
          {Object.keys(paths).map((k) => (
            <button
              key={k}
              aria-pressed={k === interest}
              onClick={() => pick(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="pathgrid">
          {paths[interest].map(([pic, name, work, skill, tryIt, id]) => {
            const idea = ideas.find((x) => x.id === id);
            return (
              <article className="tint pile" key={name}>
                <div className="pathpic" aria-hidden="true">
                  {pic}
                </div>
                <h3>{name}</h3>
                <p>
                  {work}. Practice {skill.toLowerCase()}.
                </p>
                <b>Try it · {tryIt}.</b>
                <Listen text={[name, work, skill, tryIt].join(". ")} />
                <Link
                  className="light"
                  to={
                    user?.role === "kid"
                      ? "/#ideas"
                      : startPath(user) + "?idea=" + id
                  }
                >
                  {idea.emoji} {idea.name}
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </details>
  );
}
