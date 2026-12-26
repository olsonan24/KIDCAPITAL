import {
  shopReceipt,
  emptyShop,
  readShop,
  storeShop,
  shopKey,
} from "./shopState";
import { apiRoot, errorText } from "../lib/connection";
test("empty practice stays separate from account data", () => {
  sessionStorage.clear();
  expect(readShop()).toEqual(emptyShop());
  const shop = { ...emptyShop(), current: { paid: 500 } };
  expect(storeShop(shop)).toBe(true);
  expect(readShop()).toEqual(shop);
  expect(localStorage.getItem(shopKey)).toBeNull();
  sessionStorage.setItem(shopKey, "{");
  expect(readShop()).toEqual(emptyShop());
});
test("distinguish missing cost and zero, including losses", () => {
  expect(shopReceipt({ paid: 500 }).kept).toBeNull();
  expect(shopReceipt({ paid: 500, spent: 0 }).kept).toBe(500);
  expect(shopReceipt({ paid: 100, spent: 113 }).kept).toBe(-13);
});
test("allow preview API origins with a trailing slash or existing prefix", () => {
  for (const base of [
    "https://example.org",
    "https://example.org/",
    " https://example.org/api/ ",
  ])
    expect(apiRoot(base)).toBe("https://example.org/api");
  expect(apiRoot("")).toBe("/api");
});
test("server validation objects become readable text", () => {
  expect(
    errorText({
      response: { status: 422, data: { detail: [{ loc: ["body", "email"] }] } },
    }),
  ).toMatch(/valid email/);
  expect(
    errorText({
      response: { status: 401, data: { detail: "Invalid credentials" } },
    }),
  ).toBe("Invalid credentials");
  expect(errorText(new Error())).toMatch(/account service/);
});
