import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type MockResponseInit = {
  status?: number;
  body?: unknown;
};

function mockFetchOnce({ status = 200, body }: MockResponseInit) {
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body ?? null)
  } as Response);
}

const TODO_1 = {
  id: "cl001",
  title: "Buy groceries",
  eventType: "shopping",
  completed: false,
  createdAt: "2024-01-01T00:00:00Z"
};

const TODO_2 = {
  id: "cl002",
  title: "Go to gym",
  eventType: "health",
  completed: true,
  createdAt: "2024-01-02T00:00:00Z"
};

function renderApp(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// TodoPage — list view
// ---------------------------------------------------------------------------

describe("TodoPage", () => {
  it("shows a loading indicator then renders todos", async () => {
    mockFetchOnce({ body: [TODO_1] });
    renderApp();
    expect(screen.getByText("Loading todos...")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Buy groceries")).toBeInTheDocument();
    });
  });

  it("shows empty state when there are no todos", async () => {
    mockFetchOnce({ body: [] });
    renderApp();
    await waitFor(() => {
      expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument();
    });
  });

  it("displays the active todo count", async () => {
    mockFetchOnce({ body: [TODO_1, TODO_2] }); // 1 active, 1 completed
    renderApp();
    await waitFor(() => {
      expect(screen.getByText("1 active")).toBeInTheDocument();
    });
  });

  it("shows error banner when loading fails", async () => {
    mockFetchOnce({ status: 500, body: { error: "Internal server error" } });
    renderApp();
    await waitFor(() => {
      expect(screen.getByText("Internal server error")).toBeInTheDocument();
    });
  });

  it("formats Zod field errors into a readable message", async () => {
    const user = userEvent.setup();
    // initial load
    mockFetchOnce({ body: [] });
    // POST returns a Zod-style validation error
    mockFetchOnce({
      status: 400,
      body: {
        error: {
          formErrors: [],
          fieldErrors: { eventType: ["String must contain at least 1 character(s)"] }
        }
      }
    });

    renderApp();
    await waitFor(() =>
      expect(screen.queryByText("Loading todos...")).not.toBeInTheDocument()
    );

    await user.type(screen.getByPlaceholderText("Buy groceries"), "My task");
    await user.click(screen.getByRole("button", { name: "Add Todo" }));

    await waitFor(() => {
      expect(
        screen.getByText("eventType: String must contain at least 1 character(s)")
      ).toBeInTheDocument();
    });
  });

  it("creates a todo and refreshes the list", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [] });
    mockFetchOnce({ status: 201, body: TODO_1 });
    mockFetchOnce({ body: [TODO_1] });

    renderApp();
    await waitFor(() =>
      expect(screen.queryByText("Loading todos...")).not.toBeInTheDocument()
    );

    await user.type(screen.getByPlaceholderText("Buy groceries"), "Buy groceries");
    await user.click(screen.getByRole("button", { name: "Add Todo" }));

    await waitFor(() => {
      expect(screen.getByText("Buy groceries")).toBeInTheDocument();
    });
  });

  it("does not call the API when submitting an empty title", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [] });

    renderApp();
    await waitFor(() =>
      expect(screen.queryByText("Loading todos...")).not.toBeInTheDocument()
    );

    // title is blank — client guard should prevent the request
    await user.click(screen.getByRole("button", { name: "Add Todo" }));
    expect(fetch).toHaveBeenCalledTimes(1); // only the initial GET
  });

  it("shows an error when create fails", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [] });
    mockFetchOnce({ status: 500, body: { error: "Internal server error" } });

    renderApp();
    await waitFor(() =>
      expect(screen.queryByText("Loading todos...")).not.toBeInTheDocument()
    );

    await user.type(screen.getByPlaceholderText("Buy groceries"), "New task");
    await user.click(screen.getByRole("button", { name: "Add Todo" }));

    await waitFor(() => {
      expect(screen.getByText("Internal server error")).toBeInTheDocument();
    });
  });

  it("toggles a todo's completed state", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [TODO_1] });
    mockFetchOnce({ body: { ...TODO_1, completed: true } }); // PATCH
    mockFetchOnce({ body: [{ ...TODO_1, completed: true }] }); // refresh

    renderApp();
    await waitFor(() => expect(screen.getByText("Buy groceries")).toBeInTheDocument());

    await user.click(screen.getByRole("checkbox"));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
  });

  it("deletes a todo and removes it from the list", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [TODO_1] });
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 204,
      json: () => Promise.resolve(null)
    } as Response);
    mockFetchOnce({ body: [] });

    renderApp();
    await waitFor(() => expect(screen.getByText("Buy groceries")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(screen.queryByText("Buy groceries")).not.toBeInTheDocument()
    );
  });

  it("shows an error when delete fails", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [TODO_1] });
    mockFetchOnce({ status: 404, body: { error: "Todo not found" } });

    renderApp();
    await waitFor(() => expect(screen.getByText("Buy groceries")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(screen.getByText("Todo not found")).toBeInTheDocument()
    );
  });

  it("enters and cancels edit mode", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [TODO_1] });

    renderApp();
    await waitFor(() => expect(screen.getByText("Buy groceries")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByDisplayValue("Buy groceries")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByDisplayValue("Buy groceries")).not.toBeInTheDocument();
  });

  it("saves an edited todo title", async () => {
    const user = userEvent.setup();
    mockFetchOnce({ body: [TODO_1] });
    mockFetchOnce({ body: { ...TODO_1, title: "Buy groceries and milk" } }); // PATCH
    mockFetchOnce({ body: [{ ...TODO_1, title: "Buy groceries and milk" }] }); // refresh

    renderApp();
    await waitFor(() => expect(screen.getByText("Buy groceries")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByDisplayValue("Buy groceries");
    await user.clear(input);
    await user.type(input, "Buy groceries and milk");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(screen.getByText("Buy groceries and milk")).toBeInTheDocument()
    );
  });
});

// ---------------------------------------------------------------------------
// TodoDetailPage
// ---------------------------------------------------------------------------

describe("TodoDetailPage", () => {
  it("renders todo details after loading", async () => {
    mockFetchOnce({ body: TODO_1 });
    renderApp("/todos/cl001");

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Buy groceries")).toBeInTheDocument();
      expect(screen.getByText(/shopping/)).toBeInTheDocument();
      expect(screen.getByText(/No/)).toBeInTheDocument(); // completed: No
    });
  });

  it("shows error when todo is not found", async () => {
    mockFetchOnce({ status: 404, body: { error: "Todo not found" } });
    renderApp("/todos/nonexistent");

    await waitFor(() => {
      expect(screen.getByText("Todo not found")).toBeInTheDocument();
    });
  });

  it("renders a back link to the list", async () => {
    mockFetchOnce({ body: TODO_1 });
    renderApp("/todos/cl001");
    expect(screen.getByRole("link", { name: "Back to list" })).toBeInTheDocument();
    // let async fetch settle to avoid act() warnings
    await waitFor(() =>
      expect(screen.queryByText("Loading...")).not.toBeInTheDocument()
    );
  });

  it("shows completed: Yes for a completed todo", async () => {
    mockFetchOnce({ body: TODO_2 });
    renderApp("/todos/cl002");

    await waitFor(() => {
      expect(screen.getByText("Go to gym")).toBeInTheDocument();
      expect(screen.getByText(/Yes/)).toBeInTheDocument();
    });
  });
});
