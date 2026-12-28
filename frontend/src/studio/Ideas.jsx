import { Link } from "react-router-dom";
import ideas from "./ideas.json";
import { usd } from "./numbers";
export function startPath(user) {
  return !user
    ? "/register/parent"
    : user.role === "kid"
      ? "/dashboard/kid"
      : "/dashboard/parent/setup";
}
export function Ideas({ user }) {
  return (
    <section className="wrap ideaZone" id="ideas">
      <div className="welcomeKicker">From the business idea book</div>
      <h2>What would you like to sell?</h2>
      <p>
        Start with an example price. You can change everything, including the
        name.
      </p>
      <div className="ideaList">
        {[
          ...ideas.filter((x) =>
            [
              "lemonade",
              "cookies",
              "slime",
              "jewelry",
              "carwash",
              "lawn",
              "dog",
              "printing",
              "art",
              "trash",
            ].includes(x.id),
          ),
          { id: "custom", emoji: "✨", name: "Custom business" },
        ].map((x) => (
          <Link key={x.id} to={startPath(user) + "?idea=" + x.id}>
            <span aria-hidden="true">{x.emoji}</span>
            <strong>{x.name}</strong>
            <small>
              {x.price
                ? usd(x.price * 100) + " per " + x.unit
                : "Set your price"}
            </small>
          </Link>
        ))}
      </div>
    </section>
  );
}
