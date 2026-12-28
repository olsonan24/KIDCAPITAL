// Original vector scenery for the practice stand.
export default function Kiosk({ weather = "Sun", step = 4, expanded = false }) {
  return (
    <svg
      viewBox="0 0 600 232"
      role="img"
      aria-label={weather + " at Citrus Cove"}
      className="kiosk"
    >
      <rect
        width="600"
        height="232"
        fill={weather === "Rain" ? "#9cbacb" : "#9ee6f7"}
      />
      <circle cx="498" cy="46" r={weather === "Hot" ? 40 : 28} fill="#ffdf46" />
      {[50, 350, 485].map((x, i) => (
        <path
          key={x}
          transform={"translate(" + x + "," + (35 + i * 9) + ")"}
          fill="white"
          d="M0 12 Q-7 -4 14 0 Q28 -29 47 -3 Q72 -10 74 12Z"
        />
      ))}
      <path fill="#54bfd6" d="M0 115H600V220H0Z" />
      <path fill="#fff0b7" d="M0 159 Q100 137 276 154 T600 150V232H0Z" />
      {[70, 550].map((x) => (
        <g key={x} transform={"translate(" + x + ",70)"}>
          <path
            stroke="#99623b"
            strokeWidth="14"
            d="M0 0q-19 45 7 99"
            fill="none"
          />
          <path
            fill="#12856e"
            d="M0 0 Q-47 -32 -58 24 Q-40 10 -8 9 Q-38 12 -22 48 L2 6 L34 37 Q43 16 19 6 L58 8 Q38 -29 6 -7 Q-8 -55 -38 -36Z"
          />
        </g>
      ))}
      <ellipse cx="295" cy="207" rx="215" ry="14" fill="#e9bc69" />
      <g stroke="#153952" strokeWidth="4" strokeLinejoin="round">
        <path d="M160 141V60H326V141" strokeWidth="9" fill="none" />
        <path fill="#45b297" d="M142 140H345V201H142Z" />
        <rect x="130" y="130" width="227" height="15" rx="6" fill="#ffc065" />
        <path
          fill="#fff8d8"
          d="M128 62L160 18H326L358 62V75Q338 96 319 75Q301 96 280 75Q261 96 242 75Q224 96 204 75Q185 96 166 75Q147 96 128 75Z"
        />
        {[0, 2, 4].map((i) => (
          <path
            key={i}
            fill="#ff7956"
            d={`M${129 + i * 38} 62 L${161 + i * 27.4} 19 h27 L${166 + i * 38} 62 v12 q-17 21 -37 0Z`}
            stroke="none"
          />
        ))}
        <rect x="156" y="154" width="176" height="37" rx="8" fill="#fff4b0" />
        <text
          x="244"
          y="180"
          textAnchor="middle"
          fontSize="24"
          fill="#153952"
          stroke="none"
          fontFamily="Fredoka Variable,sans-serif"
          fontWeight="700"
        >
          Citrus Cove
        </text>
        {step >= 1 &&
          [178, 199, 190].map((x, i) => (
            <ellipse
              key={i}
              cx={x}
              cy={i === 2 ? 106 : 119}
              rx="13"
              ry="10"
              fill="gold"
            />
          ))}
        {step >= 2 &&
          [230, 263, 296].map((x) => (
            <g key={x}>
              <path
                d={`M${x} 98h29l-4 32h-21Z`}
                fill={step >= 3 ? "#ffdb28" : "white"}
              />
              <path stroke="#e8565b" d={`M${x + 14} 112l6 -26h9`} />
            </g>
          ))}
        {step >= 3 &&
          [396, 478].map((x, i) => (
            <g
              key={i}
              className="visitor"
              style={{ animationDelay: i * 0.15 + "s" }}
            >
              <path
                d={`M${x - 10} 180v20h-8m28 -20v20h9`}
                fill="none"
                strokeWidth="8"
              />
              <rect
                x={x - 24}
                y="139"
                width="48"
                height="48"
                rx="16"
                fill={i ? "#ff8857" : "#9781f1"}
              />
              <circle cx={x} cy="121" r="30" fill={i ? "#a96243" : "#ffd299"} />
              <path
                fill={i ? "#3b2b31" : "#c54c28"}
                d={`M${x - 29} 115q-8 -41 36 -34q30 3 25 35q-22 -3 -27 -19q-9 15 -34 18Z`}
              />
              <path
                d={`M${x - 12} 119v6m21 -6v6m-16 7q5 8 12 0`}
                fill="none"
                strokeLinecap="round"
              />
            </g>
          ))}
        {expanded && <path fill="#f888a3" d="M360 74V20l66 15-66 17Z" />}
      </g>
      {weather === "Rain" &&
        Array.from({ length: 44 }, (_, i) => (
          <path
            key={i}
            stroke="#fff"
            strokeWidth="2"
            d={`M${(i * 83) % 600} ${(i * 33) % 186}l-5 9`}
          />
        ))}
    </svg>
  );
}
