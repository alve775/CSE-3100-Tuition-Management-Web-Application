import { describe, expect, it } from "vitest";
import { coverTitleSize, fitSpineTitle } from "../components/book/fitTitle.js";
import { goOnText, progressText } from "../components/book/progress.js";
import { slots } from "../components/book/shelfSlots.js";
import { symbolFor } from "../components/book/symbols.js";
import { formatDuration, formatPrice } from "../format.js";

describe("fitSpineTitle", () => {
  const [spine] = slots;

  it("keeps a short title whole, and makes a longer one smaller", () => {
    const short = fitSpineTitle("Physics", spine);
    const long = fitSpineTitle("Introduction to Economics", spine);
    expect(short.text).toBe("Physics");
    expect(long.text).toBe("Introduction to Economics");
    expect(long.size).toBeLessThan(short.size);
  });

  it("gives capitals more room, because they are wider", () => {
    const title = "Advanced Mathematics";
    expect(fitSpineTitle(title.toUpperCase(), spine).size).toBeLessThan(fitSpineTitle(title, spine).size);
  });

  it("cuts a very long title after a word", () => {
    const { text } = fitSpineTitle("The complete history of numbers and how people learned to use them", spine);
    expect(text).toMatch(/^The complete history of [a-z ]+…$/);
    expect("The complete history of numbers and how people learned to use them".split(" ")).toEqual(
      expect.arrayContaining(text.slice(0, -1).split(" "))
    );
  });

  it("cuts one huge word somewhere", () => {
    expect(fitSpineTitle("a".repeat(200), spine).text).toMatch(/^a{20,60}…$/);
  });
});

describe("coverTitleSize", () => {
  it("makes long words smaller so that they fit in one line", () => {
    expect(coverTitleSize("THERMODYNAMICS")).toBeLessThan(coverTitleSize("Physics"));
  });
});

describe("symbolFor", () => {
  it.each([
    ["Physics", "atom"],
    ["Data Structures", "tree"],
    ["Web Development", "code"],
    ["পদার্থবিজ্ঞান প্রথম পত্র", "atom"],
    ["রসায়ন", "ring"],
    ["উচ্চতর গণিত", "sphere"],
    ["প্রোগ্রামিং", "code"],
    ["বাংলা সাহিত্য", "lines"],
    // Words inside other words must not count.
    ["Geological Mapping", "star"],
    ["Child Development", "star"],
    ["Physical Education", "star"],
    ["Aftermath of War", "star"],
    ["বাংলাদেশের ইতিহাস", "star"],
  ])("%s gets the %s", (title, symbol) => {
    expect(symbolFor({ title, category: "" })).toBe(symbol);
  });

  it("looks at the title before the category", () => {
    expect(symbolFor({ title: "Data Structures", category: "Programming" })).toBe("tree");
    expect(symbolFor({ title: "First steps", category: "Programming" })).toBe("code");
  });
});

describe("how far a student is", () => {
  it.each([[0, 1, "0 of 1 lesson done"], [3, 8, "3 of 8 lessons done"]])("%i of %i", (done, lessons, text) => {
    expect(progressText(done, lessons)).toBe(text);
  });

  it.each([
    [[], "Start"],
    [["l1"], "Continue"],
    [["l1", "l2"], "Watch again"],
  ])("after finishing %j of two lessons, the link is called %s", (done, text) => {
    expect(goOnText({ done, lessons: 2 })).toBe(text);
  });
});

describe("prices and lengths", () => {
  it.each([[4500, "৳ 4,500"], [1250.5, "৳ 1,250.50"], [0, "Free"], [undefined, ""]])("price %s", (price, text) => {
    expect(formatPrice(price)).toBe(text);
  });

  it.each([[1, "1 week"], [12, "12 weeks"], [2.3333, "2.3 weeks"], [undefined, ""]])("length %s", (weeks, text) => {
    expect(formatDuration(weeks)).toBe(text);
  });
});
