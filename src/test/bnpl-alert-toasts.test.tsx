import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { BnplAlertToasts } from "@/components/app/BnplAlertToasts";
import { bnplAlertDismissalKey } from "@/lib/bnpl-alerts";

vi.mock("sonner", () => ({
  toast: {
    warning: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const baseProps = {
  enabled: true,
  spaceId: "main",
  month: "2026-11",
  budget: 100_000,
  due: 80_000,
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("BnplAlertToasts dismissal lifecycle", () => {
  it("stores a dismissal when Sonner reports a user close or swipe", async () => {
    render(<BnplAlertToasts {...baseProps} />);
    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));

    const options = vi.mocked(toast.warning).mock.calls[0]?.[1];
    await act(async () => {
      options?.onDismiss?.({} as never);
    });

    expect(
      window.localStorage.getItem(
        bnplAlertDismissalKey("main", "2026-11", "80-percent"),
      ),
    ).toBe("1");
  });

  it("does not store a dismissal when the component unmounts and programmatically dismisses its toast", async () => {
    const { unmount } = render(<BnplAlertToasts {...baseProps} />);
    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    const options = vi.mocked(toast.warning).mock.calls[0]?.[1];

    unmount();
    expect(toast.dismiss).toHaveBeenCalledWith("bnpl-alert:main:2026-11:80-percent");

    // Sonner may deliver onDismiss after toast.dismiss; the inactive ID must be ignored.
    await act(async () => {
      options?.onDismiss?.({} as never);
    });
    expect(
      window.localStorage.getItem(
        bnplAlertDismissalKey("main", "2026-11", "80-percent"),
      ),
    ).toBeNull();
  });

  it("shows only the 100% tier at 110%, and does not fall back after that tier is dismissed", async () => {
    render(<BnplAlertToasts {...baseProps} due={110_000} />);
    await waitFor(() => expect(toast.warning).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toast.warning).mock.calls[0]?.[0]).toContain("reach or exceed");

    const options = vi.mocked(toast.warning).mock.calls[0]?.[1];
    await act(async () => {
      options?.onDismiss?.({} as never);
    });
    await waitFor(() => {
      expect(
        window.localStorage.getItem(
          bnplAlertDismissalKey("main", "2026-11", "100-percent"),
        ),
      ).toBe("1");
    });
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });
});
