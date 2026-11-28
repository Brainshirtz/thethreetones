import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AudioPreview } from "@/components/AudioPreview";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Fragment volume", () => {
  it("starts below full volume before playback", () => {
    render(<AudioPreview src="/fragment.m4a" title="Iris" />);
    const audio = screen.getByLabelText<HTMLAudioElement>("Fragment van Iris");
    expect(audio.paused).toBe(true);
    expect(audio.volume).toBe(0.25);
  });

  it("can adjust volume before playback, including silence", () => {
    render(<AudioPreview src="/fragment.m4a" title="Iris" />);
    const audio = screen.getByLabelText<HTMLAudioElement>("Fragment van Iris");
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(audio.volume).toBe(0.26);
    expect(audio.paused).toBe(true);
    fireEvent.keyDown(slider, { key: "Home" });
    expect(audio.volume).toBe(0);
  });

  it("keeps the slider synchronized with the native volume control", () => {
    render(<AudioPreview src="/fragment.m4a" title="Iris" />);
    const audio = screen.getByLabelText<HTMLAudioElement>("Fragment van Iris");
    audio.volume = 0.5;
    fireEvent.volumeChange(audio);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "50");
  });

  it("does not offer an ineffective slider when the device locks media volume", () => {
    vi.spyOn(HTMLMediaElement.prototype, "volume", "get").mockReturnValue(1);
    vi.spyOn(HTMLMediaElement.prototype, "volume", "set").mockImplementation(() => {});
    render(<AudioPreview src="/fragment.m4a" title="Iris" />);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });
});