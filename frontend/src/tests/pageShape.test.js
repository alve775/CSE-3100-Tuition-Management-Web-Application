import { describe, expect, it } from "vitest";
import { edgeAt, pageShape, progressAt, STRIPS } from "../components/book/pageShape.js";

const everyProgress = Array.from({ length: 41 }, (_, i) => i / 40);

describe("The bend of a page that turns", () => {
  it("lies flat on the right page at the start", () => {
    pageShape(0).strips.forEach(({ x, z, angle }, i) => {
      expect(x).toBeCloseTo(i / STRIPS);
      expect(z).toBeCloseTo(0);
      expect(angle).toBeCloseTo(0);
    });
  });

  it("lies flat on the left page at the end", () => {
    pageShape(1).strips.forEach(({ x, z, angle }, i) => {
      expect(x).toBeCloseTo(-i / STRIPS);
      expect(z).toBeCloseTo(0);
      expect(angle).toBeCloseTo(Math.PI);
    });
  });

  it("is pulled by its outer edge, so that part is always the furthest", () => {
    const angles = pageShape(0.4).strips.map(({ angle }) => angle);
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
    expect(angles.at(-1)).toBeGreaterThan(angles[0] + 1);
  });

  it("never goes through the book", () => {
    for (const progress of everyProgress) {
      for (const { z } of pageShape(progress).strips) expect(z).toBeGreaterThan(-1e-9);
    }
  });

  it("moves its outer edge from the right to the left, never back", () => {
    const edges = everyProgress.map(edgeAt);
    expect(edges[0]).toBeCloseTo(1);
    expect(edges.at(-1)).toBeCloseTo(-1);
    expect(edges).toEqual([...edges].sort((a, b) => b - a));
  });

  it.each([1, 0.8, 0.3, 0, -0.55, -1])("finds the bend that has the outer edge at %s", (x) => {
    expect(edgeAt(progressAt(x))).toBeCloseTo(x, 3);
  });

  it.each([[1.4, 0], [-1.4, 1]])("stops at the end when a finger goes too far, to %s", (x, progress) => {
    expect(progressAt(x)).toBeCloseTo(progress);
  });

  it("darkens only the page below it, and nothing when it lies flat", () => {
    expect(pageShape(0).shadow).toEqual({ left: 0, right: 0 });
    expect(pageShape(1).shadow).toEqual({ left: 0, right: 0 });
    const early = pageShape(0.2).shadow;
    const late = pageShape(0.8).shadow;
    expect(early.right).toBeGreaterThan(early.left);
    expect(late.left).toBeGreaterThan(late.right);
  });
});
