import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AnswerSlider } from "@/components/AnswerSlider";
afterEach(cleanup);
function setup() {
  const commit = vi.fn();
  render(<AnswerSlider value={50} answered={false} onCommit={commit} />);
  const thumb = screen.getByRole("slider");
  const track = thumb.parentElement!;
  vi.spyOn(track, "getBoundingClientRect").mockReturnValue({ left: 0, width: 100 } as DOMRect);
  return { thumb, track, commit };
}
function pointer(target: Element, type: string, x: number) {
  const event = new Event(type, { bubbles: true });
  Object.defineProperties(event, { clientX: { value: x }, pointerId: { value: 1 } });
  fireEvent(target, event);
}
describe("thumb-only voting", () => {
  it("track gestures never vote and allow vertical scrolling", () => {
    const { track, commit } = setup();
    pointer(track, "pointerdown", 90); pointer(track, "pointermove", 95); pointer(track, "pointerup", 95);
    expect(commit).not.toHaveBeenCalled();
    expect(track).toHaveClass("touch-pan-y");
  });
  it("votes only on a thumb drag, not on a thumb tap", () => {
    const { thumb, commit } = setup();
    pointer(thumb, "pointerdown", 50); pointer(thumb, "pointerup", 50);
    expect(commit).not.toHaveBeenCalled();
    pointer(thumb, "pointerdown", 50); pointer(thumb, "pointermove", 75); pointer(thumb, "pointerup", 75);
    expect(commit).toHaveBeenCalledWith(75);
  });
  it("cancel does not save and arrow keys still vote", () => {
    const { thumb, commit } = setup();
    pointer(thumb, "pointerdown", 50); pointer(thumb, "pointermove", 75); pointer(thumb, "pointercancel", 75);
    expect(commit).not.toHaveBeenCalled();
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    expect(commit).toHaveBeenCalledWith(51);
  });
});
